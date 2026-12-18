import type { GraphExportBubblesDocument } from '../lib/graphExportDraft'
import type { DamageCalculatorThreeAttributeChartImageSnapshot } from './DamageCalculatorThreeAttributeChartImageDialog'
import { VOTE_EXPORT_WIDTH } from './GraphExportVoteTable'
import { BUBBLE_MODES, bubbleGroupLabel } from '../lib/normalEliteBubbles'
import { viewLabel } from './PageViewSwitch'
import { BUBBLES_COMPOSITION, BubbleLegend, NormalEliteBubbleChart } from './NormalEliteBubbleChart'

export function bubblesChartImage(document: GraphExportBubblesDocument): DamageCalculatorThreeAttributeChartImageSnapshot {
  const { title, data, selection, conditions, aggregationVersion, analysisVersion } = document
  const mode = selection.mode && viewLabel(BUBBLE_MODES, selection.mode)
  const groupLabel = bubbleGroupLabel(selection)
  const versions = [`集計版 ${aggregationVersion}`, `分析版 ${analysisVersion}`]
  return {
    title: mode ? `${title}　${mode}` : title, conditions: conditions.slice(0, 3),
    filenameParts: [BUBBLES_COMPOSITION, ...(mode ? [mode] : []), groupLabel, ...conditions, ...versions],
    outputWidth: VOTE_EXPORT_WIDTH, naturalChartHeight: 380, axisTitle: '術耐性',
    legend: <BubbleLegend image mode={selection.mode} />,
    footerNote: versions.join('・'),
    chart: size => <NormalEliteBubbleChart {...size} image data={data} selection={selection} />,
  }
}
