import { createZeroBasedValueAxis } from '../lib/chartValueAxis'
import { formatConversionNumber as fmt, getConversion } from '../lib/normalEliteConversion'
import type { ConversionEnemy, ConversionReference, ConversionSeries } from '../lib/normalEliteConversion'
import { usePlotWidth } from './usePlotWidth'
import './ChartImageFrame.css'
import './NormalEliteConversion.css'

const lineStyles = {
  normal: { color: 'var(--enemy-level-normal)', dash: 'none' },
  elite: { color: 'var(--enemy-level-elite)', dash: '9 4' },
  both: { color: 'var(--enemy-level-combined)', dash: 'none' },
  all: { color: 'var(--enemy-level-all)', dash: '2 5' },
}

export function conversionLineStyle(enemy: ConversionEnemy): { color: string; dash: string } {
  return lineStyles[enemy]
}

export function conversionTextColor(enemy: ConversionEnemy) {
  const { color } = conversionLineStyle(enemy)
  return enemy === 'elite' || enemy === 'normal' ? `color-mix(in srgb, ${color} 76%, var(--text))` : color
}

export function conversionFormula(reference: ConversionReference) {
  const { slope, intercept } = getConversion(reference, 0)
  return <>防御力 ≈ <span className="conversion-slope">{fmt(slope, 4)}</span> × 術耐性 {intercept < 0 ? '−' : '＋'} {fmt(Math.abs(intercept))}</>
}

function MeanMark({ size, fill }: { size: number; fill: string }) {
  return <path d={`M0 ${-size} L${size} 0 L0 ${size} L${-size} 0 Z`} fill={fill} />
}

export const DEFAULT_CONVERSION_VISIBILITY = { input: true, mean: true }
export type ConversionVisibility = typeof DEFAULT_CONVERSION_VISIBILITY

interface SeriesProps {
  series: readonly ConversionSeries[]
  visibility?: ConversionVisibility
}

export function NormalEliteConversionLegend({ series, visibility = DEFAULT_CONVERSION_VISIBILITY }: SeriesProps) {
  if (!series.length) return null
  const markerColor = series.length === 1 ? conversionLineStyle(series[0].enemy).color : 'currentColor'
  return <ul className="chart-image-frame-legend-list conversion-legend" aria-label="換算グラフの凡例">
    {series.map(({ enemy, label }) => {
      const { color, dash } = conversionLineStyle(enemy)
      return <li key={enemy} className="chart-image-frame-legend-item">
        <svg className="chart-image-frame-legend-swatch" width="18" height="12" aria-hidden="true">
          <line x1="0" x2="18" y1="6" y2="6" stroke={color} strokeDasharray={dash} strokeWidth="2" />
        </svg>
        {label}
      </li>
    })}
    {visibility.input && <li className="chart-image-frame-legend-item">
      <svg className="chart-image-frame-legend-swatch" width="18" height="12" viewBox="-9 -6 18 12" aria-hidden="true">
        <circle r="4.5" fill={markerColor} />
      </svg>
      入力値
    </li>}
    {visibility.mean && <li className="chart-image-frame-legend-item">
      <svg className="chart-image-frame-legend-swatch" width="18" height="12" viewBox="-9 -6 18 12" aria-hidden="true">
        <MeanMark size={5} fill={markerColor} />
      </svg>
      平均値（Z＝0）
    </li>}
  </ul>
}

function conversionLine(item: ConversionSeries, resistance: number) {
  const { defense, intercept } = getConversion(item.reference, resistance)
  const end = getConversion(item.reference, 100).defense
  return { ...item, ...conversionLineStyle(item.enemy), defense, intercept, end }
}

interface Props extends SeriesProps {
  resistance: number
  image?: boolean
  width?: number
  height?: number
}

