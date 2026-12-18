import type { GraphExportConversionDocument } from '../lib/graphExportDraft'
import { CONVERSION_VIEWS, conversionSeries, formatConversionNumber, formatConversionZ, getConversion } from '../lib/normalEliteConversion'
import { normalEliteCountLabel } from '../lib/normalEliteStatsTable'
import type { DamageCalculatorThreeAttributeChartImageSnapshot } from './DamageCalculatorThreeAttributeChartImageDialog'
import { VOTE_EXPORT_ASPECT, VOTE_EXPORT_WIDTH } from './GraphExportVoteTable'
import {
  conversionFormula, conversionLineStyle, DEFAULT_CONVERSION_VISIBILITY, NormalEliteConversionChart, NormalEliteConversionLegend,
  type ConversionVisibility,
} from './NormalEliteConversionChart'
import { NormalEliteConversionTable } from './NormalEliteConversionTable'
import { ConversionFormulas, ConversionResults } from './NormalEliteConversionSeries'
import { viewLabel } from './PageViewSwitch'
import { prepareComparisonTableImage } from './prepareComparisonTableImage'
import './GraphExportConversion.css'

export const conversionComposition = ({ selection }: GraphExportConversionDocument) =>
  viewLabel(CONVERSION_VIEWS, selection.mode)

export function ConversionDisplayOptions({ visibility, disabled, onChange }: {
  visibility: ConversionVisibility
  disabled: boolean
  onChange: (value: ConversionVisibility) => void
}) {
  return <div className="graph-export-choices" role="group" aria-label="表示項目">
    <span>表示項目</span>
    <label><input type="checkbox" disabled={disabled} checked={visibility.input}
      onChange={event => onChange({ ...visibility, input: event.target.checked })} />入力値</label>
    <label><input type="checkbox" disabled={disabled} checked={visibility.mean}
      onChange={event => onChange({ ...visibility, mean: event.target.checked })} />平均値</label>
  </div>
}

function imageLabels(document: GraphExportConversionDocument, visibility = DEFAULT_CONVERSION_VISIBILITY) {
  const { title, conditions, selection, reference, aggregationVersion, analysisVersion } = document
  const series = conversionSeries(document)
  const multi = series.length > 1
  const [scope, unit, enemy] = conditions
  const { resistance, defense, z } = getConversion(reference, selection.resistance)
  const versions = [`集計版 ${aggregationVersion}`, `分析版 ${analysisVersion}`]
  const input = `術耐性 ${resistance}`
  const titleContent = multi ? <span className="graph-export-conversion-heading graph-export-conversion-multi">
    {title}
    {selection.mode === 'chart' && <ConversionFormulas series={series} />}
    {visibility.input && <ConversionResults series={series} resistance={resistance} image />}
  </span> : <span className="graph-export-conversion-heading">
    {title}
    <span className="graph-export-conversion-formula">{conversionFormula(reference)}</span>
    {visibility.input && <span className="graph-export-conversion-probe" style={{ color: conversionLineStyle(series[0].enemy).color }}>
      <span>{input}</span>
      <span>換算防御力 {formatConversionNumber(defense)}</span>
      <span>共通のZスコア {formatConversionZ(z)}</span>
    </span>}
  </span>
  const markers = visibility.input ? (visibility.mean ? [input] : [input, '入力値のみ'])
    : [visibility.mean ? '平均値のみ' : '換算直線のみ']
  const counts = multi
    ? series.map(item => item.label + ' ' + normalEliteCountLabel(item.reference.count, selection.unit))
    : [unit + '　' + normalEliteCountLabel(reference.count, selection.unit)]
  return {
    series, titleContent, versions, counts,
    target: multi ? `${scope}・${unit}` : `${scope}・${enemy}`,
    filename: [conversionComposition(document), ...conditions, ...markers, ...versions],
  }
}

export function conversionChartImage(
  document: GraphExportConversionDocument, visibility = DEFAULT_CONVERSION_VISIBILITY,
): DamageCalculatorThreeAttributeChartImageSnapshot {
  const { title, selection } = document
  const { series, titleContent, target, counts, versions, filename } = imageLabels(document, visibility)
  return {
    title, titleContent, conditions: versions, filenameParts: filename,
    className: 'graph-export-conversion-image', outputWidth: VOTE_EXPORT_WIDTH, naturalChartHeight: 384, axisTitle: '術耐性',
    legend: <>
      <span className="graph-export-conversion-target">{target}
        <span className="graph-export-conversion-counts">
          {counts.map(count => <span key={count}>{count}</span>)}
        </span>
      </span>
      <NormalEliteConversionLegend series={series} visibility={visibility} />
    </>,
    chart: size => <NormalEliteConversionChart series={series}
      resistance={selection.resistance} visibility={visibility} image {...size} />,
  }
}

export function prepareConversionTableImage(document: GraphExportConversionDocument) {
  const { title, selection } = document
  const { series, titleContent, target, counts, versions, filename } = imageLabels(document)
  return prepareComparisonTableImage({
    title, titleContent, conditions: [target, counts.join('　'), ...versions], filenameConditions: filename,
    table: <NormalEliteConversionTable series={series} resistance={selection.resistance} image />,
  }, VOTE_EXPORT_ASPECT, VOTE_EXPORT_WIDTH)
}
