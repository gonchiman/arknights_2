import { getBarChartBarWidth } from '../lib/barChartPresentation'
import type { RankSpawnBin } from '../lib/normalEliteRankSpawns'
import { normalEliteCountLabel } from '../lib/normalEliteStatsTable'
import { ChartStripCell, CHART_STRIP_CELL_HEIGHT } from './ChartStripCell'
import { usePlotWidth } from './usePlotWidth'
import './ChartImageFrame.css'
import './NormalEliteRankSpawns.css'

export const RANK_SPAWNS_COMPOSITION = '積み上げヒストグラム'
const GROUPS = [['normal', '通常敵'], ['elite', 'エリート']] as const
const number = new Intl.NumberFormat('ja-JP')
const count = (value: number) => normalEliteCountLabel(value, 'SPAWNS')

type RankSpawnsProps = { bins: readonly RankSpawnBin[] }

export function NormalEliteRankSpawnsLegend({ bins }: RankSpawnsProps) {
  return <ul className="chart-image-frame-legend-list" aria-label="敵の区分">
    {GROUPS.map(([key, label]) => <li className="chart-image-frame-legend-item" key={key}>
      <svg width="18" height="12" className="chart-image-frame-legend-swatch" aria-hidden="true">
        <rect x="4" y="1" width="10" height="10" fill={`var(--enemy-level-${key})`} />
      </svg>
      {label} {count(bins.reduce((sum, bin) => sum + bin[key], 0))}
    </li>)}
  </ul>
}

export function NormalEliteRankSpawnsChart({ bins, image = false, width, height }: RankSpawnsProps & {
  image?: boolean
  width?: number
  height?: number
}) {
  const [ref, containerWidth] = usePlotWidth()
  const w = Math.max(240, width ?? (image ? 928 : containerWidth))
  const left = w < 440 ? 52 : 64
  const right = w - 4
  const slot = (right - left) / bins.length
  const barWidth = getBarChartBarWidth('interval', slot)
  const rotate = slot < 38
  const rowHeight = rotate ? 40 : CHART_STRIP_CELL_HEIGHT
  const h = height ?? (rotate ? 340 : 384)
  const top = 34
  const bottom = h - 34 - GROUPS.length * rowHeight
  // Keep the two metrics on the same 0–5,000 scale in v1, without clipping larger counts.
  const peak = Math.max(...bins.map(bin => bin.normal + bin.elite))
  const step = Math.max(1, Math.ceil(peak / 5000)) * 1000
  const y = (value: number) => bottom - value / (step * 5) * (bottom - top)
  const summary = bins.map(bin => `${bin.rating} 通常敵${count(bin.normal)}、エリート${count(bin.elite)}`).join('。')
  const plot = <svg className="rank-spawns-plot" viewBox={`0 0 ${w} ${h}`} width="100%" height={h}
    role="img" aria-label={`ランク別の敵出現回数。下段は通常敵、上段はエリート。${summary}`}>
    <text className="rank-spawns-axis" x="0" y="15">出現回数（回）</text>
    {[0, 1, 2, 3, 4, 5].map(index => {
      const value = index * step
      return <g key={value}>
        <line x1={left} x2={right} y1={y(value)} y2={y(value)} stroke="var(--border)" />
        <text x={left - 7} y={y(value) + 4} textAnchor="end">{number.format(value)}</text>
      </g>
    })}
    <text className="chart-strip-title" x={left - 7} y={bottom + 20} textAnchor="end">ランク</text>
    {GROUPS.map(([key, label], row) => <text key={key} className="chart-strip-title"
      x={left - 7} y={bottom + 32 + rowHeight * (row + .5) + 4} textAnchor="end">{label}</text>)}
    {bins.map(({ rating, normal, elite }, index) => {
      const start = left + slot * index
      const center = start + slot / 2
      const x = center - barWidth / 2
      const split = y(normal)
      const upper = y(normal + elite)
      return <g key={rating}>
        <rect x={x} y={split} width={barWidth} height={bottom - split} fill="var(--enemy-level-normal)" />
        <rect x={x} y={upper} width={barWidth} height={split - upper} fill="var(--enemy-level-elite)" />
        <text className="rank-spawns-axis" x={center} y={bottom + 20} textAnchor="middle">{rating}</text>
        {GROUPS.map(([key], row) => {
          const cellTop = bottom + 32 + rowHeight * row
          return <ChartStripCell key={key} left={start} top={cellTop} width={slot} height={rowHeight - 2}
            leftInset={1} rightInset={1} label={number.format(bins[index][key])} fillClassName={`rank-spawns-${key}`}
            labelRotation={rotate ? -90 : 0} labelY={rotate ? cellTop + rowHeight / 2 - 1 : undefined} />
        })}
      </g>
    })}
  </svg>
  return image ? plot : <div ref={ref} className="rank-spawns-chart">
    <NormalEliteRankSpawnsLegend bins={bins} />
    {plot}
  </div>
}
