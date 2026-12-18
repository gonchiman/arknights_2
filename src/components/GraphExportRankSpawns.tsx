import type { GraphExportRankSpawnsDocument } from '../lib/graphExportDraft'
import type { DamageCalculatorThreeAttributeChartImageSnapshot } from './DamageCalculatorThreeAttributeChartImageDialog'
import { VOTE_EXPORT_WIDTH } from './GraphExportVoteTable'
import { NormalEliteRankSpawnsChart, NormalEliteRankSpawnsLegend, rankSpawnsComposition } from './NormalEliteRankSpawnsChart'

export { rankSpawnsComposition }

export function rankSpawnsChartImage(document: GraphExportRankSpawnsDocument): DamageCalculatorThreeAttributeChartImageSnapshot {
  const { title, conditions, bins, metric, view = 'counts', grouped = true } = document
  const series = { bins, metric, view, grouped }
  const basis = view === 'byRank' ? 'ランクごとに100%' : view === 'byGroup' ? '敵区分ごとに100%' : null
  return {
    title, conditions: basis ? [conditions[0], basis] : conditions.slice(0, 2),
    filenameParts: [rankSpawnsComposition(series), ...conditions],
    outputWidth: VOTE_EXPORT_WIDTH, axisTitle: '',
    legend: <NormalEliteRankSpawnsLegend {...series} />,
    footerNote: conditions.slice(2).join('・'),
    chart: size => <NormalEliteRankSpawnsChart {...size} image {...series} />,
  }
}
