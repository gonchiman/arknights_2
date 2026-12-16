import { execFile } from 'node:child_process'
import { lstat, mkdir, open, realpath, unlink } from 'node:fs/promises'
import { homedir } from 'node:os'
import { isAbsolute, join, relative } from 'node:path'
import { promisify } from 'node:util'
import { getChartDirectoryFilename } from '../src/lib/chartDirectoryDestination.ts'
import { CHART_IMAGE_FILENAME_BYTE_LIMIT } from '../src/lib/chartImageFilename.ts'
import { GRAPH_EXPORT_DIRECTORY_NAME } from '../src/lib/graphExportDirectory.ts'

const LOCAL_ROUTE = '/__local/graph-export'
const LOOPBACK_PEERS = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1'])
const SUBFOLDERS = new Set(['墨染めの書閣', '物理・術比較ラボ', 'DC3'])
const MAX_UPLOAD_BYTES = 256 * 1024 * 1024
const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
const ZIP_SIGNATURES = [Buffer.from([80, 75, 3, 4]), Buffer.from([80, 75, 5, 6])]
const run = promisify(execFile)

function requestOrigin(req) {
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

function reply(res, statusCode, result) {
  for (const name of res.getHeaderNames()) {
    if (name.toLowerCase().startsWith('access-control-')) res.removeHeader(name)
  }
  res.statusCode = statusCode
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.end(JSON.stringify(result))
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

async function ensureChildDirectory(parent, name) {
  const path = join(parent, name)
  await mkdir(path, { recursive: true })
  if (!(await lstat(path)).isDirectory()) throw new Error('Invalid graph export directory')
  const directory = await realpath(path)
  const nameInParent = relative(parent, directory)
  const sameName = process.platform === 'win32' ? nameInParent.toLowerCase() === name.toLowerCase() : nameInParent === name
  if (!sameName) throw new Error('Invalid graph export directory')
  return directory
}

function getUpload(req, requestUrl) {
  const query = requestUrl.searchParams
  const filename = query.get('filename')
  const subfolder = query.get('subfolder')
  if (!filename || Buffer.byteLength(filename) > CHART_IMAGE_FILENAME_BYTE_LIMIT
    || query.getAll('filename').length !== 1 || query.getAll('subfolder').length > 1
    || [...query.keys()].some(key => key !== 'filename' && key !== 'subfolder')
    || (subfolder !== null && !SUBFOLDERS.has(subfolder))) return null

  const format = /\.(png|zip)$/i.exec(filename)?.[1].toLowerCase()
  if (!format || /^(?:con|prn|aux|nul|conin\$|conout\$|com[0-9¹²³]|lpt[0-9¹²³]) *(?:\.|$)/i.test(filename.trim())) return null
  try { getChartDirectoryFilename(filename, 1, format) }
  catch { return null }

  const contentType = req.headers['content-type']
  const expectedType = format === 'png' ? 'image/png' : 'application/zip'
  if (contentType !== expectedType || req.headers['content-encoding'] !== undefined) return null
  return { filename, subfolder, format }
}

async function readUpload(req) {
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

async function writeUpload(directory, { filename, format }, bytes) {
  for (let copy = 1; ; copy += 1) {
    const availableName = getChartDirectoryFilename(filename, copy, format)
    const path = join(directory, availableName)
    let file
    try { file = await open(path, 'wx') }
    catch (error) {
      if (error.code === 'EEXIST' || error.code === 'EISDIR') continue
      throw error
    }
    let created
    try {
      created = await file.stat({ bigint: true })
      await file.writeFile(bytes)
      await file.close()
      return availableName
    } catch (error) {
      await file.close().catch(() => {})
      try {
        const current = await lstat(path, { bigint: true })
        if (created?.ino && current.dev === created.dev && current.ino === created.ino) await unlink(path)
      } catch { /* Keep the original write error. */ }
      throw error
    }
  }
}

export function createLocalGraphExportMiddleware({ base = '/', documentsDirectory } = {}) {
  const prefix = base.replace(/^\/+|\/+$/g, '')
  const route = (prefix ? '/' + prefix : '') + LOCAL_ROUTE
  let resolvedDocumentsDirectory = documentsDirectory
  return async function localGraphExportMiddleware(req, res, next) {
    const url = req.url ?? ''
    if (url.split(/[?#]/, 1)[0] !== route) return next()
    const origin = requestOrigin(req)
    if (!origin) return reply(res, 403, { error: 'ローカル画像出力へのアクセスは許可されていません。' })
    if (req.method === 'GET' && url === route) {
      return reply(res, 200, { label: `ドキュメント / ${GRAPH_EXPORT_DIRECTORY_NAME}` })
    }
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'GET, POST')
      return reply(res, 405, { error: '画像出力の操作を確認してください。' })
    }
    const requestUrl = new URL(url, origin)
    const upload = requestUrl.hash ? null : getUpload(req, requestUrl)
    if (!upload) return reply(res, 400, { error: 'ファイル名、画像形式、保存先を確認してください。' })
    try {
      const bytes = await readUpload(req)
      if (bytes === null) {
        res.setHeader('Connection', 'close')
        return reply(res, 413, { error: '画像出力が保存できるサイズを超えています。' })
      }
      const signatures = upload.format === 'png' ? [PNG_SIGNATURE] : ZIP_SIGNATURES
      if (!signatures.some(signature => bytes.subarray(0, signature.length).equals(signature))) {
        return reply(res, 400, { error: 'PNGまたはZIPの内容を確認してください。' })
      }
      if (res.destroyed) return
      resolvedDocumentsDirectory ??= await getDocumentsDirectory()
      if (!isAbsolute(resolvedDocumentsDirectory)) throw new Error('Documents directory is unavailable')
      await mkdir(resolvedDocumentsDirectory, { recursive: true })
      const documents = await realpath(resolvedDocumentsDirectory)
      const root = await ensureChildDirectory(documents, GRAPH_EXPORT_DIRECTORY_NAME)
      const destination = upload.subfolder ? await ensureChildDirectory(root, upload.subfolder) : root
      const filename = await writeUpload(destination, upload, bytes)
      if (!res.destroyed) reply(res, 200, { filename })
    } catch {
      if (!res.destroyed) reply(res, 500, { error: 'ドキュメントの保存先に画像を保存できませんでした。' })
    }
  }
}

export function localGraphExportPlugin(options = {}) {
  function install(server) {
    const middleware = createLocalGraphExportMiddleware({ ...options, base: server.config.base })
    server.middlewares.use(middleware)
    // Answer this exact route before Vite's CORS and SPA fallback middleware.
    const stack = server.middlewares.stack
    const index = stack.findIndex(layer => layer.handle === middleware)
    if (index > 0) stack.unshift(...stack.splice(index, 1))
  }
  return {
    name: 'local-graph-export',
    apply: 'serve',
    configureServer: install,
    configurePreviewServer: install,
  }
}
