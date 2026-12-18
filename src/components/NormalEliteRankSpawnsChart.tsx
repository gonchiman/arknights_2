import { getBarChartBarWidth } from '../lib/barChartPresentation'
import {
  buildRankSpawnShares, rankSpawnTitle, type RankSpawnBin, type RankSpawnMetric, type RankSpawnView,
} from '../lib/normalEliteRankSpawns'
import { normalEliteCountLabel } from '../lib/normalEliteStatsTable'
import { getEliteStatMetricColor, getStatMetricColor, STAT_METRIC_BAR_OPACITY } from '../lib/statMetricColors'
import { ChartStripCell, CHART_STRIP_CELL_HEIGHT } from './ChartStripCell'
import { usePlotWidth } from './usePlotWidth'
import './ChartImageFrame.css'
import './NormalEliteRankSpawns.css'

type Display = { view?: RankSpawnView; grouped?: boolean }
type RankSpawnsProps = Display & { bins: readonly RankSpawnBin[]; metric: RankSpawnMetric }

export function rankSpawnsComposition({ view = 'counts', grouped = true }: Display) {
  if (view === 'byRank') return '100%積み上げ棒グラフ'
  if (view === 'byGroup') return '集合棒グラフ'
  return grouped ? '積み上げヒストグラム' : 'ヒストグラム'
}

const total = (bin: RankSpawnBin) => bin.normal + bin.elite
const number = new Intl.NumberFormat('ja-JP')
const count = (value: number) => normalEliteCountLabel(value, 'SPAWNS')
const percent = (value: number) => value === 0 || value === 1 ? value * 100 + '%' : (value * 100).toFixed(1) + '%'

function visibleSeries({ metric, view = 'counts', grouped = true }: RankSpawnsProps) {
  const color = getStatMetricColor(metric)
  if (view === 'counts' && !grouped) return [
    { key: 'total', label: '合計', color, strip: 'rank-spawns-strip' },
  ] as const
  return [
    { key: 'normal', label: '通常敵', color, strip: 'rank-spawns-strip' },
    { key: 'elite', label: 'エリート', color: getEliteStatMetricColor(metric), strip: 'rank-spawns-strip-elite' },
  ] as const
}

export function NormalEliteRankSpawnsLegend(props: RankSpawnsProps) {
  return <ul className="chart-image-frame-legend-list" aria-label="対象の敵">
    {visibleSeries(props).map(({ key, label, color }) => <li className="chart-image-frame-legend-item" key={key}>
      <svg width="18" height="12" className="chart-image-frame-legend-swatch" aria-hidden="true">
        <rect x="4" y="1" width="10" height="10" fill={color} />
      </svg>
      {key === 'total' ? '通常敵＋エリート' : label} {count(props.bins.reduce((sum, bin) => sum + (key === 'total' ? total(bin) : bin[key]), 0))}
    </li>)}
  </ul>
}

function chartData(bins: readonly RankSpawnBin[], view: RankSpawnView) {
  if (view === 'counts') {
    const rows = bins.map(bin => ({ ...bin, total: total(bin) }))
    const max = Math.max(1, Math.ceil(Math.max(...rows.map(row => row.total)) / 5000)) * 5000
    return { rows, max, ticks: 5, axis: '出現回数（回）' }
  }
  const rows = buildRankSpawnShares(bins, view)
  if (view === 'byRank') return { rows, max: 1, ticks: 4, axis: 'ランク内の構成比（%）' }
  // Both v12 metrics fit the same 50% scale. Never clip a more concentrated distribution.
  const max = rows.some(row => (row.normal ?? 0) > .5 || (row.elite ?? 0) > .5) ? 1 : .5
  return { rows, max, ticks: 5, axis: '敵区分内の構成比（%）' }
}

