import { createZeroBasedValueAxis } from '../lib/chartValueAxis'
import { formatZ, type StandardizedRow } from '../lib/normalEliteStandardized'
import { usePlotWidth } from './usePlotWidth'
import './ChartImageFrame.css'
import './NormalEliteBoxplot.css'
import './NormalEliteStandardizedChart.css'

interface ChartProps {
  rows: readonly StandardizedRow[]
  image?: boolean
  width?: number
  height?: number
}

const groups = [['normal', '通常敵'], ['elite', 'エリート']] as const
const tickLabel = new Intl.NumberFormat('ja-JP', { signDisplay: 'exceptZero' })

function Marker({ elite }: { elite: boolean }) {
  return elite ? <path d="M0 -7 L7 0 L0 7 L-7 0 Z" fill="currentColor" /> : <circle r="6" fill="currentColor" />
}

export function NormalEliteStandardizedLegend() {
  return <ul className="chart-image-frame-legend-list normal-elite-z-legend" aria-label="敵の区分">
    {groups.map(([key, label]) => <li key={key} className="chart-image-frame-legend-item">
      <svg width="18" height="12" viewBox="-12 -8 24 16" aria-hidden="true"
        className={`chart-image-frame-legend-swatch normal-elite-boxplot-${key}`}>
        <Marker elite={key === 'elite'} />
      </svg>
      {label}
    </li>)}
  </ul>
}

// Keep the same scale across all v1 selections, extending it only for new extremes.
function scoreAxis(rows: readonly StandardizedRow[]) {
  const scores = rows.flatMap(row => [row.normalZ ?? 0, row.eliteZ ?? 0])
  const min = Math.min(-1, ...scores)
  const max = Math.max(1.5, ...scores)
  const { step } = createZeroBasedValueAxis(Math.max(-min, max), 0.5)
  const first = Math.floor(min / step)
  const last = Math.ceil(max / step)
  const ticks = Array.from({ length: last - first + 1 }, (_, i) => (i + first) * step)
  return { ticks, minimum: first * step, maximum: last * step }
}

export function NormalEliteStandardizedChart({ rows, image = false, width, height }: ChartProps) {
  const [ref, containerWidth] = usePlotWidth()
  const w = Math.max(240, width ?? (image ? 928 : containerWidth))
  const compact = w < 520
  const left = compact ? 54 : 84
  const right = w - (compact ? 64 : 142)
  const top = image ? 60 : 43
  const h = height ?? (image ? 384 : top + rows.length * 76 + 28)
  const bottom = h - (image ? 36 : 28)
  const rowHeight = (bottom - top) / Math.max(1, rows.length)
  const { minimum, maximum, ticks } = scoreAxis(rows)
  const x = (value: number) => left + (right - left) * (value - minimum) / (maximum - minimum)
  const sparse = (right - left) / (ticks.length - 1) < 36
  const description = rows.map(row =>
    `${row.label}、通常敵 ${formatZ(row.normalZ)}、エリート ${formatZ(row.eliteZ)}、差 ${formatZ(row.difference)}`
  ).join('。')

  const chart = <svg className={`normal-elite-z-chart${image ? ' is-image' : ''}${compact ? ' is-compact' : ''}`}
    width="100%" height={h} viewBox={`0 0 ${w} ${h}`} role="img"
    aria-label={`Zスコア。差はエリートから通常敵を引いた値。${description}`}>
    <g className="normal-elite-z-axis">
      <text x={3} y={top - 17}>項目</text>
      <text x={(left + right) / 2} y={top - 17} textAnchor="middle">Zスコア</text>
      <text x={w - 3} y={top - 25} textAnchor="end">差</text>
      <text x={w - 3} y={top - 8} textAnchor="end" fontSize="11">エリート − 通常敵</text>
      {ticks.map(value => <g key={value} className={value === 0 ? 'is-zero' : undefined}>
        <line x1={x(value)} x2={x(value)} y1={top} y2={bottom} />
        {(!sparse || Number.isInteger(value)) && <text x={x(value)} y={bottom + 18} textAnchor="middle">
          {tickLabel.format(value).replace('-', '−')}
        </text>}
      </g>)}
      <line x1={0} x2={w} y1={bottom} y2={bottom} />
    </g>
    {rows.map(({ key, label, normalZ, eliteZ, difference }, index) => {
      const y = top + rowHeight * (index + 0.5)
      const a = normalZ === null ? null : x(normalZ)
      const b = eliteZ === null ? null : x(eliteZ)
      const stagger = compact || (a !== null && b !== null && Math.abs(a - b) < 56)
      const baseline = y + (stagger ? 0 : 5)
      return <g key={key}>
        <line x1={0} x2={w} y1={y - rowHeight / 2} y2={y - rowHeight / 2} />
        <text x={3} y={y + 5}>{label}</text>
        {a !== null && b !== null && <line className="normal-elite-z-link" x1={a} x2={b} y1={baseline} y2={baseline} />}
        {groups.map(([group]) => {
          const elite = group === 'elite'
          const position = elite ? b : a
          if (position === null) return null
          return <g key={group} className={`normal-elite-boxplot-${group}`} transform={`translate(${position} ${baseline})`}>
            <Marker elite={elite} />
            <g transform={`translate(0 ${elite && stagger ? 26 : -14})`}>
              <rect x="-1.7em" y="-1em" width="3.4em" height="1.25em" fill="var(--surface)" />
              <text fill="currentColor" textAnchor="middle">{formatZ(elite ? eliteZ : normalZ)}</text>
            </g>
          </g>
        })}
        <text className="normal-elite-z-difference" x={w - 3} y={y + 5} textAnchor="end">{formatZ(difference)}</text>
      </g>
    })}
  </svg>
  return image ? chart : <div ref={ref}>{chart}</div>
}
