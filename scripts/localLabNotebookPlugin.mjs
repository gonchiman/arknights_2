import { LAB_NOTEBOOK_TITLES } from '../src/lib/labNotebook.ts'
import { isNotebookImageFile, LAB_NOTE_NAMES } from '../src/lib/labNotebookFile.ts'
import { readLabNotebook, readLabNotebookImage, writeLabNotebook } from './labNotebookFiles.mjs'
import { createAppDirectoryResolver, localDocumentsPlugin, readUpload, reply, requestOrigin } from './localDocuments.mjs'

function errorMessage(status, title) {
  switch (status) {
    case 400: return `${title}の指定や内容を確認してください。`
    case 403: return `ローカルの${title}へのアクセスは許可されていません。`
    case 404: return `${title}の画像が見つかりません。`
    case 405: return `${title}の操作を確認してください。`
    case 409: return `別の場所で${title}が更新されたため、上書きできませんでした。`
    case 413: return `${title}と画像の合計サイズが上限を超えています。`
    default: return `ドキュメントの${title}にアクセスできませんでした。`
  }
}

export function createLocalLabNotebookMiddleware({ base = '/', documentsDirectory } = {}) {
  const prefix = base.replace(/^\/+|\/+$/g, '')
  const routes = new Map(Object.keys(LAB_NOTEBOOK_TITLES).map(kind =>
    [(prefix ? '/' + prefix : '') + '/__local/lab-' + kind, kind]))
  const resolveAppDirectory = createAppDirectoryResolver(documentsDirectory)
  return async function localLabNotebookMiddleware(req, res, next) {
    const url = req.url ?? ''
    const kind = routes.get(url.split(/[?#]/, 1)[0])
    if (!kind) return next()
    const title = LAB_NOTEBOOK_TITLES[kind]
    const fail = status => reply(res, status, { error: errorMessage(status, title) })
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
      || (kind === 'script' && lab !== 'physical-arts-lab')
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
      const directory = await resolveAppDirectory([title, LAB_NOTE_NAMES[lab]], writing)
      if (file !== null) {
        if (!directory) return fail(404)
        const { bytes, type } = await readLabNotebookImage(directory, lab, file)
        return reply(res, 200, bytes, type)
      }
      if (!directory) return reply(res, 200, { revision: null, note: null })
      const result = writing
        ? await writeLabNotebook(directory, lab, payload, kind)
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
