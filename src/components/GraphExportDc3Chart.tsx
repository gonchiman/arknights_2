import type { Dc3ImageDocument } from '../lib/graphExportDraft'
import type { dc3CoverageRanges } from '../lib/dc3CoverageImageRanges'
import { CoverageStackedBars } from './CoverageStackedBars'
import type { DamageCalculatorThreeAttributeChartImageSnapshot } from './DamageCalculatorThreeAttributeChartImageDialog'
import { VOTE_EXPORT_WIDTH } from './GraphExportVoteTable'

export function dc3CoverageImage(
  { title, rows, conditions }: Extract<Dc3ImageDocument, { kind: 'dc3-coverage' }>,
  range?: ReturnType<typeof dc3CoverageRanges>[number],
): DamageCalculatorThreeAttributeChartImageSnapshot {
  const categories = rows[0].buckets
  const selected = range ? rows.slice(range.start, range.end) : rows
  const bars = selected.map((row, index) => ({ ...row, key: String(index) }))
  const labels = range ? [range.label, ...conditions] : conditions
  return {
    title, conditions: labels.slice(0, range ? 1 : 2), footerNote: labels.slice(range ? 1 : 2).join('・'),
    filenameParts: ['棒グラフ', ...labels], axisTitle: '',
    outputWidth: VOTE_EXPORT_WIDTH, naturalChartHeight: Math.max(296, 32 + bars.length * 78),
    className: 'dc3-coverage-image damage-three-module-coverage',
    legend: <ul className="coverage-stacked-bars chart-image-frame-legend-list">
      {categories.map(category => <li key={category.key} className="chart-image-frame-legend-item">
        <span className="coverage-stacked-swatch" style={{ backgroundColor: category.color }} />{category.label}
      </li>)}
    </ul>,
    chart: () => <CoverageStackedBars rows={bars} categories={categories} showLegend={false} />,
  }
}
