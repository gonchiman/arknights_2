import { useRef, type ReactNode } from 'react'
import { DC3_COVERAGE_ITEM, DC3_PAGE_PARENTS } from '../lib/navigation'
import { Dc3OutputButton } from './Dc3OutputButton'
import { PageOutputHeader } from './PageLayout'

export const COVERAGE_TABS = [['list', '対応一覧'], ['compare', '版の比較'], ['modules', 'MOD対応']] as const
export type CoverageTab = typeof COVERAGE_TABS[number][0]

const pageAddress = [...DC3_PAGE_PARENTS, DC3_COVERAGE_ITEM].map(item => item.label)

export function coverageLocation(segments: readonly string[]) {
  return [...pageAddress, ...segments]
}

interface CoverageHeadingProps {
  parents: readonly string[]
  title: string
  meta?: ReactNode
  actions?: ReactNode
}

export function CoverageHeading({ parents, title, meta, actions }: CoverageHeadingProps) {
  return <PageOutputHeader band="section" segments={[...parents, title]} actions={actions}>
    <h2>{title}</h2>{meta}
  </PageOutputHeader>
}

export function CoverageTableSection({ parents, title, meta, conditions, children, canExport = true }: {
  parents: readonly string[]
  title: string
  meta?: ReactNode
  conditions: string[]
  canExport?: boolean
  children: ReactNode
}) {
  const target = useRef<HTMLDivElement>(null)
  return <section className="damage-three-coverage-result" aria-label={title}>
    <CoverageHeading parents={parents} title={title} meta={meta}
      actions={canExport && <Dc3OutputButton title={title} conditions={conditions} target={target} />} />
    <div ref={target}>{children}</div>
  </section>
}
