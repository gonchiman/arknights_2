import { useCallback, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { addNotebookImages, openLabNotebook, type NotebookImage, type NotebookImageTarget } from '../lib/labNotebook'
import { discardNotebookImages, storeNotebookImages } from '../lib/labNotebookImages'
import { LabNotebookDropZone } from './LabNotebookDropZone'
import { LabNotebookUnit } from './LabNotebookUnit'
import { LAB_PATHS, STANDARD_PAGE_TITLES } from '../lib/navigation'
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
  const [units, setUnits] = useState(notebook.initial.units)
  const [percent, setPercent] = useState(notebook.initial.imagePercent)
  const [saveError, setSaveError] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const fields = useRef<HTMLDivElement>(null)
  const picker = useRef<HTMLInputElement>(null)
  const timer = useRef<number>(undefined)
  const dirty = useRef(notebook.pending)
  const focusAdded = useRef(false)
  const replaced = useRef<NotebookImage[]>([])

  const save = useCallback(() => {
    window.clearTimeout(timer.current)
    if (!dirty.current) return
    dirty.current = !notebook.save(draft.current)
    // The persisted note still needs the old files if localStorage refused the change.
    if (!dirty.current && replaced.current.length) {
      const unused = replaced.current.filter(image => !draft.current.units.some(unit => unit.image?.id === image.id))
      replaced.current = []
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
    if (!focusAdded.current) return
    const field = fields.current!.querySelectorAll('textarea')[draft.current.active]
    field.focus()
    field.setSelectionRange(draft.current.cursor, draft.current.cursor)
    focusAdded.current = false
  }, [units])

  function updateField(index: number, field: HTMLTextAreaElement) {
    const current = draft.current
    const cursor = field.selectionStart
    let next = current.units
    if (next[index].text !== field.value) {
      next = next.slice()
      next[index] = { ...next[index], text: field.value }
    } else if (current.active === index && current.cursor === cursor) {
      return
    }
    draft.current = { ...current, units: next, active: index, cursor }
    dirty.current = true
  }

  function resize(value: number, commit: boolean) {
    setPercent(value)
    if (commit && draft.current.imagePercent !== value) {
      draft.current = { ...draft.current, imagePercent: value }
      dirty.current = true
      save()
    }
  }

  async function addImages(files: File[], target?: NotebookImageTarget) {
    if (!files.length || loading) return
    setLoading(true)
    setError('')
    try {
      const images = await storeNotebookImages(files)
      if (!fields.current) {
        await discardNotebookImages(images)
        return
      }
      const previous = draft.current
      draft.current = addNotebookImages(previous, images, target)
      if (typeof target === 'number') {
        const old = previous.units[target].image
        if (old && old !== draft.current.units[target].image) replaced.current.push(old)
      }
      dirty.current = true
      save()
      focusAdded.current = target === undefined || draft.current.units.length > previous.units.length
      setUnits(draft.current.units)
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
    <div className="lab-notebook">
      <div ref={fields} className="lab-notebook-units" style={{ '--image-width': `${percent}%` } as CSSProperties}>
        {units.map((unit, index) => <LabNotebookUnit key={index} unit={unit} index={index}
          percent={percent} onResize={resize} onFiles={loading ? undefined : addImages}
          onEdit={(field, composing) => {
            updateField(index, field)
            window.clearTimeout(timer.current)
            if (!composing) timer.current = window.setTimeout(save, 500)
          }}
          onLeave={field => {
            // Dropping files can move focus directly from the old editor to the new one.
            if (focusAdded.current) return
            updateField(index, field)
            save()
          }} />)}
      </div>
      <LabNotebookDropZone target="append" onFiles={loading ? undefined : addImages}>
        <input ref={picker} type="file" multiple hidden accept="image/png,image/jpeg,image/webp"
          onChange={event => {
            const files = Array.from(event.currentTarget.files ?? [])
            event.currentTarget.value = ''
            void addImages(files)
          }} />
        <button type="button" disabled={loading} onClick={() => picker.current?.click()}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
            <path d="M4 12h16M12 4v16" />
          </svg>
          {loading ? '画像を追加中…' : '画像を追加'}
        </button>
        {error && <span role="alert">{error}</span>}
        {saveError && <span role="alert">{saveError}{!notebook.conflict && <button type="button" onClick={save}>再試行</button>}</span>}
      </LabNotebookDropZone>
    </div>
  </PageLayout>
}
