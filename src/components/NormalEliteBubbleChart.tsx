import {
  bubbleMaxDefense, bubbleRadius, visibleBubbleGroups, type BubbleData, type BubbleGroup, type BubblePoint, type BubbleSelection,
} from '../lib/normalEliteBubbles'
import { getConversion } from '../lib/normalEliteConversion'
import { normalEliteCountLabel } from '../lib/normalEliteStatsTable'
import { usePlotWidth } from './usePlotWidth'
import './ChartImageFrame.css'
import './NormalEliteBubbleChart.css'

export const BUBBLES_COMPOSITION = 'バブルチャート'
const TEN_PERCENT_RADIUS = 14
const PANEL_GAP = 16
const MIN_PANEL_WIDTH = 216
const number = new Intl.NumberFormat('ja-JP')
const count = (value: number) => normalEliteCountLabel(value, 'SPAWNS')
const percent = (part: number, total: number, digits: number) => (100 * part / total).toFixed(digits) + '%'
export const bubblePairLabel = ({ defense, resistance }: NonNullable<BubbleSelection['focus']>) =>
  `防御力 ${number.format(defense)}・術耐性 ${resistance}`

type ChartProps = {
  data: BubbleData
  selection: BubbleSelection
  image?: boolean
  width?: number
  height?: number
}

export function BubbleLegend({ image = false }: { image?: boolean }) {
  return <ul className={`chart-image-frame-legend-list bubble-legend${image ? ' is-image' : ''}`} aria-label="凡例">
    <li>円の面積　各区分内の出現割合</li>
    <li className="bubble-scale">
      {[1, 5, 10].map(value => {
        const radius = bubbleRadius(value / 100, TEN_PERCENT_RADIUS)
        const center = Math.ceil(radius) + 1
        return <span className="chart-image-frame-legend-item" key={value}>
          <svg width={2 * center} height={2 * center} aria-hidden="true">
            <circle cx={center} cy={center} r={radius} fill="currentColor" opacity={0.6} />
          </svg>{value}%
        </span>
      })}
    </li>
    <li className="chart-image-frame-legend-item">
      <svg width="18" height="12" aria-hidden="true">
        <path d="M0 6H18" className="bubble-reference" />
      </svg>
      全敵基準で防御力と術耐性のZスコアが等しい線
    </li>
  </ul>
}

function FocusMark({ x, y, radius }: { x: number; y: number; radius: number }) {
  const s = radius + 3
  return <g transform={`translate(${x} ${y})`}>
    {radius > 0 && <circle r={radius} fill="currentColor" />}
    {['1 1', '-1 1', '1 -1', '-1 -1'].map(scale =>
      <path key={scale} transform={`scale(${scale})`} d={`M${s - 3} ${s}h3v-3`}
        stroke="var(--text)" strokeWidth={1.2} fill="none" />)}
  </g>
}

