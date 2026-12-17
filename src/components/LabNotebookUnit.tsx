import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from 'react'
import { clampImagePercent, type MarkerColor, type NotebookImage, type NotebookUnit } from '../lib/labNotebook'
import { loadNotebookImage } from '../lib/labNotebookImages'
import { LabNotebookDropZone, type NotebookDrop } from './LabNotebookDropZone'
import { LabNotebookMarkers, NotebookMarkedText, type MarkerSelection } from './LabNotebookMarkers'

export const NotebookImageReader = createContext((image: NotebookImage) => loadNotebookImage(image.id))

export function UnitImage({ image, expanded, toggle }: {
  image: NotebookImage
  expanded?: boolean
  toggle?: () => void
}) {
  const [src, setSrc] = useState<string>()
  const [failed, setFailed] = useState(false)
  const readImage = useContext(NotebookImageReader)
  useEffect(() => {
    let disposed = false
    let url: string | undefined
    readImage(image).then(blob => {
      if (disposed) return
      url = URL.createObjectURL(blob)
      setSrc(url)
    }).catch(() => { if (!disposed) setFailed(true) })
    return () => {
      disposed = true
      if (url) URL.revokeObjectURL(url)
    }
  }, [readImage, image])

  if (failed) return <p role="alert">「{image.name}」を読み込めませんでした。</p>
  if (!toggle) return <img src={src} alt={image.name} onError={() => setFailed(true)} />
  return <button className="lab-unit-picture" type="button" onClick={toggle} disabled={!src}
    aria-expanded={expanded} aria-label={image.name + (expanded ? 'を元の大きさに戻す' : 'を拡大')}>
    <img src={src} alt={image.name} width={image.width} height={image.height} draggable={false}
      onError={() => setFailed(true)} />
    <span aria-hidden="true">
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.7"
        strokeLinecap="round" strokeLinejoin="round">
        <path d={expanded ? 'M4 14h6v6m10-10h-6V4M14 10l7-7M10 14l-7 7' : 'M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7'} />
      </svg>
      {expanded && '戻る'}
    </span>
  </button>
}

type DividerProps = {
  percent: number
  onResize: (value: number, commit: boolean) => void
}

function Divider({ percent, onResize }: DividerProps) {
  const drag = useRef<{ id: number; x: number; width: number; start: number; last: number } | null>(null)
  function finish(commit: boolean) {
    const state = drag.current
    if (!state) return
    drag.current = null
    onResize(commit ? state.last : state.start, commit)
  }
  const label = `画像領域 ${percent}%　テキスト領域 ${100 - percent}%`
  return <button className="lab-unit-divider" type="button" role="separator"
    aria-label="全ユニットの画像領域とテキスト領域の幅を調整"
    aria-orientation="vertical" aria-valuemin={30} aria-valuemax={70} aria-valuenow={percent} aria-valuetext={label}
    onPointerDown={event => {
      if (!event.isPrimary || event.button !== 0 || drag.current) return
      event.preventDefault()
      const button = event.currentTarget
      button.focus({ preventScroll: true })
      button.setPointerCapture(event.pointerId)
      drag.current = { id: event.pointerId, x: event.clientX, width: button.parentElement!.clientWidth, start: percent, last: percent }
    }}
    onPointerMove={event => {
      const state = drag.current
      if (state?.id !== event.pointerId) return
      state.last = clampImagePercent(state.start + (event.clientX - state.x) * 100 / state.width)
      onResize(state.last, false)
    }}
    onPointerUp={event => { if (drag.current?.id === event.pointerId) finish(true) }}
    onPointerCancel={() => finish(false)}
    onLostPointerCapture={() => finish(false)}
    onDoubleClick={() => onResize(46, true)}
    onKeyDown={event => {
      if (event.key === 'Escape') { finish(false); return }
      const step = event.shiftKey ? 5 : 1
      const keys: Record<string, number> = {
        ArrowLeft: percent - step, ArrowRight: percent + step, Home: 30, End: 70, Enter: 46,
      }
      if (!Object.hasOwn(keys, event.key)) return
      event.preventDefault()
      onResize(clampImagePercent(keys[event.key]), true)
    }}>
    <span aria-hidden="true">{label}</span>
  </button>
}

