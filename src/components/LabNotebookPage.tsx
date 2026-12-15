import { useLayoutEffect, useRef, useState } from 'react'
import { countNoteCharacters, openLabNotebook } from '../lib/labNotebook'
import { LAB_PATHS, STANDARD_PAGE_TITLES } from '../lib/navigation'
import type { LabId } from '../lib/routes'
import { PageBreadcrumbs } from './PageBreadcrumbs'
import { PageLayout, PageOutputHeader } from './PageLayout'
import './LabNotebookPage.css'

function restoreCursor(field: HTMLTextAreaElement, cursor: number) {
  field.focus({ preventScroll: true })
  field.setSelectionRange(cursor, cursor)
  const bounds = field.getBoundingClientRect()
  if (!cursor || bounds.bottom <= window.innerHeight) return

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
  const [count, setCount] = useState(() => countNoteCharacters(notebook.initial.text))
  const [status, setStatus] = useState(notebook.pending ? '未保存' : notebook.initial.text ? '保存済み' : '')
  const editor = useRef<HTMLTextAreaElement>(null)

  useLayoutEffect(() => {
    const field = editor.current!
    let timer: number | undefined
    let composing = false
    let last = notebook.initial
    let pending = notebook.pending

    function save() {
      window.clearTimeout(timer)
      const text = field.value
      const cursor = field.selectionStart
      if (!pending && last.text === text && last.cursor === cursor) return
      pending = !notebook.save(text, cursor)
      last = { text, cursor }
      setStatus(pending ? '未保存' : '保存済み')
    }

    function fit() {
      field.style.height = 'auto'
      field.style.height = `${field.scrollHeight + 2}px`
    }
    let width = field.clientWidth
    const resize = CSS.supports('field-sizing', 'content') ? null : new ResizeObserver(() => {
      if (field.clientWidth !== width) {
        width = field.clientWidth
        fit()
      }
    })
    if (resize) {
      fit()
      resize.observe(field)
    }

    function changed() {
      window.clearTimeout(timer)
      pending = true
      if (resize) fit()
      setCount(countNoteCharacters(field.value))
      setStatus('保存中…')
      if (!composing) timer = window.setTimeout(save, 500)
    }
    function startComposition() {
      window.clearTimeout(timer)
      composing = true
    }
    function endComposition() {
      composing = false
      changed()
    }
    function onVisibilityChange() {
      if (document.hidden) save()
    }

    restoreCursor(field, last.cursor)
    field.addEventListener('input', changed)
    field.addEventListener('compositionstart', startComposition)
    field.addEventListener('compositionend', endComposition)
    field.addEventListener('blur', save)
    document.addEventListener('visibilitychange', onVisibilityChange)
    window.addEventListener('pagehide', save)
    return () => {
      save()
      resize?.disconnect()
      field.removeEventListener('input', changed)
      field.removeEventListener('compositionstart', startComposition)
      field.removeEventListener('compositionend', endComposition)
      field.removeEventListener('blur', save)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      window.removeEventListener('pagehide', save)
    }
  }, [notebook])

  return <PageLayout page="lab-notebook" addressParents={parents.map(parent => parent.label)}>
    <PageOutputHeader band="breadcrumb">
      <PageBreadcrumbs parents={parents} current={STANDARD_PAGE_TITLES['lab-notebook']} />
    </PageOutputHeader>
    <div className="lab-notebook">
      <textarea ref={editor} defaultValue={notebook.initial.text} aria-label="ラボノート本文"
        rows={10} placeholder="ここから書き始める" spellCheck={false} />
      <div className="lab-notebook-meta">
        <span>{count.toLocaleString('ja-JP')} 文字</span>
        <span role="status" className={status === '未保存' ? 'lab-notebook-unsaved' : undefined}>{status}</span>
      </div>
    </div>
  </PageLayout>
}
