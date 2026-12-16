import { loadSlideImage } from './slideComposer'
import type { NotebookImage } from './labNotebook'

const storeName = 'images'

/** Keep image data out of the synchronous text autosave. */
async function withImages<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => T) {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('arknights-lab-notebook', 1)
    request.onupgradeneeded = () => request.result.createObjectStore(storeName, { autoIncrement: true })
    request.onerror = () => reject(request.error)
    request.onsuccess = () => resolve(request.result)
  })
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = db.transaction(storeName, mode)
      transaction.onabort = () => reject(transaction.error)
      const result = run(transaction.objectStore(storeName))
      transaction.oncomplete = () => resolve(result)
    })
  } finally {
    db.close()
  }
}

export async function storeNotebookImages(files: File[]): Promise<NotebookImage[]> {
  // Decode one file at a time and validate the whole selection before writing.
  const metadata = []
  for (const file of files) {
    const { name, width, height } = await loadSlideImage(file)
    metadata.push({ name, width, height })
  }
  try {
    const requests = await withImages('readwrite', store => files.map(file => store.add(file)))
    return metadata.map((info, i) => ({ ...info, id: requests[i].result as number }))
  } catch {
    throw new Error('画像を保存できませんでした。ブラウザーの保存設定と空き容量を確認してください。')
  }
}

export async function loadNotebookImage(id: number): Promise<Blob> {
  const request = await withImages('readonly', store => store.get(id))
  if (!(request.result instanceof Blob)) throw new Error('画像が見つかりません。')
  return request.result
}

export async function discardNotebookImages(images: Pick<NotebookImage, 'id'>[]) {
  await withImages('readwrite', store => images.forEach(image => store.delete(image.id)))
}
