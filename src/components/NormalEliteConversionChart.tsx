import { createZeroBasedValueAxis } from '../lib/chartValueAxis'
import { formatConversionNumber as fmt, getConversion, type ConversionReference } from '../lib/normalEliteConversion'
import { usePlotWidth } from './usePlotWidth'
import './ChartImageFrame.css'
import './NormalEliteConversion.css'

export function conversionFormula(reference: ConversionReference) {
  const { slope, intercept } = getConversion(reference, 0)
  return <>防御力 ≈ <span className="conversion-slope">{fmt(slope, 4)}</span> × 術耐性 {intercept < 0 ? '−' : '＋'} {fmt(Math.abs(intercept))}</>
}

function MeanMark({ size }: { size: number }) {
  return <path d={`M0 ${-size} L${size} 0 L0 ${size} L${-size} 0 Z`} fill="#a54d19" />
}

export const DEFAULT_CONVERSION_VISIBILITY = { input: true, mean: true }
export type ConversionVisibility = typeof DEFAULT_CONVERSION_VISIBILITY

export function NormalEliteConversionLegend({ visibility = DEFAULT_CONVERSION_VISIBILITY }: { visibility?: ConversionVisibility }) {
  if (!visibility.input && !visibility.mean) return null
  return <ul className="chart-image-frame-legend-list conversion-legend" aria-label="換算グラフの凡例">
    {visibility.input && <li className="chart-image-frame-legend-item">
      <svg className="chart-image-frame-legend-swatch" width="18" height="12" viewBox="-9 -6 18 12" aria-hidden="true">
        <circle r="4.5" fill="#17678b" />
      </svg>
      入力値
    </li>}
    {visibility.mean && <li className="chart-image-frame-legend-item">
      <svg className="chart-image-frame-legend-swatch" width="18" height="12" viewBox="-9 -6 18 12" aria-hidden="true">
        <MeanMark size={5} />
      </svg>
      平均値（Z＝0）
    </li>}
  </ul>
}

interface Props {
  reference: ConversionReference
  resistance: number
  visibility?: ConversionVisibility
  image?: boolean
  width?: number
  height?: number
}

export function NormalEliteConversionChart({
  reference, resistance, visibility = DEFAULT_CONVERSION_VISIBILITY, image = false, width, height,
}: Props) {
  const [ref, containerWidth] = usePlotWidth()
  const w = Math.max(240, width ?? (image ? 928 : containerWidth))
  const compact = w < 500
  const h = height ?? (image ? 384 : compact ? 278 : 315)
  const left = compact ? 43 : 58
  const right = w - (compact ? 14 : 22)
  const top = 30
  const bottom = h - (image ? 30 : compact ? 44 : 48)
  const { defense, intercept, zero } = getConversion(reference, resistance)
  const end = getConversion(reference, 100).defense
  // Keep the theoretical negative segment in the same linear coordinate space.
  const { step } = createZeroBasedValueAxis(Math.max(Math.abs(intercept), end) / 2, 500)
  const low = Math.min(0, Math.floor(intercept / step))
  const high = Math.max(1, Math.ceil((end + step * 0.13) / step))
  const yTicks = Array.from({ length: high - low + 1 }, (_, i) => (i + low) * step)
  const x = (v: number) => left + v / 100 * (right - left)
  const y = (v: number) => bottom - (v / step - low) / (high - low) * (bottom - top)
  const px = x(resistance)
  const py = y(defense)
  const start = Math.max(0, Math.min(100, zero))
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
    visibility.input && `術耐性${resistance}は防御力${fmt(defense)}に対応。`,
    visibility.mean && `平均値は術耐性${fmt(reference.resistanceMean)}、防御力${fmt(reference.defenseMean)}。`,
    start > 0 && '破線は防御力0未満の理論値。',
  ].filter(Boolean).join('')
  const chart = <svg className="conversion-plot" width="100%" height={h} viewBox={`0 0 ${w} ${h}`}
    role="img" aria-label={description}
    fill="var(--text-soft)" fontSize={compact ? 11 : 12}>
    <text x={left} y={14} fontWeight={600}>換算防御力</text>
    {low < 0 && <rect x={left} y={y(0)} width={right - left} height={bottom - y(0)} fill="#f3f4f5" />}
    {yTicks.map(value => <g key={value}>
      <line x1={left} x2={right} y1={y(value)} y2={y(value)} stroke={value === 0 ? '#777' : 'var(--border)'} />
      <text x={left - 7} y={y(value)} dy=".35em" textAnchor="end">{fmt(value, 0)}</text>
    </g>)}
    {Array.from({ length: compact ? 6 : 11 }, (_, i) => i * (compact ? 20 : 10)).map(value =>
      <g key={value}>
        <line x1={x(value)} x2={x(value)} y1={top} y2={bottom} stroke="var(--border)" strokeWidth={0.7} />
        <text x={x(value)} y={bottom + 18} textAnchor="middle">{value}</text>
      </g>)}
    {!image && <text x={(right + left) / 2} y={h - 5} fontWeight={600} textAnchor="middle">術耐性</text>}
    <g stroke="#17678b" fill="none">
      {start > 0 && <line x1={left} y1={y(intercept)} x2={x(start)} y2={y(0)} strokeWidth={2.2} strokeDasharray="5 4" />}
      <line x1={x(start)} y1={y(Math.max(intercept, 0))} x2={right} y2={y(end)} strokeWidth={2.5} />
      {visibility.input && <>
        <path d={`M${left} ${py}H${px}V${bottom}`} strokeDasharray="4 3" />
        {needsLeader && <line x1={px} y1={py} x2={Math.max(left + 12, px)} y2={labelY + fontSize / 2 + 3} />}
      </>}
    </g>
    {low < 0 && <g transform={`translate(${right - 6} ${(y(0) + bottom) / 2})`}>
      <rect x="-11em" y="-.75em" width="11.25em" height="1.5em" fill="#f3f4f5" />
      <text dy=".35em" textAnchor="end">防御力 0 未満（理論値）</text>
    </g>}
    {visibility.mean && <g transform={`translate(${x(reference.resistanceMean)} ${y(reference.defenseMean)})`}><MeanMark size={7} /></g>}
    {visibility.input && <>
      <circle cx={px} cy={py} r={5} fill="#17678b" />
      <rect x={labelX - labelWidth / 2} y={labelY - fontSize / 2 - 3} width={labelWidth} height={fontSize + 6}
        fill="var(--surface)" />
      <text x={labelX} y={labelY} dy=".35em" textAnchor="middle" fontSize={fontSize} fill="#17678b" fontWeight={700}>{probe}</text>
    </>}
  </svg>
  return image ? chart : <div ref={ref}>{chart}</div>
}
