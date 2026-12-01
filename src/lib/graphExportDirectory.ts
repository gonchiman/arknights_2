import {
  createChartDirectoryWriter, getChartDirectorySavePicker,
  type ChartDirectoryHandle, type ChartDirectorySavePicker, type ChartDirectoryWriter,
} from './chartDirectoryDestination.ts'

type GraphExportDirectoryPicker = ChartDirectorySavePicker
type PermissionOptions = { mode: 'readwrite' }
type ExportFormat = 'png' | 'zip'

interface ExportDirectoryHandle extends ChartDirectoryHandle {
  getDirectoryHandle: (name: string, options: { create: true }) => Promise<ExportDirectoryHandle>
  queryPermission: (options: PermissionOptions) => Promise<PermissionState>
  requestPermission: (options: PermissionOptions) => Promise<PermissionState>
}

export interface GraphExportDirectory {
  handle: ExportDirectoryHandle
  label: string
}

export class GraphExportDirectoryError extends Error {}

export const GRAPH_EXPORT_DIRECTORY_NAME = 'Arknights Analyze Tool'
const DATABASE_NAME = 'arknights-graph-export'
const STORE_NAME = 'settings'
const DIRECTORY_KEY = 'export-directory'
const PERMISSION: PermissionOptions = { mode: 'readwrite' }

export function getGraphExportDirectoryPicker(): GraphExportDirectoryPicker | undefined {
  const picker = getChartDirectorySavePicker()
  if (!picker) return undefined
  try {
    return window.indexedDB ? picker : undefined
  } catch {
    return undefined
  }
}

function openDirectoryDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = window.indexedDB.open(DATABASE_NAME, 1)
    request.onupgradeneeded = () => request.result.createObjectStore(STORE_NAME)
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function useDirectoryStore<T>(
  mode: IDBTransactionMode, operation: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const database = await openDirectoryDatabase()
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, mode)
      const request = operation(transaction.objectStore(STORE_NAME))
      transaction.oncomplete = () => resolve(request.result)
      transaction.onabort = () => reject(transaction.error)
    })
  } finally {
    database.close()
  }
}

export async function readGraphExportDirectory(): Promise<GraphExportDirectory | null> {
  try {
    const stored: GraphExportDirectory | undefined = await useDirectoryStore('readonly', store => store.get(DIRECTORY_KEY))
    return stored ?? null
  } catch (cause) {
    throw new GraphExportDirectoryError('登録した保存先を読み込めませんでした。', { cause })
  }
}

/** Invoke before any rendering so the picker runs from the initiating click. */
export async function selectGraphExportDirectory(picker: GraphExportDirectoryPicker): Promise<GraphExportDirectory | null> {
  let picked: ExportDirectoryHandle
  try {
    picked = await picker({ id: 'graph-export-parent', mode: 'readwrite', startIn: 'documents' }) as ExportDirectoryHandle
  } catch (cause) {
    if (cause instanceof DOMException && cause.name === 'AbortError') return null
    throw new GraphExportDirectoryError('フォルダーを選択できませんでした。', { cause })
  }
  let folder: GraphExportDirectory
  if (picked.name.toLowerCase() === GRAPH_EXPORT_DIRECTORY_NAME.toLowerCase()) {
    folder = { handle: picked, label: picked.name }
  } else {
    try {
      const handle = await picked.getDirectoryHandle(GRAPH_EXPORT_DIRECTORY_NAME, { create: true })
      folder = { handle, label: `${picked.name} / ${handle.name}` }
    } catch (cause) {
      throw new GraphExportDirectoryError('専用フォルダーを開けませんでした。保存先を選び直してください。', { cause })
    }
  }
  try {
    await useDirectoryStore('readwrite', store => store.put(folder, DIRECTORY_KEY))
  } catch (cause) {
    throw new GraphExportDirectoryError('保存先を登録できませんでした。', { cause })
  }
  return folder
}

function writeError(cause: unknown, subfolderName?: string): GraphExportDirectoryError {
  if (cause instanceof DOMException && cause.name === 'NotFoundError') {
    if (subfolderName !== undefined) {
      return new GraphExportDirectoryError(`「${subfolderName}」フォルダーが見つかりません。保存をやり直してください。`, { cause })
    }
    return new GraphExportDirectoryError('登録したフォルダーが見つかりません。「変更」から選び直してください。', { cause })
  }
  if (cause instanceof DOMException && cause.name === 'NotAllowedError') {
    return new GraphExportDirectoryError('書き込みが許可されていません。保存先へのアクセスを許可するか、「変更」から選び直してください。', { cause })
  }
  return new GraphExportDirectoryError('登録したフォルダーに保存できませんでした。', { cause })
}

/** Renew permission from the save click, before the image or ZIP is generated. */
export async function getGraphExportDirectoryDestination(
  folder: GraphExportDirectory, format: ExportFormat, subfolderName?: string,
): Promise<ChartDirectoryWriter> {
  const { handle } = folder
  try {
    if (await handle.queryPermission(PERMISSION) !== 'granted'
      && await handle.requestPermission(PERMISSION) !== 'granted') {
      throw new DOMException('Write permission denied', 'NotAllowedError')
    }
  } catch (cause) {
    throw writeError(cause)
  }
  let destination = handle
  if (subfolderName !== undefined) {
    try {
      destination = await handle.getDirectoryHandle(subfolderName, { create: true })
    } catch (cause) {
      if (cause instanceof DOMException && cause.name === 'TypeMismatchError') {
        throw new GraphExportDirectoryError(
          `保存先に「${subfolderName}」というファイルがあるため、同名のフォルダーを作成できません。`, { cause },
        )
      }
      throw writeError(cause)
    }
  }
  const writer = createChartDirectoryWriter(destination, format)
  return {
    ...writer,
    async write(filename, blob) {
      const trimmedName = filename.trim()
      const extension = `.${format}`
      const outputName = trimmedName.toLowerCase().endsWith(extension) ? trimmedName : trimmedName + extension
      try {
        // Keep the collision check and write together across tabs of the same origin.
        const locks = globalThis.navigator?.locks
        if (locks) return await locks.request(DATABASE_NAME, () => writer.write(outputName, blob))
        return await writer.write(outputName, blob)
      } catch (cause) {
        throw writeError(cause, subfolderName)
      }
    },
  }
}
