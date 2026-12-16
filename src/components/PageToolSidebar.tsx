import { createContext, useContext, useState, type ReactNode, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { GoldenglowDetailModal } from './GoldenglowDetailModal'
import './PageToolSidebar.css'

export const PageToolsTarget = createContext<HTMLElement | null>(null)

// Only the active page or tab supplies a tool. Its settings stay with the page.
export function PageToolSidebar({ title, parentLocation, icon, badge, actions, initialFocusRef, children, returnLabel }: {
  title: string
  parentLocation: readonly string[]
  icon?: ReactNode
  badge?: ReactNode
  actions?: ReactNode
  initialFocusRef?: RefObject<HTMLElement | null>
  children: ReactNode
  returnLabel?: string
}) {
  const target = useContext(PageToolsTarget)
  const [open, setOpen] = useState(false)
  const close = () => setOpen(false)
  if (!target) return null

  return <>
    {createPortal(
      <button type="button" className="button secondary page-tool-toggle"
        aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}>
        {icon}{title}{badge && <span className="page-tool-badge">{badge}</span>}
      </button>, target,
    )}
    {open && <GoldenglowDetailModal className="page-tool-sidebar" title={title} closeLabel={title + 'を閉じる'}
      onClose={close} parentLocation={parentLocation} actions={actions} initialFocusRef={initialFocusRef}>
      <div className="page-tool-content" onKeyDown={event => {
        // Keep Escape from clearing a search field before the dialog can close.
        if (event.key === 'Escape' && !event.defaultPrevented && !event.nativeEvent.isComposing
          && event.target instanceof HTMLInputElement && event.target.type === 'search') {
          event.preventDefault()
          close()
        }
      }}>
        {children}
      </div>
      {returnLabel && <div className="page-tool-footer">
        <button type="button" className="button" onClick={close} aria-live="polite">{returnLabel}</button>
      </div>}
    </GoldenglowDetailModal>}
  </>
}
