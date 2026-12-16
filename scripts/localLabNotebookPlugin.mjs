import { isNotebookImageFile, LAB_NOTE_NAMES } from '../src/lib/labNotebookFile.ts'
import { readLabNotebook, readLabNotebookImage, writeLabNotebook } from './labNotebookFiles.mjs'
import { createAppDirectoryResolver, localDocumentsPlugin, readUpload, reply, requestOrigin } from './localDocuments.mjs'

const LOCAL_ROUTE = '/__local/lab-notebook'
const errors = {
  400: 'ラボノートの指定や内容を確認してください。',
  403: 'ローカルのラボノートへのアクセスは許可されていません。',
  404: 'ノートの画像が見つかりません。',
  405: 'ラボノートの操作を確認してください。',
  409: '別の場所でノートが更新されたため、上書きできませんでした。',
  413: 'ノートと画像の合計サイズが上限を超えています。',
  500: 'ドキュメントのラボノートにアクセスできませんでした。',
}

export function createLocalLabNotebookMiddleware({ base = '/', documentsDirectory } = {}) {
  const prefix = base.replace(/^\/+|\/+$/g, '')
  const route = (prefix ? '/' + prefix : '') + LOCAL_ROUTE
  const resolveAppDirectory = createAppDirectoryResolver(documentsDirectory)
  return async function localLabNotebookMiddleware(req, res, next) {
    const url = req.url ?? ''
    if (url.split(/[?#]/, 1)[0] !== route) return next()
    const fail = status => reply(res, status, { error: errors[status] })
    const origin = requestOrigin(req)
    if (!origin) return fail(403)
    const writing = req.method === 'POST'
    if (!writing && req.method !== 'GET') {
      res.setHeader('Allow', 'GET, POST')
      return fail(405)
    }
    const query = new URL(url, origin).searchParams
    const lab = query.get('lab')
    const file = query.get('file')
    if (url.includes('#') || !Object.hasOwn(LAB_NOTE_NAMES, lab)
      || query.size !== (file === null ? 1 : 2)
      || (file !== null && (writing || !isNotebookImageFile(file)))) return fail(400)

    try {
      let payload
      if (writing) {
        if (!/^application\/json(?:;\s*charset=utf-8)?$/i.test(req.headers['content-type'])
          || req.headers['content-encoding'] !== undefined) return fail(400)
        const bytes = await readUpload(req)
        if (bytes === null) {
          res.setHeader('Connection', 'close')
          return fail(413)
        }
        try { payload = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)) }
        catch { return fail(400) }
        if (res.destroyed) return
      }
      const directory = await resolveAppDirectory(['ラボノート', LAB_NOTE_NAMES[lab]], writing)
      if (file !== null) {
        if (!directory) return fail(404)
        const { bytes, type } = await readLabNotebookImage(directory, lab, file)
        return reply(res, 200, bytes, type)
      }
      if (!directory) return reply(res, 200, { revision: null, note: null })
      const result = writing
        ? await writeLabNotebook(directory, lab, payload)
        : await readLabNotebook(directory, lab)
      if (!res.destroyed) reply(res, 200, result)
    } catch (error) {
      if (!res.destroyed) fail([400, 404, 409, 413].includes(error.status) ? error.status : 500)
    }
  }
}

export function localLabNotebookPlugin(options = {}) {
  return localDocumentsPlugin('local-lab-notebook', createLocalLabNotebookMiddleware, options)
}
