import type { GraphExportRankSpawnsDocument } from '../lib/graphExportDraft'
import type { DamageCalculatorThreeAttributeChartImageSnapshot } from './DamageCalculatorThreeAttributeChartImageDialog'
import { VOTE_EXPORT_WIDTH } from './GraphExportVoteTable'
import { NormalEliteRankSpawnsChart, NormalEliteRankSpawnsLegend, RANK_SPAWNS_COMPOSITION } from './NormalEliteRankSpawnsChart'

export { RANK_SPAWNS_COMPOSITION }

export function rankSpawnsChartImage({ title, conditions, bins }: GraphExportRankSpawnsDocument): DamageCalculatorThreeAttributeChartImageSnapshot {
  return {
    title, conditions: conditions.slice(0, 2),
    filenameParts: [RANK_SPAWNS_COMPOSITION, ...conditions],
    outputWidth: VOTE_EXPORT_WIDTH, axisTitle: '',
    legend: <NormalEliteRankSpawnsLegend bins={bins} />,
    footerNote: conditions.slice(2).join('・'),
    chart: size => <NormalEliteRankSpawnsChart {...size} image bins={bins} />,
  }
}
