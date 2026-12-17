import type { GraphExportConversionDocument } from '../lib/graphExportDraft'
import { CONVERSION_VIEWS, formatConversionNumber, formatConversionZ, getConversion } from '../lib/normalEliteConversion'
import { normalEliteCountLabel } from '../lib/normalEliteStatsTable'
import type { DamageCalculatorThreeAttributeChartImageSnapshot } from './DamageCalculatorThreeAttributeChartImageDialog'
import { VOTE_EXPORT_ASPECT, VOTE_EXPORT_WIDTH } from './GraphExportVoteTable'
import { conversionFormula, NormalEliteConversionChart, NormalEliteConversionLegend } from './NormalEliteConversionChart'
import { NormalEliteConversionTable } from './NormalEliteConversionTable'
import { viewLabel } from './PageViewSwitch'
import { prepareComparisonTableImage } from './prepareComparisonTableImage'
import './GraphExportConversion.css'

export const conversionComposition = ({ selection }: GraphExportConversionDocument) =>
  viewLabel(CONVERSION_VIEWS, selection.mode)

function imageLabels(document: GraphExportConversionDocument) {
  const { title, conditions, selection, reference, aggregationVersion, analysisVersion } = document
  const [scope, unit, enemy] = conditions
  const { resistance, defense, z } = getConversion(reference, selection.resistance)
  const versions = [`集計版 ${aggregationVersion}`, `分析版 ${analysisVersion}`]
  const input = `術耐性 ${resistance}`
  const titleContent = <span className="graph-export-conversion-heading">
    {title}
    <span className="graph-export-conversion-formula">{conversionFormula(reference)}</span>
    <span className="graph-export-conversion-probe">
      <span>{input}</span>
      <span>換算防御力 {formatConversionNumber(defense)}</span>
      <span>共通のZスコア {formatConversionZ(z)}</span>
    </span>
  </span>
  return {
    titleContent, versions,
    target: `${scope}・${enemy}`,
    count: `${unit}　${normalEliteCountLabel(reference.count, selection.unit)}`,
    filename: [conversionComposition(document), ...conditions, input, ...versions],
  }
}

export function conversionChartImage(document: GraphExportConversionDocument): DamageCalculatorThreeAttributeChartImageSnapshot {
  const { title, selection, reference } = document
  const { titleContent, target, count, versions, filename } = imageLabels(document)
  return {
    title, titleContent, conditions: versions, filenameParts: filename,
    className: 'graph-export-conversion-image', outputWidth: VOTE_EXPORT_WIDTH, naturalChartHeight: 384, axisTitle: '術耐性',
    legend: <>
      <span className="graph-export-conversion-target">{target}<br />{count}</span>
      <NormalEliteConversionLegend />
    </>,
    chart: size => <NormalEliteConversionChart reference={reference} resistance={selection.resistance} image {...size} />,
  }
}

export function prepareConversionTableImage(document: GraphExportConversionDocument) {
  const { title, selection, reference } = document
  const { titleContent, target, count, versions, filename } = imageLabels(document)
  return prepareComparisonTableImage({
    title, titleContent, conditions: [target, count, ...versions], filenameConditions: filename,
    table: <NormalEliteConversionTable reference={reference} resistance={selection.resistance} image />,
  }, VOTE_EXPORT_ASPECT, VOTE_EXPORT_WIDTH)
}
