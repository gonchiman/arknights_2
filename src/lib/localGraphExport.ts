import { getChartDirectoryFilename } from './chartDirectoryDestination'
import { GraphExportDirectoryError } from './graphExportDirectory'

const endpoint = `${import.meta.env.BASE_URL}__local/graph-export`
const headers = { 'X-Arknights-Local-Write': '1' }
const requestOptions = { mode: 'same-origin', credentials: 'omit', redirect: 'error', cache: 'no-store' } as const

export async function readLocalGraphExportLabel(signal: AbortSignal): Promise<string | null> {
  if (!['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname)) return null
  const response = await fetch(endpoint, { ...requestOptions, headers, signal })
  if (!response.ok || response.headers.get('Content-Type')?.split(';')[0] !== 'application/json') {
    await response.body?.cancel()
    return null
  }
  const result: { label?: unknown } = await response.json()
  return typeof result?.label === 'string' && result.label.trim() ? result.label : null
}

export async function writeLocalGraphExport(
  filename: string, blob: Blob, format: 'png' | 'zip', subfolderName?: string,
): Promise<string> {
  const failureMessage = 'ローカルの保存先に書き込めませんでした。'
  try {
    const extension = `.${format}`
    const outputName = filename.toLowerCase().endsWith(extension) ? filename : filename + extension
    const query = new URLSearchParams({ filename: getChartDirectoryFilename(outputName, 1, format) })
    if (subfolderName) query.set('subfolder', subfolderName)
    const response = await fetch(`${endpoint}?${query}`, {
      ...requestOptions,
      method: 'POST',
      headers: { ...headers, 'Content-Type': format === 'png' ? 'image/png' : 'application/zip' },
      body: blob,
    })
    const result: { filename?: unknown; error?: unknown } = await response.json()
    if (response.ok && typeof result?.filename === 'string' && result.filename) return result.filename
    throw new GraphExportDirectoryError(typeof result?.error === 'string' ? result.error : failureMessage)
  } catch (cause) {
    if (cause instanceof GraphExportDirectoryError) throw cause
    throw new GraphExportDirectoryError(failureMessage, { cause })
  }
}
