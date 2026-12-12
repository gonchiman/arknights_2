import { ENEMY_LEVEL_LABELS } from '../lib/enemyLevelSelection'
import type { GraphExportInkPavilionDocument } from '../lib/graphExportDraft'
import { inkPavilion } from '../lib/inkPavilion'
import { getInkPavilionEnemyClass, INK_PAVILION_ENEMY_CLASS_VERSION } from '../lib/inkPavilionEnemyClasses'
import type { ComparisonTableImageSnapshot } from './ComparisonTableImageDialog'
import { MapEnemyTable } from './MapInformation'
import './MapDatabase.css'
import './InkPavilionPage.css'

const { detail, index, conditionalEnemies } = inkPavilion
const normalTotal = detail.enemies.reduce((sum, enemy) => sum + (enemy.count ?? 0), 0)
export const INK_PAVILION_CONDITION = '指標なし'
export const INK_PAVILION_ENEMY_SUMMARY = `通常出現 ${detail.enemies.length}種・${normalTotal}体`
export const INK_PAVILION_CONDITIONAL_TITLE = '条件付き出現'

export function InkPavilionConditionalEnemyTable({ showEnemyClass }: { showEnemyClass: boolean }) {
  return <table className="map-enemy-table ink-pavilion-conditional-table" aria-label={INK_PAVILION_CONDITIONAL_TITLE}>
    <thead><tr><th scope="col">敵名</th>
      {showEnemyClass && <th scope="col" className="map-enemy-class">区分</th>}
      <th scope="col">出現条件</th>
    </tr></thead>
    <tbody>{conditionalEnemies.map(enemy => <tr key={enemy.id}>
      <th scope="row">{enemy.name}</th>
      {showEnemyClass && <td className="map-enemy-class">{ENEMY_LEVEL_LABELS[getInkPavilionEnemyClass(enemy.id)]}</td>}
      <td>{enemy.condition}</td>
    </tr>)}</tbody>
  </table>
}

export function createInkPavilionEnemyImage(
  document: Extract<GraphExportInkPavilionDocument, { mode: 'enemies' }>,
): ComparisonTableImageSnapshot {
  const { includeConditional, title, conditions, dataVersion, enemyClassVersion } = document
  const showEnemyClass = enemyClassVersion === INK_PAVILION_ENEMY_CLASS_VERSION
  const classConditions = showEnemyClass ? [`敵区分 v${enemyClassVersion}`] : []
  return {
    title,
    conditions: [...conditions, ...classConditions],
    filenameConditions: [INK_PAVILION_CONDITION, `v${dataVersion}`, ...classConditions,
      ...(includeConditional ? [INK_PAVILION_CONDITIONAL_TITLE] : [])],
    table: <div className="map-database-page ink-pavilion-image-tables">
      <MapEnemyTable detail={detail} index={index} heading="出現敵" forImage
        enemyClassForId={showEnemyClass ? getInkPavilionEnemyClass : undefined} />
      {includeConditional && <div>
        <div className="ink-pavilion-image-subheading">{INK_PAVILION_CONDITIONAL_TITLE}</div>
        <InkPavilionConditionalEnemyTable showEnemyClass={showEnemyClass} />
      </div>}
    </div>,
  }
}
