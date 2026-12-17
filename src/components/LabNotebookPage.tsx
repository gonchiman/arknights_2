import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import {
  addNotebookImages, addNotebookUnit, editNotebookText, markNotebookText, openLabNotebook,
  removeNotebookUnit, restoreNotebookUnit, swapNotebookUnits,
  type DeletedNotebookUnit, type LabNote, type NotebookImage, type NotebookImageTarget, type MarkerColor,
} from '../lib/labNotebook'
import { discardNotebookImages, storeNotebookImages } from '../lib/labNotebookImages'
import { LabNotebookDropZone } from './LabNotebookDropZone'
import { LabNotebookTrash } from './LabNotebookTrash'
import { LabNotebookUnit, type UnitSwap } from './LabNotebookUnit'
import { LAB_PATHS, labNotebookTarget, STANDARD_PAGE_TITLES } from '../lib/navigation'
import type { LabId } from '../lib/routes'
import { PageBreadcrumbs } from './PageBreadcrumbs'
import { PageLayout, PageOutputHeader } from './PageLayout'
import './LabNotebookPage.css'

function restoreCursor(field: HTMLTextAreaElement, cursor: number) {
  field.focus({ preventScroll: true })
  field.setSelectionRange(cursor, cursor)
  const bounds = field.getBoundingClientRect()
  if (bounds.bottom <= window.innerHeight) return

  // A textarea exposes no caret rectangle. Measure just the preceding text
  // at the editor's current width so wrapped lines count on narrower screens.
  const prefix = field.cloneNode(false) as HTMLTextAreaElement
  prefix.style.cssText = 'position:absolute; visibility:hidden; height:0; min-height:0'
  prefix.style.width = `${bounds.width}px`
  prefix.value = field.value.slice(0, cursor)
  field.after(prefix)
  const bottom = bounds.top + prefix.scrollHeight
  prefix.remove()
  if (bottom > window.innerHeight) {
    window.scrollBy({ top: bottom - window.innerHeight * 0.65, behavior: 'instant' })
  }
}

