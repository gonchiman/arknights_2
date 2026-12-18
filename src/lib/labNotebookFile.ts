import {
  clampImagePercent, isNotebookUnit, LAB_NOTEBOOK_TITLES, type LabNote, type LabNotebookKind, type NotebookImage,
} from './labNotebook.ts'
import type { LabId } from './routes.ts'

export const LAB_NOTE_NAMES: Record<LabId, string> = {
  'physical-arts-lab': '物理・術比較ラボ',
  'normal-elite-lab': '通常敵・エリート耐久力比較ラボ',
  'mech-accord-lab': '操機術師の倍率分布ラボ',
}

export function isNotebookImageFile(file: unknown): file is string {
  // The writer increments the largest file number it finds as a JS number.
  return typeof file === 'string' && /^images\/[0-9]{3,15}\.(png|jpg|webp|gif)$/.test(file)
}

// Keep every reference, including repeated uses of one image and recoverable units.
export function noteImages(note: LabNote): NotebookImage[] {
  const units = [...note.units, ...(note.trash ?? []).map(entry => entry.unit)]
  return units.flatMap(unit => unit.image ? [unit.image] : [])
}

function isIndex(value: unknown, length: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < length
}

export function isDiskNote(note: unknown, allowMissingFile = false): note is LabNote {
  if (!note || typeof note !== 'object' || Array.isArray(note)) return false
  const { units, active, cursor, imagePercent, trash = [] } = note as Partial<LabNote>
  if (!Array.isArray(units) || !Array.isArray(trash) || !isIndex(active, units.length) ||
      typeof imagePercent !== 'number' || imagePercent !== clampImagePercent(imagePercent)) return false

  // Browser IDs and disk filenames are assigned independently, but each pair is stable.
  const images = new Map<number, NotebookImage>()
  const files = new Set<string>()
  function validUnit(unit: unknown) {
    if (!isNotebookUnit(unit) || (unit.placeholder !== undefined && unit.placeholder !== true)) return false
    const { image } = unit
    if (!image) return true
    const previous = images.get(image.id)
    if (previous) {
      return previous.file === image.file && previous.name === image.name &&
        previous.width === image.width && previous.height === image.height
    }
    if (image.file !== undefined) {
      if (!isNotebookImageFile(image.file) || files.has(image.file)) return false
      files.add(image.file)
    } else if (!allowMissingFile) return false
    images.set(image.id, image)
    return true
  }

  for (const unit of units) if (!validUnit(unit)) return false
  if (!isIndex(cursor, units[active].text.length + 1)) return false
  const slots = new Set<number>()
  for (const entry of trash) {
    if (!validUnit(entry?.unit) || !isIndex(entry.slot, units.length + trash.length) ||
        slots.has(entry.slot) || !Number.isSafeInteger(entry.deletedAt) ||
        !Number.isFinite(new Date(entry.deletedAt).getTime())) return false
    slots.add(entry.slot)
  }
  return true
}

function markdownText(text: string) {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replace(/[\\`*_[\]~|]/g, '\\$&')
    .replace(/^([ \t]*)([#=+-])/gm, '$1\\$2')
    .replace(/^([ \t]*\d{1,9})([.)])(?=[ \t]|$)/gm, '$1\\$2')
}

export function renderLabMarkdown(lab: LabId, note: LabNote, kind: LabNotebookKind = 'notebook'): string {
  const blocks = [`# ${LAB_NOTE_NAMES[lab]} / ${LAB_NOTEBOOK_TITLES[kind]}`]
  note.units.forEach(({ image, text }, index) => {
    blocks.push(`## ユニット${index + 1}`)
    if (image && isNotebookImageFile(image.file)) {
      const alt = markdownText(image.name.replace(/[\r\n]+/g, ' '))
      blocks.push(`![${alt}](${image.file})`)
    }
    if (text) blocks.push(markdownText(text).replace(/\r\n?|\n/g, '  \n'))
  })
  return blocks.join('\n\n') + '\n'
}
