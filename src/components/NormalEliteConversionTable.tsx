import {
  conversionResistances, formatConversionDifference, formatConversionNumber, formatConversionZ,
  getConversion, type ConversionSeries,
} from '../lib/normalEliteConversion'
import './DamageCalculatorTwo.css'
import './NormalEliteConversion.css'
import './NormalEliteConversionTable.css'

function ComparisonHeading({ series }: { series: readonly ConversionSeries[] }) {
  const paired = series.length === 2
  const columns = series.map(({ enemy }) => <col key={enemy} />)
  const labels = series.map(({ enemy, label }) => <th key={enemy} scope="col">{label}</th>)
  return <>
    <colgroup>{columns}{paired && <col />}</colgroup>
    <colgroup><col /></colgroup>
    <colgroup>{columns}</colgroup>
    <thead>
      <tr>
        <th scope="colgroup" colSpan={series.length + (paired ? 1 : 0)}>換算防御力</th>
        <th scope="col" rowSpan={2}>術耐性</th>
        <th scope="colgroup" colSpan={series.length}>Zスコア</th>
      </tr>
      <tr>
        {labels}
        {paired && <th scope="col">差（{series[1].label} − {series[0].label}）</th>}
        {labels}
      </tr>
    </thead>
  </>
}

export function NormalEliteConversionTable({ series, resistance, image = false }: {
  series: readonly ConversionSeries[]
  resistance: number
  image?: boolean
}) {
  if (!series.length) return null
  const compare = series.length > 1
  const title = (compare ? series.map(item => item.label).join('・') + '別の' : '') + '防御力と術耐性の換算表'
  const comparisonClass = compare ? ' conversion-comparison-table' : ''
  const numeric = { 'data-table-image-number': image || undefined, 'data-numeric': true }
  const table = <table className={`damage-two-table conversion-table${comparisonClass}${image ? ' graph-export-data-table' : ''}`}
    aria-label={title}>
    {compare ? <ComparisonHeading series={series} /> : <thead><tr>
      <th scope="col">換算防御力</th>
      <th scope="col">術耐性</th>
      <th scope="col">共通のZスコア</th>
    </tr></thead>}
    <tbody>{conversionResistances(resistance).map(value => {
      const points = series.map(({ enemy, reference }) => ({ enemy, ...getConversion(reference, value) }))
      const selected = value === resistance
      return <tr key={value} className={selected ? 'conversion-input-row' : undefined}>
        {points.map(({ enemy, defense }) => <td key={enemy} {...numeric}>{formatConversionNumber(defense)}</td>)}
        {points.length === 2 && <td {...numeric}>{formatConversionDifference(points[1].defense - points[0].defense)}</td>}
        <th scope="row" {...numeric}>
          {selected && <span className="visually-hidden">入力値 </span>}{value}
        </th>
        {points.map(({ enemy, z }) => <td key={enemy} {...numeric}>{formatConversionZ(z)}</td>)}
      </tr>
    })}</tbody>
  </table>
  return image ? table : <div className="damage-two-table-wrap" tabIndex={0} role="region" aria-label={title}>{table}</div>
}
