import { STANDARD_PAGE_TITLES } from '../lib/navigation'
import type { PageDefaults } from '../lib/pageDefaults'
import { createPageDefaultsHash } from '../lib/routes'
import { NewTabArrow } from './NewTabArrow'

export function PageDefaultsLink({ page }: { page: keyof PageDefaults }) {
  if (!import.meta.env?.DEV) return null
  return <a className="page-tool-link" href={createPageDefaultsHash(page)} target="_blank" rel="noopener"
    aria-label={`${STANDARD_PAGE_TITLES['page-defaults']}を別タブで開く`}>
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"
      fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21.4 6.6a6.5 6.5 0 0 1-8.7 8.1l-6.6 6.6a2.4 2.4 0 0 1-3.4-3.4l6.6-6.6a6.5 6.5 0 0 1 8.1-8.7L13 7l.8 3.2 3.2.8Z" />
    </svg>
    <NewTabArrow />
  </a>
}
