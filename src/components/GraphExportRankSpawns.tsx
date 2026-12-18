import type { GraphExportRankSpawnsDocument } from '../lib/graphExportDraft'
import type { DamageCalculatorThreeAttributeChartImageSnapshot } from './DamageCalculatorThreeAttributeChartImageDialog'
import { VOTE_EXPORT_WIDTH } from './GraphExportVoteTable'
import { NormalEliteRankSpawnsChart, NormalEliteRankSpawnsLegend, rankSpawnsComposition } from './NormalEliteRankSpawnsChart'

export { rankSpawnsComposition }

export function rankSpawnsChartImage(document: GraphExportRankSpawnsDocument): DamageCalculatorThreeAttributeChartImageSnapshot {
  const { title, conditions, bins, metric, grouped = true } = document
  const series = { bins, metric, grouped }
  return {
    title, conditions: conditions.slice(0, 2),
    filenameParts: [rankSpawnsComposition(grouped), ...conditions],
    outputWidth: VOTE_EXPORT_WIDTH, axisTitle: '',
    legend: <NormalEliteRankSpawnsLegend {...series} />,
    footerNote: conditions.slice(2).join('・'),
    chart: size => <NormalEliteRankSpawnsChart {...size} image {...series} />,
  }
}
