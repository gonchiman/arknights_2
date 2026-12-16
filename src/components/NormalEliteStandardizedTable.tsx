import { formatRaw, formatZ, type StandardizedRow } from '../lib/normalEliteStandardized'
import { normalEliteCountLabel } from '../lib/normalEliteStatsTable'
import type { NormalEliteUnit } from '../lib/normalEliteStats'
import './DamageCalculatorTwo.css'
import './NormalEliteStandardizedTable.css'

export const STANDARDIZED_DIFFERENCE = '差 ＝ エリート − 通常敵'
export const STANDARDIZED_ZERO = '0 ＝ 通常敵とエリートの総平均'

export function standardizedCounts(rows: readonly StandardizedRow[], unit: NormalEliteUnit) {
  return (['normalCount', 'eliteCount'] as const).map((key, i) => {
    const label = i === 0 ? '通常敵' : 'エリート'
    const count = rows.every(row => row[key] === rows[0][key]) ? normalEliteCountLabel(rows[0][key], unit)
      : rows.map(row => row.label + ' ' + normalEliteCountLabel(row[key], unit)).join('、')
    return { label, count }
  })
}

export function NormalEliteStandardizedTable({ rows, title, image = false }: {
  rows: readonly StandardizedRow[]
  title: string
  image?: boolean
}) {
  const table = <table className={`damage-two-table normal-elite-standardized-table${image ? ' graph-export-data-table' : ''}`}
    aria-label={title}>
    <colgroup><col /></colgroup>
    <colgroup><col /><col /></colgroup>
    <colgroup><col /><col /><col /></colgroup>
    <thead>
      <tr>
        <th scope="col" rowSpan={2}>項目</th>
        <th scope="colgroup" colSpan={2}>元の値</th>
        <th scope="colgroup" colSpan={3}>Zスコア</th>
      </tr>
      <tr>
        <th scope="col">通常敵</th><th scope="col">エリート</th>
        <th scope="col">通常敵</th><th scope="col">エリート</th><th scope="col">差</th>
      </tr>
    </thead>
    <tbody>{rows.map(row => <tr key={row.key}>
      <th scope="row">{row.label}</th>
      {[formatRaw(row.normalRaw), formatRaw(row.eliteRaw), formatZ(row.normalZ), formatZ(row.eliteZ), formatZ(row.difference)]
        .map((value, i) => <td key={i} data-table-image-number={image || undefined} data-numeric>{value}</td>)}
    </tr>)}</tbody>
  </table>
  return image ? table : <div className="damage-two-table-wrap" tabIndex={0} role="region" aria-label={title}>{table}</div>
}
