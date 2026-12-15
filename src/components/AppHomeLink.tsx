import { HOME_LINK, type NavigationPage } from '../lib/navigation'

type AppHomeLinkProps = {
  className: string
  activePage: NavigationPage
  onClick?: () => void
}

export function AppHomeLink({ className, activePage, onClick }: AppHomeLinkProps) {
  return (
    <a
      className={className}
      href={HOME_LINK.href}
      aria-label="Arknights Lab ホーム"
      aria-current={activePage === 'home' ? 'page' : undefined}
      onClick={onClick}
    >
      <svg width="36" height="28" viewBox="0 0 36 28" fill="currentColor" aria-hidden="true">
        <text y="8" fontFamily="Arial, Helvetica, sans-serif" fontSize="10" fontWeight="700"
          letterSpacing="-.025em" textLength="36" lengthAdjust="spacingAndGlyphs">Arknights</text>
        <text y="25" fontFamily="Arial Black, Arial, sans-serif" fontSize="18" fontWeight="900"
          textLength="36" lengthAdjust="spacingAndGlyphs">Lab</text>
      </svg>
    </a>
  )
}
