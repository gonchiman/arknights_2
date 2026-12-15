import type { ReactNode } from 'react'
import {
  HOME_LINK, PHYSICAL_ARTS_CHILD_LABS, PHYSICAL_ARTS_LAB_ITEM, PHYSICAL_ARTS_LAB_ITEMS,
  STANDARD_PAGE_TITLES, type NavigationItem,
} from '../lib/navigation'
import { NavigationDirectory } from './NavigationDirectory'
import { PageBreadcrumbs, type PageBreadcrumbsProps } from './PageBreadcrumbs'
import { PageLayout, PageOutputHeader } from './PageLayout'

function LabSection({ label, items, icon }: {
  label: string
  items: readonly NavigationItem[]
  icon?: ReactNode
}) {
  if (!items.length) return null
  return <section className="lab-section" aria-label={label}>
    <PageOutputHeader band="section" segments={[label]}>
      <h2>{label}</h2>
    </PageOutputHeader>
    <NavigationDirectory groups={[{ label: '', items }]} label={`${label}の一覧`} linkIcon={icon} />
  </section>
}

function LabPage({ page, parents, theme, pages = [], childLabs = [] }: {
  page: 'physical-arts-lab' | 'normal-elite-lab' | 'mech-accord-lab'
  parents: PageBreadcrumbsProps['parents']
  theme: string
  pages?: readonly NavigationItem[]
  childLabs?: readonly NavigationItem[]
}) {
  return <PageLayout page={page} addressParents={parents.map(parent => parent.label)} className="lab-page">
    <PageOutputHeader band="breadcrumb">
      <PageBreadcrumbs parents={parents} current={STANDARD_PAGE_TITLES[page]} />
    </PageOutputHeader>
    <PageOutputHeader band="section" showAddressCopy={false}>
      <h2 className="lab-theme">{theme}</h2>
    </PageOutputHeader>
    <LabSection label="分析ページ" items={pages} />
    <LabSection label="子ラボ" items={childLabs} icon={
      <svg className="lab-icon" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"
        fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <path d="M9 3h6M10 3v7L4 19a1.3 1.3 0 0 0 1.1 2h13.8a1.3 1.3 0 0 0 1.1-2l-6-9V3M7 15h10" />
      </svg>
    } />
  </PageLayout>
}

export function PhysicalArtsLabPage() {
  return <LabPage page="physical-arts-lab" parents={[HOME_LINK]}
    theme="物理属性と術属性はどちらのほうが強いのか？"
    pages={PHYSICAL_ARTS_LAB_ITEMS} childLabs={PHYSICAL_ARTS_CHILD_LABS} />
}

export function NormalEliteLabPage() {
  return <LabPage page="normal-elite-lab" parents={[HOME_LINK, PHYSICAL_ARTS_LAB_ITEM]}
    theme="通常敵とエリートにはどのような違いがあるのか？" />
}

export function MechAccordLabPage() {
  return <LabPage page="mech-accord-lab" parents={[HOME_LINK, PHYSICAL_ARTS_LAB_ITEM]}
    theme="浮遊ユニットの攻撃倍率は、オペレーターやスキルごとにどう分布するのか？" />
}
