import { execFile } from 'node:child_process'
import { lstat, mkdir, realpath } from 'node:fs/promises'
import { homedir } from 'node:os'
import { isAbsolute, join, relative } from 'node:path'
import { promisify } from 'node:util'
import { GRAPH_EXPORT_DIRECTORY_NAME } from '../src/lib/graphExportDirectory.ts'

const LOOPBACK_PEERS = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1'])
const MAX_UPLOAD_BYTES = 256 * 1024 * 1024
const run = promisify(execFile)

export function requestOrigin(req) {
  const host = req.headers.host
  if (!LOOPBACK_PEERS.has(req.socket.remoteAddress) || req.headers['x-arknights-local-write'] !== '1'
    || typeof host !== 'string' || !/^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d{1,5})?$/i.test(host)) return null
  const site = req.headers['sec-fetch-site']
  if (site !== undefined && site !== 'same-origin') return null
  try {
    const expected = new URL(`${req.socket.encrypted ? 'https' : 'http'}://${host}`)
    const defaultPort = req.socket.encrypted ? '443' : '80'
    if (Number(expected.port || defaultPort) !== req.socket.localPort) return null
    if ((req.method === 'POST' || req.headers.origin !== undefined) && req.headers.origin !== expected.origin) return null
    return expected.origin
  } catch { return null }
}

export function reply(res, statusCode, result, contentType) {
  for (const name of res.getHeaderNames()) {
    if (name.toLowerCase().startsWith('access-control-')) res.removeHeader(name)
  }
  res.statusCode = statusCode
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Content-Type', contentType ?? 'application/json; charset=utf-8')
  res.end(contentType ? result : JSON.stringify(result))
}

async function getDocumentsDirectory() {
  if (process.platform !== 'win32') return join(homedir(), 'Documents')
  // Use the Windows known folder, which can be redirected to OneDrive or a custom path.
  const { stdout } = await run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command',
    '[Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes([Environment]::GetFolderPath('
    + '[Environment+SpecialFolder]::MyDocuments, [Environment+SpecialFolderOption]::DoNotVerify)))',
  ], { windowsHide: true, encoding: 'utf8', timeout: 10000 })
  const directory = Buffer.from(stdout.trim(), 'base64').toString('utf8')
  if (!isAbsolute(directory)) throw new Error('Documents directory is unavailable')
  return directory
}

async function ensureChildDirectory(parent, name, create) {
  if (!name || name === '.' || name === '..' || /[\\/:]/.test(name)) throw new Error('Invalid local app directory')
  const path = join(parent, name)
  if (create) await mkdir(path, { recursive: true })
  if (!(await lstat(path)).isDirectory()) throw new Error('Invalid local app directory')
  const directory = await realpath(path)
  const nameInParent = relative(parent, directory)
  const sameName = process.platform === 'win32' ? nameInParent.toLowerCase() === name.toLowerCase() : nameInParent === name
  if (!sameName) throw new Error('Invalid local app directory')
  return directory
}

// Only server-selected child names are allowed. Reads must not create folders.
export function createAppDirectoryResolver(documentsDirectory) {
  return async function resolveAppDirectory(children, create = true) {
    documentsDirectory ??= await getDocumentsDirectory()
    if (!isAbsolute(documentsDirectory)) throw new Error('Documents directory is unavailable')
    try {
      if (create) await mkdir(documentsDirectory, { recursive: true })
      let directory = await realpath(documentsDirectory)
      for (const name of [GRAPH_EXPORT_DIRECTORY_NAME, ...children]) {
        directory = await ensureChildDirectory(directory, name, create)
      }
      return directory
    } catch (error) {
      if (!create && error.code === 'ENOENT') return null
      throw error
    }
  }
}

export async function readUpload(req) {
  if (Number(req.headers['content-length']) > MAX_UPLOAD_BYTES) return null
  const chunks = []
  let size = 0
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length
    if (size > MAX_UPLOAD_BYTES) return null
    chunks.push(chunk)
  }
  return Buffer.concat(chunks, size)
}

export function localDocumentsPlugin(name, createMiddleware, options) {
  function install(server) {
    const middleware = createMiddleware({ ...options, base: server.config.base })
    server.middlewares.use(middleware)
    // Answer this exact route before Vite's CORS and SPA fallback middleware.
    const stack = server.middlewares.stack
    const index = stack.findIndex(layer => layer.handle === middleware)
    if (index > 0) stack.unshift(...stack.splice(index, 1))
  }
  return {
    name,
    apply: 'serve',
    configureServer: install,
    configurePreviewServer: install,
  }
}