export function NormalEliteConversionChart({
  series, resistance, visibility = DEFAULT_CONVERSION_VISIBILITY, image = false, width, height,
}: Props) {
  const [ref, containerWidth] = usePlotWidth()
  if (!series.length) return null
  const w = Math.max(240, width ?? (image ? 928 : containerWidth))
  const compact = w < 500
  const h = height ?? (image ? 384 : compact ? 278 : 315)
  const left = compact ? 43 : 58
  const right = w - (compact ? 14 : 22)
  const top = 30
  const bottom = h - (image ? 30 : compact ? 44 : 48)
  const lines = series.map(item => conversionLine(item, resistance))
  const single = lines.length === 1
  // Use one scale across all v12 scopes and selections, extending it for future extremes.
  const minimum = Math.min(-500, ...lines.map(line => line.intercept))
  const maximum = Math.max(3000, ...lines.map(line => line.end))
  const { step } = createZeroBasedValueAxis(Math.max(-minimum, maximum) / 2, 500)
  const low = Math.floor(minimum / step)
  const high = Math.ceil(maximum / step)
  const yTicks = Array.from({ length: high - low + 1 }, (_, i) => (i + low) * step)
  const xStep = w > 475 ? 10 : w > 300 ? 20 : 25
  const xTicks = Array.from({ length: 100 / xStep + 1 }, (_, i) => i * xStep)
  const x = (v: number) => left + v / 100 * (right - left)
  const y = (v: number) => bottom - (v / step - low) / (high - low) * (bottom - top)
  const px = x(resistance)
  const { defense, intercept, end, color } = lines[0]
  const py = y(defense)
  const showTick = visibility.input && !single
  const overlap = lines.some(line => line.enemy === 'both') && lines.some(line => line.enemy === 'all')
  const probe = `${resistance} → ${fmt(defense)}`
  const fontSize = image ? 15 : 12
  const labelWidth = Math.ceil(probe.length * fontSize * 0.62) + 10
  // Near the left edge move the label above the rising line, including on narrow screens.
  const labelX = Math.max(left + 5 + labelWidth / 2, px - 7 - labelWidth / 2)
  const rise = (y(intercept) - y(end)) / (right - left)
  const labelY = Math.max(top, py - fontSize - 7 - Math.max(0, labelX + labelWidth / 2 - px) * rise)
  const needsLeader = py - labelY > fontSize + 20
  const description = [
    '横軸は術耐性、縦軸は同じZスコアになる防御力。',
    ...lines.flatMap(({ label, reference, defense }) => [
      `${label}の換算直線。`,
      visibility.input && `術耐性${resistance}は防御力${fmt(defense)}に対応。`,
      visibility.mean && `平均値は術耐性${fmt(reference.resistanceMean)}、防御力${fmt(reference.defenseMean)}。`,
    ]),
    '防御力0未満は理論値。',
  ].filter(Boolean).join('')
  const chart = <svg className="conversion-plot" width="100%" height={h} viewBox={`0 0 ${w} ${h}`}
    role="img" aria-label={description}
    fill="var(--text-soft)" fontSize={compact ? 11 : 12}>
    <text x={left} y={14} fontWeight={600}>換算防御力</text>
    <rect x={left} y={y(0)} width={right - left} height={bottom - y(0)} fill="#f3f4f5" />
    {yTicks.map(value => <g key={value}>
      <line x1={left} x2={right} y1={y(value)} y2={y(value)} stroke={value === 0 ? '#777' : 'var(--border)'} />
      <text x={left - 7} y={y(value)} dy=".35em" textAnchor="end">{fmt(value, 0)}</text>
    </g>)}
    {xTicks.map(value => <g key={value}>
      <line x1={x(value)} x2={x(value)} y1={top} y2={bottom} stroke="var(--border)" strokeWidth={0.7} />
      {(!showTick || Math.abs(x(value) - px) > 25) &&
        <text x={x(value)} y={bottom + 18} textAnchor="middle">{value}</text>}
    </g>)}
    {showTick && <text x={px} y={bottom + 18} textAnchor="middle" fontWeight={700} fill="var(--text)">{resistance}</text>}
    {!image && <text x={(right + left) / 2} y={h - 5} fontWeight={600} textAnchor="middle">術耐性</text>}
    {visibility.input && <path d={single ? `M${left} ${py}H${px}V${bottom}` : `M${px} ${top}V${bottom}`}
      fill="none" stroke={single ? color : 'var(--text-soft)'} strokeDasharray="3 4" strokeWidth={1.2} />}
    {lines.map(({ enemy, intercept, end, color, dash }) => {
      const endpoints = { x1: left, y1: y(intercept), x2: right, y2: y(end) }
      return <g key={enemy}>
        {overlap && enemy === 'all' && <line {...endpoints} stroke="var(--surface)" strokeWidth={4.5}
          strokeDasharray="3 4" strokeDashoffset={0.5} />}
        <line data-enemy={enemy} {...endpoints} stroke={color} strokeWidth={2.8} strokeDasharray={dash} />
      </g>
    })}
    <g transform={`translate(${right - 6} ${(y(0) + bottom) / 2})`}>
      <rect x="-11em" y="-.75em" width="11.25em" height="1.5em" fill="#f3f4f5" />
      <text dy=".35em" textAnchor="end">防御力 0 未満（理論値）</text>
    </g>
    {visibility.mean && lines.map(({ enemy, reference, color }) =>
      <g key={enemy} transform={`translate(${x(reference.resistanceMean)} ${y(reference.defenseMean)})`}
        stroke="var(--surface)">
        <MeanMark size={overlap && enemy === 'both' ? 10 : overlap && enemy === 'all' ? 5 : 8} fill={color} />
      </g>)}
    {visibility.input && lines.map(({ enemy, defense, color }, index) => {
      // Nest nearby markers without moving their centers, especially for 合算 and 全敵.
      const nearby = lines.slice(index + 1).filter(next => Math.abs(y(next.defense) - y(defense)) < 6).length
      const radius = nearby ? 4.7 + 2 * nearby : overlap && enemy === 'all' ? 3 : 4.7
      return <circle key={enemy} cx={px} cy={y(defense)} r={radius}
        fill={color} stroke="var(--surface)" strokeWidth={1.3} />
    })}
    {visibility.input && single && <>
      {needsLeader && <line x1={px} y1={py} x2={Math.max(left + 12, px)} y2={labelY + fontSize / 2 + 3} stroke={color} />}
      <rect x={labelX - labelWidth / 2} y={labelY - fontSize / 2 - 3} width={labelWidth} height={fontSize + 6}
        fill="var(--surface)" />
      <text x={labelX} y={labelY} dy=".35em" textAnchor="middle" fontSize={fontSize} fill={conversionTextColor(lines[0].enemy)} fontWeight={700}>{probe}</text>
    </>}
  </svg>
  return image ? chart : <div ref={ref}>{chart}</div>
}
