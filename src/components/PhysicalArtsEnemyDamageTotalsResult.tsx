import { DAMAGE_THREE_STATISTIC_COLORS } from '../lib/damageThreeAdvantageChart'
import type { EnemyDamageTotalsResult } from '../lib/physicalArtsEnemyDamageTotals'
import { VOTE_NUMBER, votePercentage } from './DamageThreeOperatorVoteTables'
import { formatEnemyDamageValue, PhysicalArtsEnemyDamageChart } from './PhysicalArtsEnemyDamageChart'
import './DamageCalculatorTwo.css'
import './PhysicalArtsEnemyDamageTotals.css'

const TICK = new Intl.NumberFormat('ja-JP', { maximumFractionDigits: 2 })
const PERCENT = new Intl.NumberFormat('ja-JP', { style: 'percent', maximumFractionDigits: 1, minimumFractionDigits: 1 })

function formatTotalTick(value: number) {
  return value >= 10_000 ? `${TICK.format(value / 10_000)}万` : formatEnemyDamageValue(value)
}

export function PhysicalArtsEnemyDamageTotalsResult({ result, unitLabel, stageLabel, image = false }: {
  result: EnemyDamageTotalsResult
  unitLabel: string
  stageLabel?: string
  image?: boolean
}) {
  const { physical, arts, votes } = result
  const difference = physical - arts
  const lowerTotal = Math.min(physical, arts)
  const higherSide = difference > 0 ? '物理' : '術'
  const relativeDifference = lowerTotal > 0 ? Math.abs(difference) / lowerTotal : null
  const formattedDifference = difference === 0 ? '0' : Math.abs(difference) < 0.001 ? '絶対値 0.001未満'
    : `${difference > 0 ? '+' : '−'}${formatEnemyDamageValue(Math.abs(difference))}`
  const comparison = difference === 0 ? '同じダメージ' : relativeDifference === null ? `${higherSide}が高い`
    : relativeDifference < 0.0005 ? `${higherSide}が0.1%未満高い`
    : `${higherSide}が${PERCENT.format(relativeDifference)}高い`
  const rows = [
    { key: 'physical', label: '物理', damage: physical, wins: votes.physicalWins },
    { key: 'arts', label: '術', damage: arts, wins: votes.artsWins },
  ] as const

  return <div className="physical-arts-damage-totals-result" data-image={image || undefined}>
    <div className="physical-arts-damage-totals-meta">
      <span>{stageLabel ? `${stageLabel} · ${unitLabel}` : unitLabel}</span>
      <span>有効出現回数 {VOTE_NUMBER.format(votes.count)}</span>
    </div>
    <div className="physical-arts-damage-totals-plot">
      <PhysicalArtsEnemyDamageChart physical={physical} arts={arts} unitLabel="合計ダメージ" formatTick={formatTotalTick} />
      <div className="physical-arts-damage-totals-axis" aria-hidden="true">ダメージ</div>
    </div>
    <table className="damage-two-table physical-arts-damage-totals-table" aria-label="合計ダメージと優勢率">
      <thead><tr><th scope="col">属性</th><th scope="col">合計ダメージ</th><th scope="col">優勢率（有効出現回数基準）</th></tr></thead>
      <tbody>
        {rows.map(row => <tr key={row.key}>
          <th scope="row"><span className="physical-arts-damage-totals-swatch" aria-hidden="true"
            style={{ backgroundColor: DAMAGE_THREE_STATISTIC_COLORS[row.key] }} />{row.label}</th>
          <td>{formatEnemyDamageValue(row.damage)}</td>
          <td>{votePercentage(row.wins, votes.count)}</td>
        </tr>)}
      </tbody>
    </table>
    <div className="physical-arts-damage-totals-difference">
      <span>差（物理 − 術）</span><strong>{formattedDifference}</strong><span>{comparison}</span>
    </div>
  </div>
}
