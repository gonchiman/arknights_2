import type { LabId } from './routes'

export type NotebookImage = { id: number; name: string; width: number; height: number }
export type NotebookUnit = { text: string; image?: NotebookImage }
export type LabNote = {
  units: NotebookUnit[]
  active: number
  cursor: number
  imagePercent: number
}
type NoteStorage = Pick<Storage, 'getItem' | 'setItem'>

// Keep a failed write available when switching labs within this tab.
const unsaved = new Map<LabId, { draft: LabNote; base: string | null }>()

function browserStorage(): NoteStorage | undefined {
  try {
    return typeof window === 'undefined' ? undefined : window.localStorage
  } catch {
    return undefined
  }
}

export function clampImagePercent(value: number) {
  return Number.isFinite(value) ? Math.max(30, Math.min(70, Math.round(value))) : 34
}

function isUnit(unit: NotebookUnit): boolean {
  if (typeof unit?.text !== 'string') return false
  const image = unit.image
  return image === undefined || !!image && Number.isSafeInteger(image.id) && image.id > 0 &&
    typeof image.name === 'string' && Number.isInteger(image.width) && image.width > 0 &&
    Number.isInteger(image.height) && image.height > 0
}

function readNote(raw: string | null, previous: string | null): LabNote {
  const data = JSON.parse(raw ?? previous ?? 'null')
  const units: NotebookUnit[] = raw === null && typeof data?.text === 'string'
    ? [{ text: data.text }]
    : data?.units
  if (!Array.isArray(units) || !units.length || !units.every(isUnit)) {
    return { units: [{ text: '' }], active: 0, cursor: 0, imagePercent: 34 }
  }
  const active = Number.isInteger(data.active) && units[data.active] ? data.active : 0
  const cursor = Number.isInteger(data.cursor) ? Math.max(0, Math.min(data.cursor, units[active].text.length)) : 0
  return { units, active, cursor, imagePercent: clampImagePercent(data.imagePercent) }
}

export type NotebookImageTarget = number | 'append'

export function addNotebookImages(note: LabNote, images: NotebookImage[], target?: NotebookImageTarget): LabNote {
  if (!images.length) return note
  const units = note.units.slice()
  // File selection fills an empty last unit. Only a single, targeted drop replaces an image.
  const index = target ?? units.length - 1
  let firstNew = 0
  if (index !== 'append' && units[index] && (!units[index].image || (target !== undefined && images.length === 1))) {
    units[index] = { ...units[index], image: images[0] }
    firstNew = 1
  }
  for (const image of images.slice(firstNew)) units.push({ image, text: '' })
  if (units.length === note.units.length) return { ...note, units }
  return { ...note, units, active: units.length - 1, cursor: 0 }
}

export function openLabNotebook(lab: LabId, storage = browserStorage()) {
  const key = `arknights-lab-notebook-v2:${lab}`
  const pending = unsaved.get(lab)
  let conflict = false
  let raw: string | null = null
  let saved: LabNote
  try {
    raw = pending ? pending.base : storage?.getItem(key) ?? null
    // Read v1 without modifying it, including when the notebook is only viewed.
    saved = readNote(raw, raw === null ? storage?.getItem(`arknights-lab-notebook-v1:${lab}`) ?? null : null)
  } catch {
    saved = readNote(null, null)
  }
  const initial = pending?.draft ?? saved

  function save(next: LabNote): boolean {
    conflict = false
    try {
      if (storage) {
        const latest = storage.getItem(key)
        if (latest !== raw) {
          // Ignore cursor-only changes. Never replace a newer script or image list.
          if (next.units === saved.units) return true
          const other = readNote(latest, null)
          if (JSON.stringify(other.units) !== JSON.stringify(saved.units)) {
            conflict = true
            unsaved.set(lab, { draft: next, base: raw })
            return false
          }
        }
        const record = JSON.stringify(next)
        storage.setItem(key, record)
        raw = record
        saved = next
        unsaved.delete(lab)
        return true
      }
    } catch {
      // The page indicates that this is an in-memory draft only.
    }
    unsaved.set(lab, { draft: next, base: raw })
    return false
  }

  return { initial, pending: !!pending, get conflict() { return conflict }, save }
}
