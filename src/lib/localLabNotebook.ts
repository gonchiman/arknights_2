import type { LabNote, LabNotebookKind, NotebookImage } from './labNotebook'
import { isDiskNote } from './labNotebookFile'
import { discardNotebookImages, loadNotebookImage } from './labNotebookImages'
import { NotebookConflict, openNotebookFiles, type NotebookSession, type NotebookSnapshot } from './labNotebookSync'
import { localHeaders, localRequest } from './localDocuments'
import type { LabId } from './routes'

function endpoint(lab: LabId, kind: LabNotebookKind, file?: string) {
  const query = new URLSearchParams(file ? { lab, file } : { lab })
  return `${import.meta.env.BASE_URL}__local/lab-${kind}?${query}`
}

export function imageReader(lab: LabId, kind: LabNotebookKind, session?: NotebookSession) {
  return async (image: NotebookImage) => {
    const file = session?.fileFor(image)
    if (!file) return loadNotebookImage(image.id, kind)
    const response = await fetch(endpoint(lab, kind, file), { ...localRequest, headers: localHeaders })
    if (!response.ok) throw new Error('画像が見つかりません。')
    return response.blob()
  }
}

async function encodeImage(id: number, kind: LabNotebookKind) {
  const blob = await loadNotebookImage(id, kind)
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('画像を読み込めませんでした。'))
    reader.onload = () => resolve((reader.result as string).split(',')[1])
    reader.readAsDataURL(blob)
  })
}

async function snapshot(response: Response): Promise<NotebookSnapshot | null> {
  if (response.status === 409) throw new NotebookConflict()
  const data = await response.json()
  if (!response.ok) throw new Error(data?.error || 'ファイルにアクセスできませんでした。')
  if (data?.revision === null && data.note === null) return null
  if (typeof data?.revision !== 'string' || !isDiskNote(data.note)) throw new Error('ファイルの形式を確認してください。')
  return data
}

export async function readLocalNotebook(lab: LabId, kind: LabNotebookKind, legacy: LabNote, signal: AbortSignal) {
  const url = endpoint(lab, kind)
  const response = await fetch(url, { ...localRequest, headers: localHeaders, signal })
  // A static site served locally may have no Vite file API.
  if (response.status === 404 || response.headers.get('Content-Type')?.startsWith('text/html')) return null
  const disk = await snapshot(response)
  let storage
  try { storage = window.localStorage } catch { /* Browser storage is optional. */ }
  return openNotebookFiles(lab, disk, legacy, storage, {
    encode: id => encodeImage(id, kind),
    release: ids => { void discardNotebookImages(ids.map(id => ({ id })), kind).catch(console.warn) },
    async write(request) {
      const body = JSON.stringify(request)
      const saved = await snapshot(await fetch(url, {
        ...localRequest, method: 'POST', headers: { ...localHeaders, 'Content-Type': 'application/json' },
        body, keepalive: body.length < 60_000 && new Blob([body]).size < 60_000,
      }))
      if (!saved) throw new Error('ファイルに保存できませんでした。')
      return saved
    },
  }, kind)
}
