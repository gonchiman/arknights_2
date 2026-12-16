import type { LabId } from './routes.ts'

export type NotebookImage = { id: number; name: string; width: number; height: number; file?: string }
export type NotebookUnit = { text: string; image?: NotebookImage; placeholder?: true }
export type DeletedNotebookUnit = { unit: NotebookUnit; slot: number; deletedAt: number }
export type LabNote = {
  units: NotebookUnit[]
  trash?: DeletedNotebookUnit[]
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

export function isNotebookUnit(unit: unknown): unit is NotebookUnit {
  if (!unit || typeof unit !== 'object' || !('text' in unit) || typeof unit.text !== 'string') return false
  const image = (unit as NotebookUnit).image
  return image === undefined || !!image && Number.isSafeInteger(image.id) && image.id > 0 &&
    typeof image.name === 'string' && Number.isInteger(image.width) && image.width > 0 &&
    Number.isInteger(image.height) && image.height > 0
}

function readTrash(entries: unknown, unitCount: number): DeletedNotebookUnit[] {
  if (!Array.isArray(entries)) return []
  const slots = new Set<number>()
  return entries.filter(entry => {
    if (!isNotebookUnit(entry?.unit) || !Number.isSafeInteger(entry.deletedAt) ||
        !Number.isFinite(new Date(entry.deletedAt).getTime()) ||
        !Number.isInteger(entry.slot) || entry.slot < 0 || entry.slot >= unitCount + entries.length ||
        slots.has(entry.slot)) return false
    slots.add(entry.slot)
    return true
  })
}

function readNote(raw: string | null, previous: string | null): LabNote {
  const data = JSON.parse(raw ?? previous ?? 'null')
  const units: NotebookUnit[] = raw === null && typeof data?.text === 'string'
    ? [{ text: data.text }]
    : data?.units
  if (!Array.isArray(units) || !units.length || !units.every(isNotebookUnit)) {
    return { units: [{ text: '' }], active: 0, cursor: 0, imagePercent: 34 }
  }
  const active = Number.isInteger(data.active) && units[data.active] ? data.active : 0
  const cursor = Number.isInteger(data.cursor) ? Math.max(0, Math.min(data.cursor, units[active].text.length)) : 0
  const trash = readTrash(data.trash, units.length)
  const note = { units, active, cursor, imagePercent: clampImagePercent(data.imagePercent) }
  return trash.length ? { ...note, trash } : note
}

export type NotebookImageTarget = number | 'append'

function unitsForAppend(note: LabNote): NotebookUnit[] {
  // Once another unit follows it, the empty editor has a position of its own.
  const units = note.units.slice()
  if (units[0].placeholder) {
    units[0] = { ...units[0] }
    delete units[0].placeholder
  }
  return units
}

export function addNotebookUnit(note: LabNote): LabNote {
  const units = unitsForAppend(note)
  units.push({ text: '' })
  return { ...note, units, active: note.units.length, cursor: 0 }
}

export function swapNotebookUnits(note: LabNote, from: number, to: number): LabNote {
  if (from === to || !note.units[from] || !note.units[to]) return note
  // Only the two visible units trade places. Deleted units keep their reserved slots.
  const units = note.units.slice()
  units[from] = note.units[to]
  units[to] = note.units[from]
  const active = note.active === from ? to : note.active === to ? from : note.active
  return { ...note, units, active }
}

export function removeNotebookUnit(note: LabNote, index: number, deletedAt = Date.now()): LabNote {
  const unit = note.units[index]
  if (!unit || (note.units.length === 1 && !unit.text && !unit.image)) return note
  // Reserve the unit's slot in the full sequence, including earlier deletions.
  // This keeps neighbouring units in order even when restored out of order.
  const previous = note.trash ?? []
  let slot = index
  for (const occupied of previous.map(entry => entry.slot).sort((a, b) => a - b)) {
    if (occupied > slot) break
    slot++
  }
  const trash = [{ unit, slot, deletedAt }, ...previous]
  const units = note.units.filter((_, i) => i !== index)
  if (!units.length) units.push({ text: '', placeholder: true })
  const active = index < note.active ? note.active - 1 : Math.min(note.active, units.length - 1)
  return { ...note, units, trash, active, cursor: note.active === index ? 0 : note.cursor }
}

export function restoreNotebookUnit(note: LabNote, entry: DeletedNotebookUnit): LabNote {
  if (!note.trash?.includes(entry)) return note
  const trash = note.trash.filter(item => item !== entry)
  const [first] = note.units
  const replaceBlank = note.units.length === 1 && first.placeholder && !first.text && !first.image
  const units = replaceBlank ? [] : note.units.slice()
  const before = trash.filter(item => item.slot < entry.slot).length
  const active = Math.min(units.length, entry.slot - before)
  units.splice(active, 0, entry.unit)
  const restored: LabNote = { units, active, cursor: 0, imagePercent: note.imagePercent }
  if (trash.length) restored.trash = trash
  return restored
}

export function addNotebookImages(note: LabNote, images: NotebookImage[], target?: NotebookImageTarget): LabNote {
  if (!images.length) return note
  const units = unitsForAppend(note)
  // File selection fills an empty last unit. Only a single, targeted drop replaces an image.
  const index = target ?? units.length - 1
  let firstNew = 0
  if (index !== 'append' && units[index] && (!units[index].image || (target !== undefined && images.length === 1))) {
    units[index] = { text: units[index].text, image: images[0] }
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
          if (next.units === saved.units && next.trash === saved.trash) return true
          const other = readNote(latest, null)
          if (JSON.stringify(other.units) !== JSON.stringify(saved.units) ||
              JSON.stringify(other.trash) !== JSON.stringify(saved.trash)) {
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
