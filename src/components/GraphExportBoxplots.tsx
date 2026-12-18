import type { GraphExportNormalEliteBoxplotDocument } from '../lib/graphExportDraft'
import { normalEliteBoxCounts } from '../lib/normalEliteBoxplot'
import { NORMAL_ELITE_METRICS } from '../lib/normalEliteStats'
import type { DamageCalculatorThreeAttributeChartImageSnapshot } from './DamageCalculatorThreeAttributeChartImageDialog'
import { VOTE_EXPORT_WIDTH } from './GraphExportVoteTable'
import { NormalEliteBoxplot, NormalEliteBoxplotLegend } from './NormalEliteBoxplot'

export function boxplotImage(document: GraphExportNormalEliteBoxplotDocument) {
  const { title, series, selection: { metric, range, unit }, conditions, footerConditions = [] } = document
  const { label, axisLabel } = NORMAL_ELITE_METRICS.find(item => item.key === metric)!
  const counts = series.map(row => [row.label, ...normalEliteBoxCounts(row, unit, range)].join('　'))
  const image: DamageCalculatorThreeAttributeChartImageSnapshot = {
    title, conditions, filenameParts: [...conditions, ...footerConditions],
    footerNote: [counts.join('　　　'), footerConditions.join('・')].filter(Boolean).join('\n'),
    className: 'graph-export-normal-elite-image',
    outputWidth: VOTE_EXPORT_WIDTH, naturalChartHeight: 360, axisTitle: axisLabel,
    legend: <NormalEliteBoxplotLegend range={range} imageMode />,
    chart: ({ width, height }) => <NormalEliteBoxplot metric={metric} series={series} range={range}
      width={width} height={height} title={title} imageMode />,
  }
  return { key: metric, label, image }
}
