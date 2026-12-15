import { useState, type DragEvent, type ReactNode } from 'react'
import type { NotebookImageTarget } from '../lib/labNotebook'

export type NotebookDrop = (files: File[], target: NotebookImageTarget) => void

export function LabNotebookDropZone({ target, occupied, onFiles, children }: {
  target: NotebookImageTarget
  occupied?: boolean
  onFiles?: NotebookDrop
  children: ReactNode
}) {
  const [action, setAction] = useState('')
  const append = target === 'append'

  function dragOver(event: DragEvent<HTMLDivElement>) {
    const transfer = event.dataTransfer
    if (!transfer.types.includes('Files')) return
    event.preventDefault()
    transfer.dropEffect = onFiles ? 'copy' : 'none'
    if (!onFiles) return
    // File contents are protected during dragover. Only the item list is available.
    const multiple = Array.from(transfer.items).filter(item => item.kind === 'file').length > 1
    setAction(append || (occupied && multiple) ? '末尾に追加' : occupied ? '画像を差し替え' : '画像を設定')
  }

  return <div className={append ? 'lab-notebook-actions' : 'lab-unit-image'}
    role={append ? undefined : 'group'} aria-label={append ? undefined : '画像領域'}
    data-drop-action={action || undefined}
    onDragEnter={dragOver} onDragOver={dragOver}
    onDragLeave={event => {
      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setAction('')
    }}
    onDrop={event => {
      setAction('')
      const files = Array.from(event.dataTransfer.files)
      if (!files.length) return
      event.preventDefault()
      onFiles?.(files, target)
    }}>
    {children}
  </div>
}
