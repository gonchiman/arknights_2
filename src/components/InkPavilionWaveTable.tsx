import type { GraphExportInkPavilionDocument } from '../lib/graphExportDraft'
import { inkPavilion } from '../lib/inkPavilion'
import { inkPavilionWaveFragments } from '../lib/inkPavilionWaves'
import type { ComparisonTableImageSnapshot } from './ComparisonTableImageDialog'
import { INK_PAVILION_CONDITION } from './InkPavilionEnemyImage'
import './MapDatabase.css'
import './InkPavilionPage.css'

const fragments = inkPavilionWaveFragments
export const INK_PAVILION_WAVE_LABEL = `ウェーブ ${fragments[0].waveNumber}`
const TABLE_LABEL = `${INK_PAVILION_WAVE_LABEL}の区間別出現数`
const numberFormat = new Intl.NumberFormat('ja-JP')
const columns = fragments.map(fragment => ({
  label: `区間 ${fragment.fragmentNumber}`,
  total: fragment.spawnCount,
  counts: new Map(fragment.enemies.map(({ id, count }) => [id, count])),
}))
const rows = inkPavilion.detail.enemies.map(({ id }) => {
  const counts = columns.map(column => column.counts.get(id) ?? 0)
  return {
    id,
    name: inkPavilion.index.enemies[id]?.name ?? id,
    counts,
    total: counts.reduce((sum, count) => sum + count, 0),
  }
})
const totals = columns.map(column => column.total)
const grandTotal = totals.reduce((sum, count) => sum + count, 0)

export function InkPavilionWaveTable({ forImage = false }: { forImage?: boolean }) {
  const numberCell = (value: number, index: number) =>
    <td key={index} className="map-numeric" data-table-image-number={forImage || undefined}>{numberFormat.format(value)}</td>

  const table = <table className="map-enemy-table ink-pavilion-wave-table" aria-label={TABLE_LABEL}>
    <colgroup>
      <col className="ink-pavilion-wave-enemy-column" />
      {columns.map(column => <col key={column.label} />)}
      <col />
    </colgroup>
    <thead><tr>
      <th scope="col">敵名</th>
      {columns.map(column => <th key={column.label} scope="col" className="map-numeric">{column.label}</th>)}
      <th scope="col" className="map-numeric">合計</th>
    </tr></thead>
    <tbody>{rows.map(row => <tr key={row.id}>
      <th scope="row">{row.name}</th>
      {[...row.counts, row.total].map(numberCell)}
    </tr>)}</tbody>
    <tfoot><tr>
      <th scope="row">合計</th>
      {[...totals, grandTotal].map(numberCell)}
    </tr></tfoot>
  </table>

  return forImage ? table : <div className="map-table-scroll" role="region" aria-label={TABLE_LABEL} tabIndex={0}>{table}</div>
}

export function createInkPavilionWaveImage(document: GraphExportInkPavilionDocument): ComparisonTableImageSnapshot {
  return {
    title: document.title,
    conditions: document.conditions,
    filenameConditions: [INK_PAVILION_WAVE_LABEL, INK_PAVILION_CONDITION, `v${document.dataVersion}`],
    table: <div className="map-database-page ink-pavilion-image-tables"><InkPavilionWaveTable forImage /></div>,
  }
}
