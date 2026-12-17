import type { RefObject } from 'react'
import type { EnemyOperatorVoteSummary, EnemySkillVoteSummary, getEnemySkillVoteDetails, WeightedVotes } from '../lib/damageThreeEnemySpawnAdvantage'
import { ADVANTAGE_OUTCOMES } from '../lib/damageThreeAdvantageChart'
import { formatAdvantagePercentage } from './DamageThreeSkillRankStatisticsTable'

export const VOTE_NUMBER = new Intl.NumberFormat('ja-JP', { maximumFractionDigits: 3 })
export const VOTE_DISPLAY_UNITS = [['votes', '票数'], ['rate', '得票率']] as const
export type VoteDisplayUnit = typeof VOTE_DISPLAY_UNITS[number][0]
const FRACTIONAL_VOTE_NOTE = '敵の出現1回につき各スキルの1票を有効な段階に均等配分し、段階内に複数の条件がある場合はさらに等分します。'
const PRECISE_DAMAGE = new Intl.NumberFormat('ja-JP', { maximumSignificantDigits: 12 })
const EXACT_COUNT = new Intl.NumberFormat('ja-JP', { maximumSignificantDigits: 21 })
const TABLE = 'damage-two-table dc3-statistics-table dc3-operator-vote-table'
const COLUMNS = <colgroup><col /><col /><col /><col /><col /><col /></colgroup>

export function fractionalVoteNote(rows: readonly WeightedVotes[], unit: VoteDisplayUnit = 'votes') {
  const displaysFraction = (value: number) => VOTE_NUMBER.formatToParts(value).some(part => part.type === 'fraction')
  const hasFraction = rows.some(votes => displaysFraction(votes.count)
    || (unit === 'votes' && ADVANTAGE_OUTCOMES.some(({ key }) => displaysFraction(votes[key]))))
  return hasFraction ? FRACTIONAL_VOTE_NOTE : undefined
}

export function votePercentage(votes: number, total: number, digits = 1) {
  return total > 0 ? formatAdvantagePercentage(votes, total, digits) + '%' : '—'
}

export function VoteCells({ votes, unit = 'votes' }: { votes: WeightedVotes; unit?: VoteDisplayUnit }) {
  return <>
    {ADVANTAGE_OUTCOMES.map(({ key }) => <td key={key} data-table-image-number>{unit === 'votes'
      ? VOTE_NUMBER.format(votes[key]) : votePercentage(votes[key], votes.count)}</td>)}
    <td data-table-image-number>{VOTE_NUMBER.format(votes.count)}</td>
  </>
}

export function OperatorVotesTable({ operator, detail, unit = 'votes' }: {
  operator: EnemyOperatorVoteSummary
  unit?: VoteDisplayUnit
  detail?: { id: string; skillKey?: string; trigger: RefObject<HTMLButtonElement | null>; toggle: (skill: EnemySkillVoteSummary) => void }
}) {
  return <table className={TABLE} aria-label="スキル別の得票">
    {COLUMNS}
    <thead><tr>
      <th scope="col">番号</th><th scope="col">スキル名</th>
      {ADVANTAGE_OUTCOMES.map(({ key, label }) => <th key={key} scope="col">{unit === 'votes' ? label + '（票）' : label}</th>)}
      <th scope="col">合計（票）</th>
    </tr></thead>
    <tbody>{operator.skills.map(skill => <tr key={skill.key} className={detail?.skillKey === skill.key ? 'dc3-vote-selected' : undefined}>
      <th scope="row">{detail ? <button type="button" className="text-button dc3-matrix-status-button"
        ref={detail.skillKey === skill.key ? detail.trigger : undefined}
        aria-expanded={detail.skillKey === skill.key} aria-controls={detail.id}
        aria-label={`S${skill.skillIndex} ${skill.skillName}の得票内訳`}
        onClick={() => detail.toggle(skill)}>S{skill.skillIndex}</button> : `S${skill.skillIndex}`}</th>
      <td className="dc3-vote-skill-name">{skill.skillName}</td><VoteCells votes={skill.votes} unit={unit} />
    </tr>)}</tbody>
    <tfoot><tr><th scope="row" colSpan={2}>対応スキル計</th><VoteCells votes={operator.votes} unit={unit} /></tr></tfoot>
  </table>
}

export function OperatorVoteDetailTable({ rows, spawnCount }: {
  rows: ReturnType<typeof getEnemySkillVoteDetails>
  spawnCount: number
}) {
  return <table className={TABLE} aria-label="段階ごとの判定">
    {COLUMNS}
    <thead><tr>
      <th scope="col">段階</th><th scope="col">物理ダメージ</th><th scope="col">術ダメージ</th>
      <th scope="col">判定</th><th scope="col">出現1回の票</th><th scope="col">加算票</th>
    </tr></thead>
    <tbody>{rows.map((row, index) => {
      const damageFormat = row.outcome !== 'ties' && VOTE_NUMBER.format(row.physical) === VOTE_NUMBER.format(row.arts) ? PRECISE_DAMAGE : VOTE_NUMBER
      const rounded = Number(row.weightedVotes.toFixed(2))
      const shortDecimal = Math.abs(row.weightedVotes - rounded) <= Number.EPSILON * Math.abs(row.weightedVotes)
      const denominator = Math.round(1 / row.votesPerSpawn)
      const weighted = denominator === 1 ? EXACT_COUNT.format(spawnCount)
        : shortDecimal ? VOTE_NUMBER.format(rounded) : `${EXACT_COUNT.format(spawnCount)}/${denominator}`
      return <tr key={index}>
        <th scope="row">{row.stageLabel}</th>
        <td data-table-image-number>{damageFormat.format(row.physical)}</td><td data-table-image-number>{damageFormat.format(row.arts)}</td>
        <td className="dc3-vote-outcome">{ADVANTAGE_OUTCOMES.find(({ key }) => key === row.outcome)?.label}</td>
        <td data-table-image-number>{denominator === 1 ? '1' : `1/${denominator}`}</td><td data-table-image-number>{weighted}</td>
      </tr>
    })}</tbody>
  </table>
}
