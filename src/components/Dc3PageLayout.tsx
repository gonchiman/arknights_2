import type { ReactNode } from 'react'
import { DC3_PAGE_PARENTS, HOME_LINK, STANDARD_PAGE_TITLES, type DC3_NAV_ITEMS } from '../lib/navigation'
import { PageBreadcrumbs } from './PageBreadcrumbs'
import { PageLayout, PageOutputHeader } from './PageLayout'

export function Dc3PageLayout({ page, className, settings, children }: {
  page: 'dc3-home' | typeof DC3_NAV_ITEMS[number]['id']
  className?: string
  settings?: ReactNode
  children: ReactNode
}) {
  const parents = page === 'dc3-home' ? [HOME_LINK] : DC3_PAGE_PARENTS
  return <PageLayout page={page} className={className} addressParents={parents.map(parent => parent.label)}
    settings={<>
      <PageOutputHeader band="breadcrumb">
        <PageBreadcrumbs parents={parents} current={STANDARD_PAGE_TITLES[page]} />
      </PageOutputHeader>
      {settings}
    </>}>
    {children}
  </PageLayout>
}
