import type { SkillRecord } from '../types/skill.ts'
import type { DamageThreeAttributeEntry } from './damageCalculatorThreeAttributeComparison.ts'
import type { EnemySpawnPopulation, WeightedVotes } from './damageThreeEnemySpawnAdvantage.ts'
import type { DamageCell } from './damageThreeSkillRankMatrix.ts'
import { getAdvantageOutcome, isComparableDamage } from './damageThreeSkillRankStatistics.ts'

export interface EnemyDamageTotalsResult {
  physical: number
  arts: number
  votes: WeightedVotes
}

export interface EnemyDamageTotalsStage extends EnemyDamageTotalsResult {
  key: string
  stageGroupKey?: string
  label: string
  kind: DamageThreeAttributeEntry['kind']
  unitLabel: string
  isExpectedValue: boolean
}

export interface EnemyDamageTotalsSkill {
  key: string
  index: number
  name: string
  stages: readonly EnemyDamageTotalsStage[]
}

export interface EnemyDamageTotalsOperator extends Pick<SkillRecord,
  'operatorId' | 'operatorName' | 'profession' | 'professionLabel' | 'rarity' | 'nameInitial' | 'subProfessionId' | 'subProfessionName'
> {
  appellation?: string
  skills: readonly EnemyDamageTotalsSkill[]
}

export interface EnemyDamageTotalsArchive {
  version: string
  summary: string
  scope: 'main'
  comparisonPolicy: 'excludeAttributeEffects'
  aggregationVersion: string
  aggregationPayloadSha256: string
  gameDataRevision: string
  skillDataSha256: string
  calculationSha256: string
  spawnCount: number
  missingSpawnCount: number
  operatorCount: number
  skillCount: number
  stageCount: number
  operators: readonly EnemyDamageTotalsOperator[]
}

/** Compare the same appearances for both attributes, using one selected DC3 stage. */
export function summarizeEnemyDamageTotals(
  pairs: readonly EnemySpawnPopulation['pairs'][number][],
  cells: readonly DamageCell[],
): EnemyDamageTotalsResult | null {
  let physical = 0
  let arts = 0
  const votes: WeightedVotes = { physicalWins: 0, artsWins: 0, ties: 0, count: 0 }
  pairs.forEach(({ spawnCount }, index) => {
    const cell = cells[index]
    if (!Number.isFinite(spawnCount) || spawnCount <= 0 || !cell || !isComparableDamage(cell)) return
    physical += cell.physical * spawnCount
    arts += cell.arts * spawnCount
    votes[getAdvantageOutcome(cell.physical, cell.arts)] += spawnCount
    votes.count += spawnCount
  })
  return votes.count > 0 ? { physical, arts, votes } : null
}
