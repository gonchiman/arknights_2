import {
  conversionRows, formatConversionNumber, formatConversionZ, type ConversionReference,
} from '../lib/normalEliteConversion'
import './DamageCalculatorTwo.css'
import './NormalEliteConversion.css'

export function NormalEliteConversionTable({ reference, resistance, image = false }: {
  reference: ConversionReference
  resistance: number
  image?: boolean
}) {
  const title = '防御力と術耐性の換算表'
  const table = <table className={`damage-two-table conversion-table${image ? ' graph-export-data-table' : ''}`}
    aria-label={title}>
    <thead><tr>
      <th scope="col">換算防御力</th>
      <th scope="col">術耐性</th>
      <th scope="col">共通のZスコア</th>
    </tr></thead>
    <tbody>{conversionRows(reference, resistance).map(row => {
      const selected = row.resistance === resistance
      return <tr key={row.resistance} className={selected ? 'conversion-input-row' : undefined}>
        <td data-table-image-number={image || undefined} data-numeric>{formatConversionNumber(row.defense)}</td>
        <th scope="row" data-table-image-number={image || undefined} data-numeric>
          {selected && <span className="visually-hidden">入力値 </span>}{row.resistance}
        </th>
        <td data-table-image-number={image || undefined} data-numeric>{formatConversionZ(row.z)}</td>
      </tr>
    })}</tbody>
  </table>
  return image ? table : <div className="damage-two-table-wrap" tabIndex={0} role="region" aria-label={title}>{table}</div>
}
