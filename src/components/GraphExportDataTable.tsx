import { DAMAGE_THREE_STATISTIC_COLORS } from '../lib/damageThreeAdvantageChart'
import type { GraphExportEnemyDamageTotalsTableDocument, GraphExportNormalEliteStatsDocument } from '../lib/graphExportDraft'
import { VOTE_EXPORT_ASPECT, VOTE_EXPORT_WIDTH } from './GraphExportVoteTable'
import { prepareComparisonTableImage } from './prepareComparisonTableImage'
import './DamageCalculatorTwo.css'
import './PhysicalArtsEnemyDamageTotals.css'

export type DataTableDocument = GraphExportEnemyDamageTotalsTableDocument | GraphExportNormalEliteStatsDocument

export function prepareDataTableImage(document: DataTableDocument) {
  const { title, table: { columns, rows, rangeLabel }, conditions } = document
  const footerConditions = document.kind === 'enemy-damage-totals-table' ? document.footerConditions ?? [] : []
  const table = <table className="damage-two-table graph-export-data-table" aria-label={title}>
    <colgroup>{columns.map((_, index) => <col key={index} />)}</colgroup>
    <thead><tr>{columns.map((column, index) => <th key={index} scope="col" data-numeric={column.numeric || undefined}>
      {column.swatch && <span className="physical-arts-damage-totals-swatch" aria-hidden="true"
        style={{ backgroundColor: DAMAGE_THREE_STATISTIC_COLORS[column.swatch] }} />}
      {column.label}
    </th>)}</tr></thead>
    <tbody>{rows.map((row, rowIndex) => <tr key={rowIndex}>
      {row.map((cell, column) => column === 0
        ? <th key={column} scope="row">{cell}</th>
        : <td key={column} data-table-image-number={columns[column].numeric || undefined}
          data-numeric={columns[column].numeric || undefined}>{cell}</td>)}
    </tr>)}</tbody>
  </table>
  return prepareComparisonTableImage({
    title,
    titleContent: rangeLabel ? <>{title}<div className="graph-export-enemy-damage-totals-range">{rangeLabel}</div></> : undefined,
    conditions: [...conditions, ...footerConditions],
    filenameConditions: [...(rangeLabel ? [rangeLabel] : []), ...conditions, ...footerConditions],
    table,
  }, VOTE_EXPORT_ASPECT, VOTE_EXPORT_WIDTH)
}