export function LabNotebookPage({ lab }: { lab: LabId }) {
  const parents = LAB_PATHS[lab]
  const [notebook] = useState(() => openLabNotebook(lab))
  const draft = useRef(notebook.initial)
  // Keep uncontrolled editors and their undo histories with their units when the order changes.
  const [rows, setRows] = useState(() => notebook.initial.units.map((unit, key) => ({ unit, key })))
  const nextKey = useRef(rows.length)
  const [swap, setSwap] = useState<UnitSwap | null>(null)
  const [swapResult, setSwapResult] = useState('')
  const [trash, setTrash] = useState(notebook.initial.trash ?? [])
  const [trashOpen, setTrashOpen] = useState(false)
  const [lastDeleted, setLastDeleted] = useState<DeletedNotebookUnit>()
  const [percent, setPercent] = useState(notebook.initial.imagePercent)
  const [saveError, setSaveError] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const fields = useRef<HTMLDivElement>(null)
  const timer = useRef<number>(undefined)
  const dirty = useRef(notebook.pending)
  const pendingFocus = useRef<'editor' | number | null>(null)
  const retiredImages = useRef<NotebookImage[]>([])

  // A tab is a reusable destination only while it displays this lab's notebook.
  useLayoutEffect(() => {
    const target = labNotebookTarget(lab)
    if (window.name && window.name !== target) return
    window.name = target
    return () => {
      if (window.name === target) window.name = ''
    }
  }, [lab])

  const save = useCallback(() => {
    window.clearTimeout(timer.current)
    if (!dirty.current) return
    dirty.current = !notebook.save(draft.current)
    // The persisted note still needs the old files if localStorage refused the change.
    if (!dirty.current && retiredImages.current.length) {
      const referenced = new Set(draft.current.units.map(unit => unit.image?.id))
      draft.current.trash?.forEach(entry => referenced.add(entry.unit.image?.id))
      const unused = retiredImages.current.filter(image => !referenced.has(image.id))
      retiredImages.current = []
      if (unused.length) void discardNotebookImages(unused).catch(console.warn)
    }
    setSaveError(notebook.conflict
      ? '別のタブで更新されたため未保存です。再読み込みの前に編集中の本文をコピーしてください。'
      : dirty.current ? '未保存' : '')
  }, [notebook])

  useLayoutEffect(() => {
    if (notebook.pending) save()
    const field = fields.current!.querySelectorAll('textarea')[notebook.initial.active]
    restoreCursor(field, notebook.initial.cursor)
    function onVisibilityChange() {
      if (document.hidden) save()
    }
    function preventFileNavigation(event: DragEvent) {
      if (event.defaultPrevented || !event.dataTransfer?.types.includes('Files')) return
      event.preventDefault()
      event.dataTransfer.dropEffect = 'none'
    }
    window.addEventListener('dragover', preventFileNavigation)
    window.addEventListener('drop', preventFileNavigation)
    document.addEventListener('visibilitychange', onVisibilityChange)
    window.addEventListener('pagehide', save)
    return () => {
      save()
      window.removeEventListener('dragover', preventFileNavigation)
      window.removeEventListener('drop', preventFileNavigation)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      window.removeEventListener('pagehide', save)
    }
  }, [notebook, save])

  useLayoutEffect(() => {
    const focus = pendingFocus.current
    if (focus === null) return
    if (focus === 'editor') {
      const field = fields.current!.querySelectorAll('textarea')[draft.current.active]
      field.focus()
      field.setSelectionRange(draft.current.cursor, draft.current.cursor)
    } else {
      fields.current!.querySelectorAll<HTMLButtonElement>('.lab-unit-swap')[focus]?.focus({ preventScroll: true })
    }
    pendingFocus.current = null
  }, [rows])

  useEffect(() => {
    if (!lastDeleted) return
    const timeout = window.setTimeout(() => setLastDeleted(undefined), 10000)
    return () => window.clearTimeout(timeout)
  }, [lastDeleted])

  function updateField(index: number, field: HTMLTextAreaElement) {
    const current = draft.current
    const cursor = field.selectionStart
    let next = current.units
    if (next[index].text !== field.value) {
      const previous = next[index]
      const unit = editNotebookText(previous, field.value, cursor)
      next = next.slice()
      next[index] = unit
      if (previous.marks?.length) {
        setRows(items => items.map((row, i) => i === index ? { ...row, unit } : row))
      }
    } else if (current.active === index && current.cursor === cursor) {
      return
    }
    draft.current = { ...current, units: next, active: index, cursor }
    dirty.current = true
  }

  function markText(index: number, start: number, end: number, color: MarkerColor | null) {
    const current = draft.current
    const previous = current.units[index]
    const unit = markNotebookText(previous, start, end, color)
    if (unit === previous) return
    const units = current.units.slice()
    units[index] = unit
    commitUnits({ ...current, units, active: index, cursor: end })
  }

  function resize(value: number, commit: boolean) {
    setPercent(value)
    if (commit && draft.current.imagePercent !== value) {
      draft.current = { ...draft.current, imagePercent: value }
      dirty.current = true
      save()
    }
  }

  function commitUnits(next: LabNote, change?: { remove: number } | { insert: number } | { from: number; to: number }) {
    const keys = rows.map(row => row.key)
    if (change && 'remove' in change) keys.splice(change.remove, 1)
    if (change && 'insert' in change) keys.splice(change.insert, 0, nextKey.current++)
    if (change && 'from' in change) {
      keys[change.to] = rows[change.from].key
      keys[change.from] = rows[change.to].key
      pendingFocus.current = change.to
    } else if (change || next.units.length > draft.current.units.length) {
      pendingFocus.current = 'editor'
    }
    setSwap(null)
    draft.current = next
    dirty.current = true
    save()
    setTrash(next.trash ?? [])
    setRows(next.units.map((unit, index) => ({ unit, key: keys[index] ?? nextKey.current++ })))
  }

  function swapUnits(to: number) {
    if (!swap || loading) return
    const next = swapNotebookUnits(draft.current, swap.from, to)
    if (next === draft.current) {
      setSwap(null)
      return
    }
    setSwapResult(`ユニット${swap.from + 1}とユニット${to + 1}を入れ替えました`)
    commitUnits(next, { from: swap.from, to })
  }

  function removeUnit(index: number) {
    const unit = draft.current.units[index]
    if (loading || !unit) return
    if ((unit.text || unit.image) && !window.confirm(`ユニット${index + 1}をゴミ箱に移動しますか？`)) return
    const next = removeNotebookUnit(draft.current, index)
    if (next === draft.current) return
    setLastDeleted(next.trash?.[0])
    setError('')
    commitUnits(next, { remove: index })
  }

  function restoreUnit(entry: DeletedNotebookUnit) {
    if (loading) return
    const next = restoreNotebookUnit(draft.current, entry)
    if (next === draft.current) return
    setTrashOpen(false)
    setLastDeleted(undefined)
    setError('')
    commitUnits(next, { insert: next.active })
  }

  function emptyTrash() {
    if (!trash.length || !window.confirm(`このラボのゴミ箱にある${trash.length}件のユニットを完全に削除しますか？\nこの操作は取り消せません。`)) return
    for (const { unit } of trash) {
      if (unit.image) retiredImages.current.push(unit.image)
    }
    setTrashOpen(false)
    const next = { ...draft.current }
    delete next.trash
    commitUnits(next)
  }

  async function addImages(files: File[], target: NotebookImageTarget) {
    if (!files.length || loading) return
    setSwap(null)
    setLoading(true)
    setError('')
    try {
      const images = await storeNotebookImages(files)
      if (!fields.current) {
        await discardNotebookImages(images)
        return
      }
      const previous = draft.current
      const next = addNotebookImages(previous, images, target)
      if (typeof target === 'number') {
        const old = previous.units[target].image
        if (old && old !== next.units[target].image) retiredImages.current.push(old)
      }
      commitUnits(next)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '画像を追加できませんでした。')
    } finally {
      setLoading(false)
    }
  }

  return <PageLayout page="lab-notebook" className="lab-notebook-page" addressParents={parents.map(parent => parent.label)}>
    <PageOutputHeader band="breadcrumb">
      <PageBreadcrumbs parents={parents} current={STANDARD_PAGE_TITLES['lab-notebook']} />
    </PageOutputHeader>
    <div className="lab-notebook" onKeyDownCapture={event => {
      if (swap && event.key === 'Escape' && !event.nativeEvent.isComposing) {
        event.stopPropagation()
        setSwap(null)
      }
    }}>
      <div ref={fields} className="lab-notebook-units" style={{ '--image-width': `${percent}%` } as CSSProperties}>
        {rows.map(({ unit, key }, index) => <LabNotebookUnit key={key} unit={unit} index={index}
          onMark={(start, end, color) => markText(index, start, end, color)}
          swap={swap} onSwapChange={value => {
            if (value) setSwapResult('')
            setSwap(value)
          }}
          onSwap={rows.length > 1 ? () => swapUnits(index) : undefined}
          onRemove={loading ? undefined : () => removeUnit(index)}
          percent={percent} onResize={resize} onFiles={loading ? undefined : addImages}
          onEdit={(field, composing) => {
            updateField(index, field)
            window.clearTimeout(timer.current)
            if (!composing) timer.current = window.setTimeout(save, 500)
          }}
          onLeave={field => {
            // Dropping files can move focus directly from the old editor to the new one.
            if (pendingFocus.current !== null) return
            updateField(index, field)
            save()
          }} />)}
      </div>
      <LabNotebookDropZone target="append" onFiles={loading ? undefined : addImages}>
        <button type="button" disabled={loading} onClick={() => {
          setError('')
          commitUnits(addNotebookUnit(draft.current))
        }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
            <path d="M4 12h16M12 4v16" />
          </svg>
          ユニットを追加
        </button>
        <button type="button" aria-haspopup="dialog" disabled={loading}
          onClick={() => { setSwap(null); setLastDeleted(undefined); setTrashOpen(true) }}>
          ゴミ箱（{trash.length}）
        </button>
        {loading && <span role="status">画像を読み込み中…</span>}
        {error && <span role="alert">{error}</span>}
        {saveError && <span role="alert">{saveError}{!notebook.conflict && <button type="button" onClick={save}>再試行</button>}</span>}
      </LabNotebookDropZone>
      <span className="visually-hidden" role="status">{swapResult}</span>
      {swap && !swap.dragging && <div className="lab-notebook-notice">
        <span role="status">ユニット{swap.from + 1}の入れ替え先を選択中</span>
        <button type="button" className="button secondary" onClick={() => setSwap(null)}>キャンセル</button>
      </div>}
      {lastDeleted && !swap && <div className="lab-notebook-notice">
        <span role="status">ユニットをゴミ箱に移動しました</span>
        <button type="button" className="button secondary" disabled={loading}
          onClick={() => restoreUnit(lastDeleted)}>元に戻す</button>
      </div>}
      {trashOpen && <LabNotebookTrash entries={trash} onRestore={restoreUnit}
        onEmpty={emptyTrash} onClose={() => setTrashOpen(false)} />}
    </div>
  </PageLayout>
}
