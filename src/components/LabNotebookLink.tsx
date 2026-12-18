import { getLabForPage, getLabNotebookItem, labNotebookTarget, type NavigationPage, STANDARD_PAGE_TITLES } from '../lib/navigation'

export function LabNotebookIcon({ className }: { className?: string }) {
  return <svg className={className} width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"
    fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
    <path d="M18 14v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7M2 7h4M2 12h4M2 17h4" />
    <path d="m11 11 8-8 3 3-8 8-4 1zM17 5l3 3" />
  </svg>
}

export function LabNotebookLink({ page }: { page: NavigationPage }) {
  const lab = getLabForPage(page)
  if (!lab) return null
  const { href, label } = getLabNotebookItem(lab)
  return <a className="page-tool-link lab-notebook-link" href={href} target={labNotebookTarget(lab)}
    aria-label={`${STANDARD_PAGE_TITLES[lab]}の${label}を別タブで開く`}>
    <LabNotebookIcon />
  </a>
}
