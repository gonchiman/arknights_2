import type { GraphExportBubblesDocument } from '../lib/graphExportDraft'
import type { DamageCalculatorThreeAttributeChartImageSnapshot } from './DamageCalculatorThreeAttributeChartImageDialog'
import { VOTE_EXPORT_WIDTH } from './GraphExportVoteTable'
import { visibleBubbleGroups } from '../lib/normalEliteBubbles'
import { BUBBLES_COMPOSITION, BubbleLegend, NormalEliteBubbleChart } from './NormalEliteBubbleChart'

export function bubblesChartImage(document: GraphExportBubblesDocument): DamageCalculatorThreeAttributeChartImageSnapshot {
  const { title, data, selection, conditions, aggregationVersion, analysisVersion } = document
  const groupLabel = visibleBubbleGroups(selection.groups).map(([, label]) => label).join('・')
  const versions = [`集計版 ${aggregationVersion}`, `分析版 ${analysisVersion}`]
  return {
    title, conditions: conditions.slice(0, 3),
    filenameParts: [BUBBLES_COMPOSITION, groupLabel, ...conditions, ...versions],
    outputWidth: VOTE_EXPORT_WIDTH, naturalChartHeight: 380, axisTitle: '術耐性',
    legend: <BubbleLegend image />,
    footerNote: versions.join('・'),
    chart: size => <NormalEliteBubbleChart {...size} image data={data} selection={selection} />,
  }
}
