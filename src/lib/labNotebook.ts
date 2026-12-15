import type { LabId } from './routes'

type LabNote = { text: string; cursor: number }
type NoteStorage = Pick<Storage, 'getItem' | 'setItem'>

// Keep a failed write available when switching labs within this tab.
const unsaved = new Map<LabId, LabNote>()

function browserStorage(): NoteStorage | undefined {
  try {
    return typeof window === 'undefined' ? undefined : window.localStorage
  } catch {
    return undefined
  }
}

export function countNoteCharacters(text: string): number {
  return Array.from(text.replace(/[\r\n]/g, '')).length
}

function readNote(storage: NoteStorage | undefined, key: string): LabNote | null {
  const raw = storage?.getItem(key)
  if (!raw) return null
  const note = JSON.parse(raw)
  if (typeof note?.text !== 'string') return null
  const cursor = Number.isInteger(note.cursor) ? Math.max(0, Math.min(note.cursor, note.text.length)) : 0
  return { text: note.text, cursor }
}

export function openLabNotebook(lab: LabId, storage = browserStorage()) {
  const key = `arknights-lab-notebook-v1:${lab}`
  let saved: LabNote | null = null
  try {
    saved = readNote(storage, key)
  } catch {
    // The editor remains usable when the browser refuses reads or the record is invalid.
  }
  const initial = unsaved.get(lab) ?? saved ?? { text: '', cursor: 0 }

  function save(text: string, cursor: number): boolean {
    const next = { text, cursor }
    try {
      if (storage) {
        // A cursor move in an old tab must not replace newer text from another tab.
        if (text === saved?.text && readNote(storage, key)?.text !== text) return true
        storage.setItem(key, JSON.stringify(next))
        saved = next
        unsaved.delete(lab)
        return true
      }
    } catch {
      // The page indicates that this is an in-memory draft only.
    }
    unsaved.set(lab, next)
    return false
  }

  return { initial, pending: unsaved.has(lab), save }
}
