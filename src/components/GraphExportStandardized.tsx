import type { GraphExportStandardizedDocument } from '../lib/graphExportDraft'
import type { DamageCalculatorThreeAttributeChartImageSnapshot } from './DamageCalculatorThreeAttributeChartImageDialog'
import { VOTE_EXPORT_ASPECT, VOTE_EXPORT_WIDTH } from './GraphExportVoteTable'
import { NormalEliteStandardizedChart, NormalEliteStandardizedLegend } from './NormalEliteStandardizedChart'
import {
  NormalEliteStandardizedTable, standardizedCounts, STANDARDIZED_DIFFERENCE, STANDARDIZED_ZERO,
} from './NormalEliteStandardizedTable'
import { prepareComparisonTableImage } from './prepareComparisonTableImage'

export const standardizedComposition = ({ selection }: GraphExportStandardizedDocument) =>
  selection.mode === 'chart' ? 'ダンベルチャート' : 'テーブル'

function imageLabels(document: GraphExportStandardizedDocument) {
  const { conditions, selection, rows, aggregationVersion, analysisVersion } = document
  const versions = [`集計版 ${aggregationVersion}`, `分析版 ${analysisVersion}`]
  const counts = standardizedCounts(rows, selection.unit).map(({ label, count }) => label + ' ' + count)
  return {
    counts, versions,
    filename: [standardizedComposition(document), ...conditions, ...versions],
  }
}

export function standardizedChartImage(document: GraphExportStandardizedDocument): DamageCalculatorThreeAttributeChartImageSnapshot {
  const { title, conditions, rows } = document
  const { counts, versions, filename } = imageLabels(document)
  return {
    title, conditions, filenameParts: filename,
    legend: <NormalEliteStandardizedLegend />,
    outputWidth: VOTE_EXPORT_WIDTH, naturalChartHeight: 384, axisTitle: '',
    footerNote: [...versions, ...counts, STANDARDIZED_ZERO].join('・'),
    chart: size => <NormalEliteStandardizedChart rows={rows} image {...size} />,
  }
}

export function prepareStandardizedTableImage(document: GraphExportStandardizedDocument) {
  const { title, conditions, rows } = document
  const { counts, versions, filename } = imageLabels(document)
  return prepareComparisonTableImage({
    title, conditions: [...versions, ...conditions, ...counts, STANDARDIZED_ZERO, STANDARDIZED_DIFFERENCE],
    filenameConditions: filename,
    table: <NormalEliteStandardizedTable rows={rows} title={title} image />,
  }, VOTE_EXPORT_ASPECT, VOTE_EXPORT_WIDTH)
}
