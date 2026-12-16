import { useMemo } from 'react'
import type { DamageCalculatorThreeCoverageRow } from '../lib/damageCalculatorThreeCoverage'
import {
  COVERAGE_SUMMARY_CATEGORIES,
  summarizeDamageCalculatorThreeCoverage,
} from '../lib/damageCalculatorThreeCoverageSummary'
import { CoverageStackedBars } from './CoverageStackedBars'
import { COVERAGE_TABS, CoverageHeading } from './DamageCalculatorThreeCoverageSection'
import { Dc3OutputButton } from './Dc3OutputButton'
import { viewLabel } from './PageViewSwitch'
import './DamageCalculatorThreeCoverageSummary.css'

export const COVERAGE_COLORS = {
  SUPPORTED: 'var(--coverage-bar-blue)',
  CONDITIONAL: 'var(--coverage-bar-gold)',
  PENDING: 'var(--coverage-bar-rose)',
  UNSUPPORTED: 'var(--coverage-bar-gray)',
  NOT_APPLICABLE: 'var(--coverage-bar-light-gray)',
} as const
export const COVERAGE_CATEGORIES = COVERAGE_SUMMARY_CATEGORIES.map(({ status, label }) => ({ key: status, label, color: COVERAGE_COLORS[status] }))

export function DamageCalculatorThreeCoverageSummary({ rows, title = '絞り込み結果の対応状況', conditions = [] }: {
  rows: readonly Pick<DamageCalculatorThreeCoverageRow, 'status' | 'sections'>[]
  title?: string
  conditions?: string[]
}) {
  const summary = useMemo(() => summarizeDamageCalculatorThreeCoverage(rows), [rows])
  const total = `${summary.count.toLocaleString('ja-JP')}スキル`
  const chart = summary.sections.map(section => ({
    key: section.key, label: section.label, total: summary.count, unit: 'スキル', countUnit: '件',
    buckets: section.buckets.map(bucket => ({
      key: bucket.status, label: bucket.label, count: bucket.count, color: COVERAGE_COLORS[bucket.status],
    })),
  }))

  return (
    <section className="damage-three-coverage-summary" aria-label={title}>
      <CoverageHeading parents={[viewLabel(COVERAGE_TABS, 'list')]} title={title} meta={<span>{total}</span>}
        actions={summary.count > 0 && <Dc3OutputButton title={title} conditions={[...conditions, total]} chart={chart} />} />
      {summary.count === 0 ? (
        <p className="damage-three-coverage-summary-empty">集計対象のスキルがありません</p>
      ) : (
        <div className="damage-three-coverage-summary-body">
          <CoverageStackedBars categories={COVERAGE_CATEGORIES} rows={chart} />
        </div>
      )}
    </section>
  )
}
