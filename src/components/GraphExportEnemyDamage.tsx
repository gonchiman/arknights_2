import { getAdvantageOutcome } from '../lib/damageThreeSkillRankStatistics'
import { formatEnemyDamageValue, PhysicalArtsEnemyDamageChart } from './PhysicalArtsEnemyDamageChart'
import './GraphExportEnemyDamage.css'

function formatDamageDifference(physical: number, arts: number) {
  const outcome = getAdvantageOutcome(physical, arts)
  if (outcome === 'ties') return '0'

  const difference = Math.abs(arts - physical)
  const artsHigher = outcome === 'artsWins'
  if (difference < 0.001) return artsHigher ? '0 < 差 < 0.001' : '−0.001 < 差 < 0'
  return `${artsHigher ? '+' : '−'}${formatEnemyDamageValue(difference)}`
}

export function GraphExportEnemyDamage({ physical, arts, unitLabel }: {
  physical: number
  arts: number
  unitLabel: string
}) {
  return <div className="graph-export-enemy-damage-content">
    <div className="graph-export-enemy-damage-graph">
      <PhysicalArtsEnemyDamageChart physical={physical} arts={arts} unitLabel={unitLabel} showValues={false} />
      <p className="chart-image-frame-axis-title">ダメージ（敵1体への{unitLabel}）</p>
    </div>
    <table className="damage-two-table graph-export-enemy-damage-table" aria-label="物理・術ダメージと差">
      <thead><tr><th scope="col">項目</th><th scope="col">ダメージ</th></tr></thead>
      <tbody>
        <tr><th scope="row">物理</th><td>{formatEnemyDamageValue(physical)}</td></tr>
        <tr><th scope="row">術</th><td>{formatEnemyDamageValue(arts)}</td></tr>
        <tr className="graph-export-enemy-damage-difference">
          <th scope="row">差（術 − 物理）</th><td>{formatDamageDifference(physical, arts)}</td>
        </tr>
      </tbody>
    </table>
  </div>
}