function BubblePlot({ group, name, points, total, focused, reference, maxDefense, width, height, image }: {
  group: BubbleGroup
  name: string
  points: BubblePoint[]
  total: number
  focused?: BubblePoint
  reference: BubbleData['reference']
  maxDefense: number
  width: number
  height: number
  image: boolean
}) {
  const compact = width < 370
  const left = compact ? 53 : 60
  const right = width - 19
  const top = 27
  const bottom = height - (image ? 38 : 61)
  const x = (resistance: number) => left + resistance / 100 * (right - left)
  const y = (defense: number) => bottom - defense / maxDefense * (bottom - top)
  const steps = maxDefense === 500 ? 5 : 8
  const { zero, slope } = getConversion(reference, 0)
  const start = Math.max(0, zero)
  const end = Math.min(100, zero + maxDefense / slope)
  const radius = (point: BubblePoint) => bubbleRadius(point[group] / total, TEN_PERCENT_RADIUS)
  return <svg className="bubble-plot" width={width} height={height} role="img"
    aria-label={`${name}の出現割合、横軸は術耐性0～100、縦軸は防御力0～${number.format(maxDefense)}、${points.length}通り`}>
    <g className="bubble-grid">
      <text x={1} y={13} className="bubble-axis">防御力</text>
      {Array.from({ length: steps + 1 }, (_, i) => {
        const tick = i * maxDefense / steps
        return <g key={i}>
          <line x1={left} x2={right} y1={y(tick)} y2={y(tick)} />
          <text x={left - 19} y={y(tick)} dy=".35em" textAnchor="end">{number.format(tick)}</text>
        </g>
      })}
      {Array.from({ length: 11 }, (_, i) => i * 10).map(tick =>
        <g key={tick}>
          <line x1={x(tick)} x2={x(tick)} y1={top} y2={bottom} />
          {(!compact || tick % 20 === 0) &&
            <text x={x(tick)} y={bottom + 30} textAnchor="middle">{tick}</text>}
        </g>)}
      {!image && <text x={(left + right) / 2} y={height - 5} textAnchor="middle" className="bubble-axis">術耐性</text>}
    </g>
    {start < end && <line className="bubble-reference"
      x1={x(start)} y1={y((start - zero) * slope)} x2={x(end)} y2={y((end - zero) * slope)} />}
    {focused && <path stroke="currentColor" strokeDasharray="2 3" opacity={0.55}
      d={`M${left} ${y(focused.defense)}H${right} M${x(focused.resistance)} ${top}V${bottom}`} />}
    {points.map(point => point !== focused && <circle key={`${point.defense}-${point.resistance}`}
      cx={x(point.resistance)} cy={y(point.defense)} r={radius(point)} fill="currentColor" opacity={0.6} />)}
    {focused && <FocusMark x={x(focused.resistance)} y={y(focused.defense)} radius={radius(focused)} />}
  </svg>
}

export function NormalEliteBubbleChart({ data, selection, image = false, width, height }: ChartProps) {
  const [ref, measured] = usePlotWidth()
  const selected = visibleBubbleGroups(selection.groups)
  const w = width ?? (image ? 928 : measured)
  const space = w - PANEL_GAP * (selected.length - 1)
  const stacked = !image && space < MIN_PANEL_WIDTH * selected.length
  const panelWidth = Math.floor(stacked ? w : space / selected.length)
  const plotHeight = image ? (height ?? 380) - 88 : panelWidth < 370 ? 320 : 380
  const maxDefense = bubbleMaxDefense(data, selection.limit)
  const visible = data.points.filter(point => point.defense <= maxDefense)
  const { focus } = selection
  const focused = focus ? visible.find(p => p.defense === focus.defense && p.resistance === focus.resistance) : undefined
  const groups = selected.map(([group, name]) => {
    // A smaller axis window clips points, but each group keeps its full denominator.
    const total = data.points.reduce((sum, p) => sum + p[group], 0)
    const points = visible.filter(p => p[group] > 0).sort((a, b) => b[group] - a[group])
    const shown = points.reduce((sum, p) => sum + p[group], 0)
    return { group, name, points, total, shown }
  })
  return <div ref={image ? undefined : ref} className={`normal-elite-bubbles${image ? ' is-image' : ''}`}>
    {!image && <BubbleLegend />}
    <div className="bubble-panels" style={{ gap: PANEL_GAP, gridTemplateColumns: stacked ? '1fr' : `repeat(${selected.length}, minmax(0, 1fr))` }}>
      {groups.map(({ group, name, points, total, shown }) =>
        <section key={group} aria-label={name} className={`bubble-panel enemy-level-${group}`}>
          <div className="bubble-heading"><h3>{name}</h3><span>全{count(total)}</span></div>
          <div className="bubble-focus" aria-live="polite" aria-atomic="true">
            {focused ? <>
              <span>{bubblePairLabel(focused)}</span>
              <strong>{count(focused[group])}</strong>
              <span>{percent(focused[group], total, 2)}</span>
            </> : <>
              <span>表示中</span><strong>{count(shown)}</strong><span>{points.length}通り</span>
            </>}
          </div>
          <BubblePlot {...{ group, name, points, total, focused, maxDefense, image }}
            width={panelWidth} height={plotHeight} reference={data.reference} />
        </section>)}
    </div>
    <div className="bubble-coverage">
      <span>表示範囲に含まれる出現割合</span>
      {groups.map(({ name, total, shown }) => <span key={name}>{name} {percent(shown, total, 1)}</span>)}
    </div>
  </div>
}
