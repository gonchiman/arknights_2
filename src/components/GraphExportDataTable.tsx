import { DAMAGE_THREE_STATISTIC_COLORS } from '../lib/damageThreeAdvantageChart'
import type { GraphExportDocument, GraphExportTableImageSource } from '../lib/graphExportDraft'
import { VOTE_PAGE_SIZE } from '../lib/damageThreeVoteList'
import { pageLabel, VOTE_EXPORT_ASPECT, VOTE_EXPORT_WIDTH } from './GraphExportVoteTable'
import { prepareComparisonTableImage } from './prepareComparisonTableImage'
import './DamageCalculatorTwo.css'
import './PhysicalArtsEnemyDamageTotals.css'

export type DataTableDocument = Extract<GraphExportDocument, { table: GraphExportTableImageSource }>

export function isDataTableDocument(document: GraphExportDocument): document is DataTableDocument {
  return document.kind === 'enemy-damage-totals-table' || document.kind === 'normal-elite-stats'
    || document.kind === 'gg-s3-distribution' || document.kind === 'dc3-table'
}

export function prepareDataTableImage(document: DataTableDocument, range = '0') {
  const { title, table: { columns, rows: allRows }, conditions } = document
  const paged = document.kind === 'dc3-table' && allRows.length > VOTE_PAGE_SIZE
  const page = Number(range)
  const rows = paged ? allRows.slice(page * VOTE_PAGE_SIZE, (page + 1) * VOTE_PAGE_SIZE) : allRows
  const rangeLabel = paged ? pageLabel(page, allRows.length) : document.table.rangeLabel
  const footerConditions = document.kind === 'enemy-damage-totals-table' ? document.footerConditions ?? [] : []
  const table = <table className="damage-two-table graph-export-data-table" aria-label={title}>
    <colgroup>{columns.map((_, index) => <col key={index} />)}</colgroup>
    <thead><tr>{columns.map((column, index) => <th key={index} scope="col" data-numeric={column.numeric || undefined}>
      {column.swatch && <span className="physical-arts-damage-totals-swatch" aria-hidden="true"
        style={{ backgroundColor: DAMAGE_THREE_STATISTIC_COLORS[column.swatch] }} />}
      {column.label}
    </th>)}</tr></thead>
    <tbody>{rows.map((row, rowIndex) => <tr key={rowIndex}>
      {row.map((cell, column) => {
        const Cell = column === 0 ? 'th' : 'td'
        const numeric = columns[column].numeric || undefined
        return <Cell key={column} scope={column === 0 ? 'row' : undefined}
          data-table-image-number={numeric} data-numeric={numeric}>{cell}</Cell>
      })}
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
