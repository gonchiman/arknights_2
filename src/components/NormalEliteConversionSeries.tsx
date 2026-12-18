import {
  formatConversionDifference, formatConversionNumber, formatConversionZ, getConversion, type ConversionSeries,
} from '../lib/normalEliteConversion'
import { conversionFormula, conversionTextColor } from './NormalEliteConversionChart'
import './NormalEliteConversion.css'

export function ConversionFormulas({ series }: { series: readonly ConversionSeries[] }) {
  return <span className="conversion-series-formulas">
    {series.map(({ enemy, label, reference }) =>
      <span key={enemy} style={{ color: conversionTextColor(enemy) }}>
        <b>{label}</b> {conversionFormula(reference)}
      </span>)}
  </span>
}

export function ConversionResults({ series, resistance, image }: {
  series: readonly ConversionSeries[]
  resistance: number
  image?: boolean
}) {
  const points = series.map(({ reference }) => getConversion(reference, resistance))
  return <span className="conversion-series-results">
    {image && <span>術耐性 {resistance}</span>}
    {series.map(({ enemy, label }, index) =>
      <span key={enemy} style={{ color: conversionTextColor(enemy) }}>
        {label} <b>{formatConversionNumber(points[index].defense)}</b>
        {!image && <span>Z {formatConversionZ(points[index].z)}</span>}
      </span>)}
    {series.length === 2 && <span className="conversion-difference">
      {series[1].label} − {series[0].label}
      <b>{formatConversionDifference(points[1].defense - points[0].defense)}</b>
    </span>}
  </span>
}