const unitDragType = 'application/x-lab-notebook-unit'
export type UnitSwap = { from: number; dragging: boolean; over?: number }

type UnitProps = DividerProps & {
  unit: NotebookUnit
  index: number
  swap: UnitSwap | null
  onSwapChange: (swap: UnitSwap | null) => void
  onSwap?: () => void
  onFiles?: NotebookDrop
  onRemove?: () => void
  onMark: (start: number, end: number, color: MarkerColor | null) => void
  onEdit: (field: HTMLTextAreaElement, composing: boolean) => void
  onLeave: (field: HTMLTextAreaElement) => void
}

export function LabNotebookUnit({
  unit, index, percent, onResize, onEdit, onLeave, onFiles, onRemove, swap, onSwapChange, onSwap, onMark,
}: UnitProps) {
  const [expanded, setExpanded] = useState(false)
  const picker = useRef<HTMLInputElement>(null)
  const editor = useRef<HTMLTextAreaElement>(null)
  const backdrop = useRef<HTMLDivElement>(null)
  const [selection, setSelection] = useState<MarkerSelection>()
  const closePalette = useCallback(() => setSelection(undefined), [])
  const composing = useRef(false)
  const beforeZoom = useRef<number | null>(null)

  useLayoutEffect(() => {
    if (expanded) {
      editor.current!.parentElement!.scrollIntoView({ block: 'start', behavior: 'instant' })
    } else if (beforeZoom.current !== null) {
      window.scrollTo({ top: beforeZoom.current, behavior: 'instant' })
      beforeZoom.current = null
    }
  }, [expanded])

  useLayoutEffect(() => {
    if (CSS.supports('field-sizing', 'content')) return
    const field = editor.current!
    let width = field.clientWidth
    function fit() {
      field.style.height = 'auto'
      field.style.height = `${field.scrollHeight + 2}px`
    }
    const observer = new ResizeObserver(() => {
      if (field.clientWidth === width) return
      width = field.clientWidth
      fit()
    })
    fit()
    observer.observe(field)
    field.addEventListener('input', fit)
    return () => {
      field.removeEventListener('input', fit)
      observer.disconnect()
    }
  }, [])

  useEffect(() => {
    const field = editor.current!
    // Native select also covers selection handles and ranges set without a key or mouse event.
    function showPalette() {
      const { selectionStart: start, selectionEnd: end } = field
      if (composing.current || start === end || document.activeElement !== field) return
      const color = unit.marks?.find(mark => mark.start <= start && end <= mark.end)?.color
      setSelection({ start, end, color, text: field.value })
    }
    field.addEventListener('select', showPalette)
    return () => field.removeEventListener('select', showPalette)
  }, [unit.marks])

  function selectMark(event: MouseEvent<HTMLTextAreaElement>) {
    const field = event.currentTarget
    if (composing.current || !backdrop.current || field.selectionStart !== field.selectionEnd) return
    // Blank space can place the caret in the nearest word. Only a direct hit opens that mark.
    const hit = Array.from(backdrop.current.querySelectorAll('mark')).findIndex(mark =>
      Array.from(mark.getClientRects()).some(rect => event.clientX >= rect.left && event.clientX <= rect.right &&
        event.clientY >= rect.top && event.clientY <= rect.bottom))
    const range = unit.marks?.[hit]
    if (range) setSelection({ ...range, text: field.value })
  }

  const selected = swap?.from === index
  const swapLabel = selected ? `ユニット${index + 1}の選択を解除`
    : swap ? `ユニット${swap.from + 1}とユニット${index + 1}を入れ替える`
      : `ユニット${index + 1}の位置を入れ替える`

  return <div role="group" aria-label={`ユニット${index + 1}`} className="lab-unit"
    data-expanded={expanded} onKeyDown={event => {
      if (event.key !== 'Escape' || event.nativeEvent.isComposing) return
      if (selection) {
        editor.current?.focus({ preventScroll: true })
        closePalette()
      } else setExpanded(false)
    }}
    data-swap={!swap ? undefined : selected ? 'source' : swap.over === index ? 'target' : 'available'}
    onDragOver={event => {
      if (!swap?.dragging || !event.dataTransfer.types.includes(unitDragType)) return
      event.preventDefault()
      event.dataTransfer.dropEffect = selected ? 'none' : 'move'
      if (swap.over !== index) onSwapChange({ ...swap, over: index })
    }}
    onDragLeave={event => {
      if (swap?.over !== index || event.currentTarget.contains(event.relatedTarget as Node | null)) return
      onSwapChange({ ...swap, over: undefined })
    }}
    onDrop={event => {
      if (!swap?.dragging || !event.dataTransfer.types.includes(unitDragType)) return
      event.preventDefault()
      onSwap?.()
    }}>
    <LabNotebookDropZone target={index} occupied={!!unit.image} onFiles={onFiles}>
      {unit.image ? <UnitImage key={unit.image.file ?? unit.image.id} image={unit.image} expanded={expanded} toggle={() => {
        if (!expanded) beforeZoom.current = window.scrollY
        setExpanded(!expanded)
      }} /> : <>
        <input ref={picker} type="file" multiple hidden accept="image/png,image/jpeg,image/webp"
          onChange={event => {
            const files = Array.from(event.currentTarget.files ?? [])
            event.currentTarget.value = ''
            if (files.length) onFiles?.(files, index)
          }} />
        <button type="button" className="lab-unit-pick" aria-label={`ユニット${index + 1}の画像を選択`}
          disabled={!onFiles} onClick={() => picker.current?.click()}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"
            strokeLinejoin="round" aria-hidden="true">
            <rect x="3" y="4" width="18" height="16" rx="2" />
            <circle cx="9" cy="9" r="1.5" />
            <path d="m4 18 5-5 3 3 4-5 5 6" />
          </svg>
        </button>
      </>}
    </LabNotebookDropZone>
    <Divider percent={percent} onResize={onResize} />
    {(selection || !!unit.marks?.length) && <div className="lab-unit-marks" aria-hidden="true" ref={backdrop}>
      {unit.marks?.length ? <NotebookMarkedText unit={unit} selected={selection} /> : selection?.text}
    </div>}
    <textarea ref={editor} rows={1} defaultValue={unit.text} spellCheck={false}
      aria-label={`ユニット${index + 1}のテキスト領域`}
      onPointerDown={() => {
        if (swap) onSwapChange(null)
        closePalette()
      }}
      onClick={selectMark}
      onSelect={event => {
        onEdit(event.currentTarget, composing.current)
        if (event.currentTarget.selectionStart === event.currentTarget.selectionEnd) closePalette()
      }}
      onChange={event => {
        closePalette()
        if (swap) onSwapChange(null)
        onEdit(event.currentTarget, composing.current)
      }}
      onCompositionStart={event => { composing.current = true; closePalette(); onEdit(event.currentTarget, true) }}
      onCompositionEnd={event => { composing.current = false; onEdit(event.currentTarget, false) }}
      onBlur={event => onLeave(event.currentTarget)} />
    {selection && <LabNotebookMarkers selection={selection} editor={editor} backdrop={backdrop}
      onClose={closePalette} onChange={color => {
        const field = editor.current!
        if (field.value === selection.text) {
          field.focus({ preventScroll: true })
          field.setSelectionRange(selection.end, selection.end)
          onMark(selection.start, selection.end, color)
        }
        closePalette()
      }} />}
    <div className="lab-unit-actions">
      {onSwap && <button type="button" className="output-icon-button lab-unit-swap"
        aria-label={swapLabel} aria-pressed={selected} disabled={!onFiles} draggable={!!onFiles}
        onClick={() => swap ? onSwap() : onSwapChange({ from: index, dragging: false })}
        onDragStart={event => {
          event.dataTransfer.effectAllowed = 'move'
          event.dataTransfer.setData(unitDragType, String(index))
          onSwapChange({ from: index, dragging: true })
        }}
        onDragEnd={() => onSwapChange(null)}>
        <span className="output-icon-face" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor"
            strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M7 20V4m-4 4 4-4 4 4m6-4v16m-4-4 4 4 4-4" />
          </svg>
        </span>
      </button>}
      <button type="button" className="output-icon-button lab-unit-remove"
        aria-label={`ユニット${index + 1}を削除`} disabled={!onRemove} onClick={onRemove}>
        <span className="output-icon-face" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor"
            strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7" />
          </svg>
        </span>
      </button>
    </div>
  </div>
}