export function NormalEliteRankSpawnsChart({ image = false, width, height, ...props }: RankSpawnsProps & {
  image?: boolean
  width?: number
  height?: number
}) {
  const [ref, containerWidth] = usePlotWidth()
  const { bins, metric, view = 'counts' } = props
  const { rows, max, ticks, axis } = chartData(bins, view)
  const series = visibleSeries(props)
  const paired = view === 'byGroup'
  const showSample = view === 'byRank'
  const labels: string[] = series.map(s => s.label)
  if (showSample) labels.push('出現回数')
  const format = view === 'counts' ? number.format : percent
  const w = Math.max(240, width ?? (image ? 928 : containerWidth))
  const left = w < 440 ? 52 : 64
  const right = w - 4
  const slot = (right - left) / bins.length
  const barSlot = paired ? slot * .8 / 2 : slot
  const barWidth = getBarChartBarWidth('interval', barSlot)
  const rotate = slot < (view === 'counts' ? 38 : 44)
  const rowHeight = rotate ? (view === 'counts' ? 40 : 46) : CHART_STRIP_CELL_HEIGHT
  const top = 34
  // On screen the sample row extends the plot. PNGs reserve it inside the fixed canvas.
  const bottom = (height ?? (rotate ? 340 : 384)) - 34 - (height ? Math.max(2, labels.length) : 2) * rowHeight
  const h = height ?? bottom + 34 + labels.length * rowHeight
  const y = (value: number) => bottom - value / max * (bottom - top)
  const description = paired ? '左は通常敵、右はエリート。' : series.length === 2 ? '下段は通常敵、上段はエリート。' : '通常敵とエリートの合計。'
  const summary = rows.map(bin => {
    if (showSample && !bin.total) return bin.rating + ' 出現なし'
    const values = series.map(({ key, label }) => {
      const n = bin[key]
      return label + (n === null ? '対象なし' : view === 'counts' ? count(n) : percent(n))
    })
    if (showSample) values.push('出現回数' + count(bin.total))
    return bin.rating + ' ' + values.join('、')
  }).join('。')
  const plot = <svg className="rank-spawns-plot" viewBox={`0 0 ${w} ${h}`} width="100%" height={h}
    role="img" aria-label={`${rankSpawnTitle(metric, view)}。${description}${summary}`}>
    <text className="rank-spawns-axis" x="0" y="15">{axis}</text>
    {Array.from({ length: ticks + 1 }, (_, index) => {
      const value = max * index / ticks
      return <g key={value}>
        <line x1={left} x2={right} y1={y(value)} y2={y(value)} stroke="var(--border)" />
        <text x={left - 7} y={y(value) + 4} textAnchor="end">{view === 'counts' ? format(value) : Math.round(value * 100) + '%'}</text>
      </g>
    })}
    <text className="chart-strip-title" x={left - 7} y={bottom + 20} textAnchor="end">ランク</text>
    {labels.map((label, row) => <text key={label} className="chart-strip-title"
      x={left - 7} y={bottom + 32 + rowHeight * (row + .5) + 4} textAnchor="end">{label}</text>)}
    {rows.map((bin, index) => {
      const start = left + slot * index
      const center = start + slot / 2
      function cell(row: number, label: string, strip?: string) {
        const cellTop = bottom + 32 + rowHeight * row
        return <ChartStripCell left={start} top={cellTop} width={slot} height={rowHeight - 2}
          leftInset={1} rightInset={1} label={label} fillClassName={strip}
          labelRotation={rotate && label !== '—' ? -90 : 0} labelY={rotate ? cellTop + rowHeight / 2 - 1 : undefined} />
      }
      return <g key={bin.rating}>
        <text className="rank-spawns-axis" x={center} y={bottom + 20} textAnchor="middle">{bin.rating}</text>
        {series.map(({ key, color, strip }, row) => {
          const n = bin[key]
          const base = !paired && key === 'elite' ? bin.normal ?? 0 : 0
          const upper = y(base + (n ?? 0))
          const x = center - barWidth / 2 + (paired ? (row - .5) * barSlot : 0)
          return <g key={key} fill={color}>
            {n !== null && <rect x={x} y={upper} width={barWidth} height={y(base) - upper} fill={color}
              fillOpacity={STAT_METRIC_BAR_OPACITY} />}
            {cell(row, n === null ? '—' : format(n), strip)}
          </g>
        })}
        {showSample && cell(series.length, number.format(bin.total))}
      </g>
    })}
  </svg>
  return image ? plot : <div ref={ref} className="rank-spawns-chart">
    <NormalEliteRankSpawnsLegend {...props} />
    {plot}
  </div>
}
