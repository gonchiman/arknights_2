import type { ReactNode } from 'react'
import {
  getLabNotebookItem, LAB_PATHS, MECH_ACCORD_LAB_ITEMS, NORMAL_ELITE_LAB_ITEMS, PHYSICAL_ARTS_CHILD_LABS, PHYSICAL_ARTS_LAB_GROUPS,
  STANDARD_PAGE_TITLES, type NavigationGroup, type NavigationItem,
} from '../lib/navigation'
import type { LabId } from '../lib/routes'
import { NavigationDirectory } from './NavigationDirectory'
import { PageBreadcrumbs } from './PageBreadcrumbs'
import { PageLayout, PageOutputHeader } from './PageLayout'

function LabSection({ label, groups, icon }: {
  label: string
  groups: readonly NavigationGroup[]
  icon?: ReactNode
}) {
  const visibleGroups = groups.filter(group => group.items.length > 0)
  if (!visibleGroups.length) return null
  return <section className="lab-section" aria-label={label}>
    <PageOutputHeader band="section" segments={[label]}>
      <h2>{label}</h2>
    </PageOutputHeader>
    <NavigationDirectory groups={visibleGroups} groupHeading="h3" label={`${label}の一覧`} linkIcon={icon} />
  </section>
}

function LabPage({ page, theme, pages = [], pageGroups = [{ label: '', items: pages }], childLabs = [] }: {
  page: LabId
  theme: string
  pages?: readonly NavigationItem[]
  pageGroups?: readonly NavigationGroup[]
  childLabs?: readonly NavigationItem[]
}) {
  const parents = LAB_PATHS[page].slice(0, -1)
  return <PageLayout page={page} addressParents={parents.map(parent => parent.label)} className="lab-page">
    <PageOutputHeader band="breadcrumb">
      <PageBreadcrumbs parents={parents} current={STANDARD_PAGE_TITLES[page]} />
    </PageOutputHeader>
    <PageOutputHeader band="section" showAddressCopy={false}>
      <h2 className="lab-theme">{theme}</h2>
    </PageOutputHeader>
    <LabSection label="分析ページ" groups={pageGroups} />
    <LabSection label="子ラボ" groups={[{ label: '', items: childLabs }]} icon={
      <svg className="lab-icon" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"
        fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <path d="M9 3h6M10 3v7L4 19a1.3 1.3 0 0 0 1.1 2h13.8a1.3 1.3 0 0 0 1.1-2l-6-9V3M7 15h10" />
      </svg>
    } />
    <LabSection label="ツール" groups={[{ label: '', items: [getLabNotebookItem(page)] }]} icon={
      <svg className="lab-icon" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"
        fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <path d="M18 14v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7M2 7h4M2 12h4M2 17h4" />
        <path d="m11 11 8-8 3 3-8 8-4 1zM17 5l3 3" />
      </svg>
    } />
  </PageLayout>
}

export function PhysicalArtsLabPage() {
  return <LabPage page="physical-arts-lab"
    theme="物理属性と術属性はどちらのほうが強いのか？"
    pageGroups={PHYSICAL_ARTS_LAB_GROUPS} childLabs={PHYSICAL_ARTS_CHILD_LABS} />
}

export function NormalEliteLabPage() {
  return <LabPage page="normal-elite-lab"
    theme="通常敵とエリート敵では、HP・防御力・術耐性にどのような違いがあるのか？" pages={NORMAL_ELITE_LAB_ITEMS} />
}

export function MechAccordLabPage() {
  return <LabPage page="mech-accord-lab" pages={MECH_ACCORD_LAB_ITEMS}
    theme="浮遊ユニットの攻撃倍率は、オペレーターやスキルごとにどう分布するのか？" />
}
