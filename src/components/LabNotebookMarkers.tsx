import { Fragment, useLayoutEffect, useRef, type RefObject } from 'react'
import type { MarkerColor, NotebookUnit } from '../lib/labNotebook'

const colors = { yellow: '黄色', mint: 'ミント', pink: 'ピンク' }
export type MarkerSelection = { start: number; end: number; text: string; color?: MarkerColor }

// Textarea offsets count UTF-16 code units, including newlines. Map them to the
// same text in the backdrop, which may be split across several <mark> elements.
function selectionRange(layer: HTMLElement, { start, end }: MarkerSelection) {
  const nodes = document.createTreeWalker(layer, NodeFilter.SHOW_TEXT)
  const range = document.createRange()
  let offset = 0
  for (let node = nodes.nextNode(); node; node = nodes.nextNode()) {
    const next = offset + (node.textContent?.length ?? 0)
    if (offset <= start && start < next) range.setStart(node, start - offset)
    if (end <= next) {
      range.setEnd(node, end - offset)
      return range
    }
    offset = next
  }
}

export function LabNotebookMarkers({ selection, backdrop, editor, onChange, onClose }: {
  selection: MarkerSelection
  backdrop: RefObject<HTMLDivElement | null>
  editor: RefObject<HTMLTextAreaElement | null>
  onChange: (color: MarkerColor | null) => void
  onClose: () => void
}) {
  const palette = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const panel = palette.current!
    const layer = backdrop.current!
    const field = editor.current!
    const unit = panel.parentElement!
    const range = selectionRange(layer, selection)
    if (!range) return
    const position = () => {
      const bounds = range.getBoundingClientRect()
      const box = unit.getBoundingClientRect()
      const viewport = window.visualViewport
      const left = viewport?.offsetLeft ?? 0
      const top = viewport?.offsetTop ?? 0
      const right = left + (viewport?.width ?? document.documentElement.clientWidth)
      const bottom = top + (viewport?.height ?? window.innerHeight)
      const header = parseFloat(getComputedStyle(unit).getPropertyValue('--app-topbar-height')) || 0
      const minTop = Math.max(top, header) + 6
      const maxTop = bottom - panel.offsetHeight - 6
      panel.style.visibility = bounds.bottom < minTop || bounds.top > bottom ? 'hidden' : 'visible'

      // Prefer the start of the selection. A long selection can span the whole viewport.
      const above = bounds.top - panel.offsetHeight - 6
      const below = bounds.bottom + 6
      const y = above >= minTop ? above : below <= maxTop ? below : minTop
      const x = bounds.left + (bounds.width - panel.offsetWidth) / 2
      panel.style.left = Math.max(left + 6, Math.min(x, right - panel.offsetWidth - 6)) - box.left + 'px'
      panel.style.top = y - box.top + 'px'
    }
    function outside(event: Event) {
      if (event.target instanceof Node && !panel.contains(event.target) && event.target !== field) onClose()
    }
    position()
    const observer = new ResizeObserver(position)
    observer.observe(layer)
    observer.observe(panel)
    window.addEventListener('scroll', position, true)
    window.addEventListener('resize', position)
    window.visualViewport?.addEventListener('resize', position)
    window.visualViewport?.addEventListener('scroll', position)
    document.addEventListener('pointerdown', outside, true)
    document.addEventListener('focusin', outside, true)
    return () => {
      observer.disconnect()
      window.removeEventListener('scroll', position, true)
      window.removeEventListener('resize', position)
      window.visualViewport?.removeEventListener('resize', position)
      window.visualViewport?.removeEventListener('scroll', position)
      document.removeEventListener('pointerdown', outside, true)
      document.removeEventListener('focusin', outside, true)
    }
  }, [selection, backdrop, editor, onClose])

  return <div className="lab-marker-palette" ref={palette} role="group" aria-label="マーカー"
    onMouseDown={event => event.preventDefault()}>
    {(Object.keys(colors) as MarkerColor[]).map(color =>
      <button type="button" key={color} aria-label={colors[color] + 'のマーカー'} aria-pressed={selection.color === color}
        onClick={() => onChange(color)}>
        <span aria-hidden="true" data-color={color}>{selection.color === color && '✓'}</span>
      </button>)}
    <button type="button" aria-label="マーカーを消す" onClick={() => onChange(null)}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
        <path d="m3 14 11-11 7 7-11 11H8l-5-5zM8 9l7 7M9 21h12" />
      </svg>
      消す
    </button>
  </div>
}

// Keep the textarea's native selection, IME and undo history. Only its backdrop contains markup.
export function NotebookMarkedText({ unit: { text, marks }, selected }: { unit: NotebookUnit; selected?: MarkerSelection }) {
  if (!marks?.length) return text
  return <>{marks.map(({ start, end, color }, index) =>
    <Fragment key={start}>
      {text.slice(index ? marks[index - 1].end : 0, start)}
      <mark data-color={color} data-active={selected?.start === start && selected.end === end || undefined}>{text.slice(start, end)}</mark>
    </Fragment>)}
    {text.slice(marks[marks.length - 1].end)}</>
}
