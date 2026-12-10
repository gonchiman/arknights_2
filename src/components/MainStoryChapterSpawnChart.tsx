import type { MainStorySpawnChapterRow } from '../lib/mainStoryEnemySpawns'
import { CategoryGroupedBarChart, type CategoryGroupedBarChartProps } from './CategoryGroupedBarChart'
import type { DamageCalculatorThreeAttributeChartImageSnapshot } from './DamageCalculatorThreeAttributeChartImageDialog'
import { getMainStoryChapterSpawnImageMetadata, type MainStoryChapterSpawnConditions } from './mainStoryChapterSpawnImage'

const number = new Intl.NumberFormat('ja-JP')
const WIDTH = 1920

type MainStoryChapterSpawnChartSelection = MainStoryChapterSpawnConditions & {
  rows: readonly MainStorySpawnChapterRow[]
}

export function createMainStoryChapterSpawnChart({ rows, ...selection }: MainStoryChapterSpawnChartSelection) {
  const { title, conditions, filenameConditions } = getMainStoryChapterSpawnImageMetadata(selection)
  const metric = '確認済み出現回数'
  return {
    chartProps: {
      title, metricLabel: metric, categoryAxisLabel: '章', valueAxisLabel: `${metric}（回）`,
      groups: rows.map(row => ({
        id: String(row.chapter), label: `${row.chapter}${row.partialStageCount > 0 ? '＊' : ''}`,
        bars: [{ id: 'spawns', label: metric, value: row.count, color: '#52768a' }],
      })),
      legend: [], showValues: true, showTooltips: false, integerTicks: true, minimumGroupWidth: 40,
      formatValue: number.format,
      conditionLabel: conditions.join('・'),
      footerNote: selection.partialStageCount > 0 ? '＊ 一部集計のステージを含む章では、出現回数は確認できた下限です。' : undefined,
    } satisfies CategoryGroupedBarChartProps,
    conditions,
    filenameParts: ['グラフ', ...filenameConditions, `幅${WIDTH}px`],
  }
}

export function createMainStoryChapterSpawnChartImage(
  selection: MainStoryChapterSpawnChartSelection,
): DamageCalculatorThreeAttributeChartImageSnapshot {
  const { chartProps, conditions, filenameParts } = createMainStoryChapterSpawnChart(selection)
  return {
    title: chartProps.title,
    conditions,
    filenameParts,
    axisTitle: chartProps.categoryAxisLabel,
    footerNote: chartProps.footerNote,
    naturalChartHeight: 360,
    outputWidth: WIDTH,
    legend: null,
    chart: size => <CategoryGroupedBarChart {...chartProps} imagePlotSize={size} />,
  }
}
