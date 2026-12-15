import { useId } from 'react'
import type { EnemyBoxplotRange } from '../lib/enemyBoxplotComparison'
import type { EnemyStatKey } from '../lib/enemyStatMetrics'
import type { NormalEliteBoxSeries } from '../lib/normalEliteBoxplot'
import {
  BoxplotAxis, BoxplotMarks, EnemyBoxplotComparisonLegend, getBoxplotAxis,
} from './EnemyBoxplotComparisonPlot'
import './NormalEliteBoxplot.css'

interface PlotProps {
  metric: EnemyStatKey
  series: readonly NormalEliteBoxSeries[]
  range: EnemyBoxplotRange
  width: number
  height?: number
  title: string
  imageMode?: boolean
}

const format = new Intl.NumberFormat('ja-JP', { maximumFractionDigits: 2 })

export function NormalEliteBoxplotLegend({ range, imageMode }: Pick<PlotProps, 'range' | 'imageMode'>) {
  return <EnemyBoxplotComparisonLegend range={range} imageMode={imageMode} />
}

/** Both groups use one raw-value axis, including when either median is zero. */
export function NormalEliteBoxplot({ metric, series, range, width, height, title, imageMode = false }: PlotProps) {
  const titleId = useId()
  const descriptionId = useId()
  const count = Math.max(1, series.length)
  const plotWidth = Math.max(220, width)
  const plotHeight = Math.max(24 + count * 70, height ?? 0)
  const bottom = plotHeight - 24
  const rowHeight = bottom / count
  const left = plotWidth < 390 ? 61 : 82
  const right = plotWidth - 16
  const fixedAxis = metric === 'magicResistance'
  const axis = fixedAxis
    ? { minimum: 0, maximum: 100, ticks: [0, 20, 40, 60, 80, 100] }
    : getBoxplotAxis(series, range, 0)
  // The last tick is right-aligned. Leave room for it and half its neighbour on small screens.
  const spacing = (right - left) / (axis.ticks.length - 1)
  if (!fixedAxis && axis.ticks.length > 3 && spacing < format.format(axis.maximum).length * 10 + 4) {
    axis.ticks = [axis.minimum, (axis.minimum + axis.maximum) / 2, axis.maximum]
  }
  const description = series.map(({ label, statistics: data }) => data
    ? `${label}、下ひげ ${format.format(data.lowerWhisker)}、第1四分位数 ${format.format(data.firstQuartile)}、`
      + `中央値 ${format.format(data.median)}、第3四分位数 ${format.format(data.thirdQuartile)}、上ひげ ${format.format(data.upperWhisker)}`
    : `${label}、データなし`).join('。')

  return <svg className={`normal-elite-boxplot enemy-boxplot-comparison-plot${imageMode ? ' is-image' : ''}`}
    width="100%" height={plotHeight} viewBox={`0 0 ${plotWidth} ${plotHeight}`}
    role="img" aria-labelledby={`${titleId} ${descriptionId}`}>
    <title id={titleId}>{title}</title>
    <desc id={descriptionId}>{description}</desc>
    <BoxplotAxis axis={axis} left={left} right={right} top={4} bottom={bottom} />
    {series.map((item, index) => {
      const y = rowHeight * (index + 0.5) + 4
      return <g key={item.key} className={`normal-elite-boxplot-${item.key}`}>
        <text data-chart-image-ink="true" x={0} y={y + 4} className="enemy-boxplot-series-label">{item.label}</text>
        <BoxplotMarks series={item} axis={axis} left={left} right={right} y={y} range={range}
          halfHeight={Math.round(rowHeight * 0.21)} showMedian />
      </g>
    })}
  </svg>
}
