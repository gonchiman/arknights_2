import type { GraphExportBubblesDocument } from '../lib/graphExportDraft'
import type { DamageCalculatorThreeAttributeChartImageSnapshot } from './DamageCalculatorThreeAttributeChartImageDialog'
import { VOTE_EXPORT_ASPECT, VOTE_EXPORT_WIDTH } from './GraphExportVoteTable'
import { prepareComparisonTableImage } from './prepareComparisonTableImage'
import { BubbleCorrelationTables, BUBBLE_CORRELATION_METHOD } from './NormalEliteBubbleCorrelationTable'
import { BUBBLE_MODES, bubbleGroupLabel } from '../lib/normalEliteBubbles'
import { viewLabel } from './PageViewSwitch'
import { BUBBLES_COMPOSITION, BubbleLegend, NormalEliteBubbleChart } from './NormalEliteBubbleChart'

export const bubblesComposition = (document: GraphExportBubblesDocument) =>
  document.correlations ? 'テーブル' : BUBBLES_COMPOSITION

export function prepareBubbleCorrelationImage(document: GraphExportBubblesDocument) {
  const { title, correlations, conditions, aggregationVersion, analysisVersion } = document
  if (!correlations) return null
  const versions = [`集計版 ${aggregationVersion}`, `分析版 ${analysisVersion}`]
  return prepareComparisonTableImage({
    title, conditions: [...versions, ...conditions.slice(0, 2), BUBBLE_CORRELATION_METHOD],
    filenameConditions: [bubblesComposition(document), ...conditions, ...versions],
    table: <BubbleCorrelationTables sections={correlations} image />,
  }, VOTE_EXPORT_ASPECT, VOTE_EXPORT_WIDTH)
}

export function bubblesChartImage(document: GraphExportBubblesDocument): DamageCalculatorThreeAttributeChartImageSnapshot {
  const { title, data, selection, conditions, aggregationVersion, analysisVersion } = document
  const mode = selection.mode && viewLabel(BUBBLE_MODES, selection.mode)
  const groupLabel = bubbleGroupLabel(selection)
  const versions = [`集計版 ${aggregationVersion}`, `分析版 ${analysisVersion}`]
  return {
    title: mode ? `${title}　${mode}` : title, conditions: conditions.slice(0, 3),
    filenameParts: [BUBBLES_COMPOSITION, ...(mode ? [mode] : []), groupLabel, ...conditions, ...versions],
    outputWidth: VOTE_EXPORT_WIDTH, naturalChartHeight: 380, axisTitle: '術耐性',
    legend: <BubbleLegend image selection={selection} />,
    footerNote: versions.join('・'),
    chart: size => <NormalEliteBubbleChart {...size} image data={data} selection={selection} />,
  }
}
