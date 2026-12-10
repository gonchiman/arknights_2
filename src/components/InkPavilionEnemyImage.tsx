import type { GraphExportInkPavilionDocument } from '../lib/graphExportDraft'
import { inkPavilion } from '../lib/inkPavilion'
import type { ComparisonTableImageSnapshot } from './ComparisonTableImageDialog'
import { MapEnemyTable } from './MapInformation'
import './MapDatabase.css'
import './InkPavilionPage.css'

const { detail, index, conditionalEnemies } = inkPavilion
const normalTotal = detail.enemies.reduce((sum, enemy) => sum + (enemy.count ?? 0), 0)
export const INK_PAVILION_CONDITION = '指標なし'
export const INK_PAVILION_ENEMY_SUMMARY = `通常出現 ${detail.enemies.length}種・${normalTotal}体`
export const INK_PAVILION_CONDITIONAL_TITLE = '条件付き出現'

export function InkPavilionConditionalEnemyTable() {
  return <table className="map-enemy-table ink-pavilion-conditional-table" aria-label={INK_PAVILION_CONDITIONAL_TITLE}>
    <thead><tr><th scope="col">敵名</th><th scope="col">出現条件</th></tr></thead>
    <tbody>{conditionalEnemies.map(enemy => <tr key={enemy.id}>
      <th scope="row">{enemy.name}</th><td>{enemy.condition}</td>
    </tr>)}</tbody>
  </table>
}

export function createInkPavilionEnemyImage(document: GraphExportInkPavilionDocument): ComparisonTableImageSnapshot {
  const { includeConditional, title, conditions, dataVersion } = document
  return {
    title,
    conditions,
    filenameConditions: [INK_PAVILION_CONDITION, `v${dataVersion}`,
      ...(includeConditional ? [INK_PAVILION_CONDITIONAL_TITLE] : [])],
    table: <div className="map-database-page ink-pavilion-image-tables">
      <MapEnemyTable detail={detail} index={index} heading="出現敵" forImage />
      {includeConditional && <div>
        <div className="ink-pavilion-image-subheading">{INK_PAVILION_CONDITIONAL_TITLE}</div>
        <InkPavilionConditionalEnemyTable />
      </div>}
    </div>,
  }
}
