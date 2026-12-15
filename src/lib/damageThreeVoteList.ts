import type { TableSort } from '../components/TableSortHeader'
import type { VoteDisplayUnit } from '../components/DamageThreeOperatorVoteTables'
import { ADVANTAGE_OUTCOMES } from './damageThreeAdvantageChart.ts'
import type { EnemyOperatorVoteSummary, EnemySkillVoteSummary, WeightedVotes } from './damageThreeEnemySpawnAdvantage.ts'
import { matchesOperatorName } from './operatorSearchFilters.ts'

export const VOTE_LIST_GROUPS = [['operator', 'オペレーター別'], ['skill', 'スキル別']] as const
export const VOTE_PAGE_SIZE = 15
export type VoteListGroup = typeof VOTE_LIST_GROUPS[number][0]
export type VoteColumn = 'operator' | 'skillCount' | 'skillIndex' | 'skillName' | keyof WeightedVotes
export type VoteSort = TableSort<VoteColumn>
const NAMES = new Intl.Collator('ja', { numeric: true })

export interface VoteRow {
  id: string
  operator: EnemyOperatorVoteSummary
  skill?: EnemySkillVoteSummary
  votes: WeightedVotes
}

function voteSortValue(row: VoteRow, column: VoteColumn, unit: VoteDisplayUnit) {
  switch (column) {
    case 'operator': return row.operator.operatorName
    case 'skillCount': return row.operator.skills.length
    case 'skillIndex': return row.skill?.skillIndex ?? 0
    case 'skillName': return row.skill?.skillName ?? ''
    case 'count': return row.votes.count
    default:
      if (unit === 'votes') return row.votes[column]
      return row.votes.count > 0 ? row.votes[column] / row.votes.count : -1
  }
}

export function getVoteListRows(
  operators: readonly EnemyOperatorVoteSummary[], group: VoteListGroup, unit: VoteDisplayUnit,
  sort: VoteSort, query = '', operatorId?: string,
): VoteRow[] {
  const rows: VoteRow[] = []
  for (const operator of operators) {
    if (operatorId !== undefined && operator.operatorId !== operatorId) continue
    if (group === 'operator') {
      rows.push({ id: operator.operatorId, operator, votes: operator.votes })
    } else {
      for (const skill of operator.skills) {
        rows.push({ id: skill.key, operator, skill, votes: skill.votes })
      }
    }
  }
  const tokens = query.trim().split(/\s+/u).filter(Boolean)
  const matches = tokens.length ? rows.filter(({ operator, skill }) => {
    const name = skill ? `${operator.operatorName} S${skill.skillIndex} ${skill.skillName}` : operator.operatorName
    return tokens.every(token => matchesOperatorName(name, token))
  }) : rows
  return matches.sort((a, b) => {
    const first = voteSortValue(a, sort.key, unit)
    const second = voteSortValue(b, sort.key, unit)
    const comparison = typeof first === 'number' && typeof second === 'number'
      ? first - second : NAMES.compare(String(first), String(second))
    return (sort.direction === 'asc' ? comparison : -comparison)
      || NAMES.compare(a.operator.operatorName, b.operator.operatorName)
      || NAMES.compare(a.operator.operatorId, b.operator.operatorId)
      || (a.skill?.skillIndex ?? 0) - (b.skill?.skillIndex ?? 0)
      || NAMES.compare(a.id, b.id)
  })
}

export function nextVoteSort(sort: VoteSort, key: VoteColumn): VoteSort {
  const ascending = key === sort.key ? sort.direction === 'desc' : ['operator', 'skillName', 'skillIndex'].includes(key)
  return { key, direction: ascending ? 'asc' : 'desc' }
}

export function voteColumnHeaders(group: VoteListGroup, unit: VoteDisplayUnit) {
  const columns: [VoteColumn, string][] = [['operator', 'オペレーター']]
  if (group === 'operator') columns.push(['skillCount', '有効スキル数'])
  else columns.push(['skillIndex', 'S番号'], ['skillName', 'スキル名'])
  for (const { key, label } of ADVANTAGE_OUTCOMES) columns.push([key, label + (unit === 'votes' ? '（票）' : '（%）')])
  columns.push(['count', '合計（票）'])
  return columns
}

export function voteSortLabel(group: VoteListGroup, unit: VoteDisplayUnit, sort: VoteSort) {
  const column = voteColumnHeaders(group, unit).find(([key]) => key === sort.key)![1]
  return column + (sort.direction === 'asc' ? ' 昇順' : ' 降順')
}
