import { useEffect, useRef } from 'react'
import { PRIMARY_NAV_GROUPS, type NavigationPage } from '../lib/navigation'
import { AppHomeLink } from './AppHomeLink'
import { PageLinks } from './NavigationDirectory'

type AppSidebarProps = {
  activePage: NavigationPage
  open: boolean
  onClose: () => void
}

export function AppSidebar({ activePage, open, onClose }: AppSidebarProps) {
  const closeButtonRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const frame = window.requestAnimationFrame(() => closeButtonRef.current?.focus())
    return () => window.cancelAnimationFrame(frame)
  }, [open])

  return (
    <>
      <aside className={`app-sidebar ${open ? 'open' : ''}`} id="app-sidebar" aria-label="メインナビゲーション" inert={!open}>
        <div className="sidebar-header">
          <AppHomeLink className="site-brand" activePage={activePage} onClick={onClose} />
          <button ref={closeButtonRef} className="sidebar-close" type="button" onClick={onClose} aria-label="メニューを閉じる">
            <span aria-hidden="true">×</span>
          </button>
        </div>

        <nav className="sidebar-nav" aria-label="メインページ">
          {PRIMARY_NAV_GROUPS.map((group) => (
            <div className="sidebar-nav-group page-directory-group" key={group.label}>
              {group.label && <p className="sidebar-section-label">{group.label}</p>}
              <PageLinks items={group.items} renderLink={item => (
                <a
                  className={`sidebar-nav-link${item.id === activePage ? ' active' : ''}`}
                  href={item.href}
                  aria-current={item.id === activePage ? 'page' : undefined}
                  onClick={onClose}
                >{item.label}</a>
              )} />
            </div>
          ))}
        </nav>

        <div className="sidebar-meta" aria-label="データセット情報">
          <span className="sidebar-meta-label">DATASET</span>
          <strong>Arknights JP</strong>
          <span>Game data analysis workspace</span>
        </div>
      </aside>
      <button
        className={`sidebar-backdrop ${open ? 'visible' : ''}`}
        type="button"
        tabIndex={open ? 0 : -1}
        onClick={onClose}
        aria-hidden={!open}
        aria-label="メニューを閉じる"
      />
    </>
  )
}
