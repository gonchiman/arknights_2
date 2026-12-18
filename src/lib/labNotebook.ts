import type { LabId } from './routes.ts'

export const LAB_NOTEBOOK_TITLES = { notebook: 'ラボノート', script: 'スクリプト' } as const
export type LabNotebookKind = keyof typeof LAB_NOTEBOOK_TITLES

export type NotebookImage = { id: number; name: string; width: number; height: number; file?: string }
export type MarkerColor = 'yellow' | 'mint' | 'pink'
// Offsets match the textarea's selectionStart and selectionEnd (UTF-16, end exclusive).
export type NotebookMark = { start: number; end: number; color: MarkerColor }
export type NotebookUnit = { text: string; image?: NotebookImage; marks?: NotebookMark[]; placeholder?: true }
export type DeletedNotebookUnit = { unit: NotebookUnit; slot: number; deletedAt: number }
export type LabNote = {
  units: NotebookUnit[]
  trash?: DeletedNotebookUnit[]
  active: number
  cursor: number
  imagePercent: number
}
type NoteStorage = Pick<Storage, 'getItem' | 'setItem'>

// Keep failed writes separate when switching documents in the same tab.
const unsaved = new Map<string, { draft: LabNote; base: string | null }>()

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

function isTextBoundary(text: string, offset: number) {
  // A supplementary code point beginning one code unit earlier would be split here.
  return Number.isInteger(offset) && offset >= 0 && offset <= text.length &&
    (text.codePointAt(offset - 1) ?? 0) <= 0xffff
}

function appendMark(marks: NotebookMark[], start: number, end: number, color: MarkerColor) {
  if (start >= end) return
  const last = marks.at(-1)
  if (last?.end === start && last.color === color) last.end = end
  else marks.push({ start, end, color })
}

function withMarks(unit: NotebookUnit, marks: NotebookMark[]): NotebookUnit {
  const next = { ...unit }
  if (marks.length) next.marks = marks
  else delete next.marks
  return next
}

// Discard only damaged highlights, never the accompanying text, image or trash entry.
function readMarks(unit: NotebookUnit) {
  if (unit.marks === undefined) return unit
  const marks: NotebookMark[] = []
  if (Array.isArray(unit.marks)) {
    const valid = unit.marks.filter(mark => mark &&
      (mark.color === 'yellow' || mark.color === 'mint' || mark.color === 'pink') &&
      isTextBoundary(unit.text, mark.start) && isTextBoundary(unit.text, mark.end) && mark.start < mark.end)
    for (const { start, end, color } of valid.sort((a, b) => a.start - b.start)) {
      if (start >= (marks.at(-1)?.end ?? 0)) appendMark(marks, start, end, color)
    }
  }
  return withMarks(unit, marks)
}

export function normalizeNotebookMarks(note: LabNote): LabNote {
  const result = { ...note, units: note.units.map(readMarks) }
  if (note.trash) result.trash = note.trash.map(entry => ({ ...entry, unit: readMarks(entry.unit) }))
  return result
}

// Keep the portions on either side of the changed run, translating the suffix for text edits.
function replaceMarks(previous: NotebookMark[], start: number, end: number, delta: number, color: MarkerColor | null) {
  const marks: NotebookMark[] = []
  for (const mark of previous) appendMark(marks, mark.start, Math.min(mark.end, start), mark.color)
  if (color) appendMark(marks, start, end + delta, color)
  for (const mark of previous) appendMark(marks, Math.max(mark.start, end) + delta, mark.end + delta, mark.color)
  return marks
}

export function markNotebookText(unit: NotebookUnit, start: number, end: number, color: MarkerColor | null): NotebookUnit {
  if (start >= end || !isTextBoundary(unit.text, start) || !isTextBoundary(unit.text, end)) return unit
  const marks = unit.marks ?? []
  if (color === null && !marks.some(mark => mark.start < end && start < mark.end)) return unit
  if (marks.some(mark => mark.start <= start && end <= mark.end && color === mark.color)) return unit
  return withMarks(unit, replaceMarks(marks, start, end, 0, color))
}

export function editNotebookText(unit: NotebookUnit, text: string, cursor: number): NotebookUnit {
  const previous = unit.text
  if (previous === text) return unit
  const next = { ...unit, text }
  delete next.placeholder
  if (!unit.marks?.length) return next

  // The caret after the edit disambiguates insertions and deletions in repeated text.
  const delta = text.length - previous.length
  const limit = Math.min(cursor, text.length) - Math.max(delta, 0)
  let start = 0
  while (start < limit && previous[start] === text[start]) start++
  if (!isTextBoundary(previous, start)) start--
  let end = previous.length
  while (end > start && end + delta > start && previous[end - 1] === text[end + delta - 1]) end--
  if (!isTextBoundary(previous, end)) end++

  // Typing inside a mark inherits its color. Typing beside it or replacing it entirely does not.
  const inside = unit.marks.find(mark => start === end
    ? mark.start < start && start < mark.end
    : mark.start <= start && end <= mark.end && (mark.start < start || end < mark.end))
  return withMarks(next, replaceMarks(unit.marks, start, end, delta, inside?.color ?? null))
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
  return normalizeNotebookMarks(trash.length ? { ...note, trash } : note)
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
    units[index] = { ...units[index], image: images[0] }
    firstNew = 1
  }
  for (const image of images.slice(firstNew)) units.push({ image, text: '' })
  if (units.length === note.units.length) return { ...note, units }
  return { ...note, units, active: units.length - 1, cursor: 0 }
}

export function openLabNotebook(lab: LabId, storage = browserStorage(), kind: LabNotebookKind = 'notebook') {
  const key = `arknights-lab-${kind}-v2:${lab}`
  const pending = unsaved.get(key)
  let conflict = false
  let raw: string | null = null
  let saved: LabNote
  try {
    raw = pending ? pending.base : storage?.getItem(key) ?? null
    // Read v1 without modifying it, including when the notebook is only viewed.
    saved = readNote(raw, raw === null && kind === 'notebook' ? storage?.getItem(`arknights-lab-notebook-v1:${lab}`) ?? null : null)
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
            unsaved.set(key, { draft: next, base: raw })
            return false
          }
        }
        const record = JSON.stringify(next)
        storage.setItem(key, record)
        raw = record
        saved = next
        unsaved.delete(key)
        return true
      }
    } catch {
      // The page indicates that this is an in-memory draft only.
    }
    unsaved.set(key, { draft: next, base: raw })
    return false
  }

  return { initial, pending: !!pending, get conflict() { return conflict }, save }
}
