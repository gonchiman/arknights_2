import { lstat, open, unlink } from 'node:fs/promises'
import { join } from 'node:path'
import { getChartDirectoryFilename } from '../src/lib/chartDirectoryDestination.ts'
import { CHART_IMAGE_FILENAME_BYTE_LIMIT } from '../src/lib/chartImageFilename.ts'
import { GRAPH_EXPORT_DIRECTORY_NAME } from '../src/lib/graphExportDirectory.ts'
import { createAppDirectoryResolver, localDocumentsPlugin, readUpload, reply, requestOrigin } from './localDocuments.mjs'

const LOCAL_ROUTE = '/__local/graph-export'
const SUBFOLDERS = new Set(['墨染めの書閣', '物理・術比較ラボ', 'DC3'])
const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
const ZIP_SIGNATURES = [Buffer.from([80, 75, 3, 4]), Buffer.from([80, 75, 5, 6])]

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
  const resolveAppDirectory = createAppDirectoryResolver(documentsDirectory)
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
      const destination = await resolveAppDirectory(upload.subfolder ? [upload.subfolder] : [])
      const filename = await writeUpload(destination, upload, bytes)
      if (!res.destroyed) reply(res, 200, { filename })
    } catch {
      if (!res.destroyed) reply(res, 500, { error: 'ドキュメントの保存先に画像を保存できませんでした。' })
    }
  }
}

export function localGraphExportPlugin(options = {}) {
  return localDocumentsPlugin('local-graph-export', createLocalGraphExportMiddleware, options)
}
