import { getBarChartBarWidth } from '../lib/barChartPresentation'
import type { RankSpawnBin, RankSpawnMetric } from '../lib/normalEliteRankSpawns'
import { normalEliteCountLabel } from '../lib/normalEliteStatsTable'
import { getEliteStatMetricColor, getStatMetricColor, STAT_METRIC_BAR_OPACITY } from '../lib/statMetricColors'
import { ChartStripCell, CHART_STRIP_CELL_HEIGHT } from './ChartStripCell'
import { usePlotWidth } from './usePlotWidth'
import './ChartImageFrame.css'
import './NormalEliteRankSpawns.css'

export const rankSpawnsComposition = (grouped = true) => grouped ? '積み上げヒストグラム' : 'ヒストグラム'
const total = (bin: RankSpawnBin) => bin.normal + bin.elite
const number = new Intl.NumberFormat('ja-JP')
const count = (value: number) => normalEliteCountLabel(value, 'SPAWNS')

type RankSpawnsProps = { bins: readonly RankSpawnBin[]; metric: RankSpawnMetric; grouped?: boolean }

function visibleSeries(metric: RankSpawnMetric, grouped: boolean) {
  const color = getStatMetricColor(metric)
  if (!grouped) return [{ label: '合計', color, value: total, strip: 'rank-spawns-strip' }]
  return [
    { label: '通常敵', color, value: (bin: RankSpawnBin) => bin.normal, strip: 'rank-spawns-strip' },
    { label: 'エリート', color: getEliteStatMetricColor(metric), value: (bin: RankSpawnBin) => bin.elite, strip: 'rank-spawns-strip-elite' },
  ]
}

export function NormalEliteRankSpawnsLegend({ bins, metric, grouped = true }: RankSpawnsProps) {
  return <ul className="chart-image-frame-legend-list" aria-label="対象の敵">
    {visibleSeries(metric, grouped).map(({ label, color, value }) => <li className="chart-image-frame-legend-item" key={label}>
      <svg width="18" height="12" className="chart-image-frame-legend-swatch" aria-hidden="true">
        <rect x="4" y="1" width="10" height="10" fill={color} />
      </svg>
      {grouped ? label : '通常敵＋エリート'} {count(bins.reduce((sum, bin) => sum + value(bin), 0))}
    </li>)}
  </ul>
}

export function NormalEliteRankSpawnsChart({ bins, metric, grouped = true, image = false, width, height }: RankSpawnsProps & {
  image?: boolean
  width?: number
  height?: number
}) {
  const [ref, containerWidth] = usePlotWidth()
  const series = visibleSeries(metric, grouped)
  const w = Math.max(240, width ?? (image ? 928 : containerWidth))
  const left = w < 440 ? 52 : 64
  const right = w - 4
  const slot = (right - left) / bins.length
  const barWidth = getBarChartBarWidth('interval', slot)
  const rotate = slot < 38
  const rowHeight = rotate ? 40 : CHART_STRIP_CELL_HEIGHT
  const top = 34
  // Only crop the unused count row on screen. The baseline stays fixed in both modes.
  const bottom = (height ?? (rotate ? 340 : 384)) - 34 - 2 * rowHeight
  const h = height ?? bottom + 34 + series.length * rowHeight
  // Keep the two metrics on the same 0–5,000 scale in v1, without clipping larger counts.
  const peak = Math.max(...bins.map(total))
  const step = Math.max(1, Math.ceil(peak / 5000)) * 1000
  const y = (value: number) => bottom - value / (step * 5) * (bottom - top)
  const description = grouped ? '下段は通常敵、上段はエリート。' : '通常敵とエリートの合計。'
  const summary = bins.map(bin => bin.rating + ' ' + series.map(s => s.label + count(s.value(bin))).join('、')).join('。')
  const plot = <svg className="rank-spawns-plot" viewBox={`0 0 ${w} ${h}`} width="100%" height={h}
    role="img" aria-label={`ランク別の敵出現回数。${description}${summary}`}>
    <text className="rank-spawns-axis" x="0" y="15">出現回数（回）</text>
    {[0, 1, 2, 3, 4, 5].map(index => {
      const value = index * step
      return <g key={value}>
        <line x1={left} x2={right} y1={y(value)} y2={y(value)} stroke="var(--border)" />
        <text x={left - 7} y={y(value) + 4} textAnchor="end">{number.format(value)}</text>
      </g>
    })}
    <text className="chart-strip-title" x={left - 7} y={bottom + 20} textAnchor="end">ランク</text>
    {series.map(({ label }, row) => <text key={label} className="chart-strip-title"
      x={left - 7} y={bottom + 32 + rowHeight * (row + .5) + 4} textAnchor="end">{label}</text>)}
    {bins.map((bin, index) => {
      const start = left + slot * index
      const center = start + slot / 2
      const x = center - barWidth / 2
      return <g key={bin.rating}>
        <text className="rank-spawns-axis" x={center} y={bottom + 20} textAnchor="middle">{bin.rating}</text>
        {series.map(({ label, color, value, strip }, row) => {
          const n = value(bin)
          const base = row === 0 ? 0 : bin.normal
          const upper = y(base + n)
          const cellTop = bottom + 32 + rowHeight * row
          return <g key={label} fill={color}>
            <rect x={x} y={upper} width={barWidth} height={y(base) - upper} fill={color}
              fillOpacity={STAT_METRIC_BAR_OPACITY} />
            <ChartStripCell left={start} top={cellTop} width={slot} height={rowHeight - 2}
              leftInset={1} rightInset={1} label={number.format(n)} fillClassName={strip}
              labelRotation={rotate ? -90 : 0} labelY={rotate ? cellTop + rowHeight / 2 - 1 : undefined} />
          </g>
        })}
      </g>
    })}
  </svg>
  return image ? plot : <div ref={ref} className="rank-spawns-chart">
    <NormalEliteRankSpawnsLegend bins={bins} metric={metric} grouped={grouped} />
    {plot}
  </div>
}
