import { getStageWeightDenominators } from './skillStageWeights.ts'
import { isComparableDamage } from './damageThreeSkillRankStatistics.ts'
import type {
  EnemyDamageTotalsArchive, EnemyDamageTotalsOperator, EnemyDamageTotalsSkill, EnemyDamageTotalsStage,
} from './physicalArtsEnemyDamageTotals.ts'
import type { RelativeDamageOutputSelection } from './physicalArtsRelativeDamageOutput.ts'

interface EnemyDamageTotalsComparison {
  physicalTotal: number
  artsTotal: number
  difference: number
  relativeDifference: number | null
}

export interface EnemyDamageTotalsOperatorRow extends EnemyDamageTotalsComparison {
  operator: EnemyDamageTotalsOperator
  skillCount: number
}

export interface EnemyDamageTotalsSkillRow extends EnemyDamageTotalsComparison {
  operator: EnemyDamageTotalsOperator
  skill: EnemyDamageTotalsSkill
}

export interface EnemyDamageTotalsOperatorStageRow extends EnemyDamageTotalsComparison {
  skill: EnemyDamageTotalsSkill
  stage: EnemyDamageTotalsStage
}

function compareTotals(physicalTotal: number, artsTotal: number): EnemyDamageTotalsComparison {
  const difference = physicalTotal - artsTotal
  const lowerTotal = Math.min(physicalTotal, artsTotal)
  return {
    physicalTotal,
    artsTotal,
    difference,
    relativeDifference: difference === 0 ? 0 : lowerTotal > 0 ? difference / lowerTotal : null,
  }
}

function comparableStages(skill: EnemyDamageTotalsSkill, kind: RelativeDamageOutputSelection) {
  return skill.stages.filter(stage => (kind === 'ALL' || stage.kind === kind)
    && stage.votes.count > 0 && isComparableDamage(stage))
}

function averageSkillStageTotals(skill: EnemyDamageTotalsSkill, kind: RelativeDamageOutputSelection) {
  const stages = comparableStages(skill, kind)
  if (!stages.length) return undefined
  let physical = 0
  let arts = 0
  // Keep the original summation order and rounding for unsplit skills.
  const denominators = stages.some(stage => stage.stageGroupKey) ? getStageWeightDenominators(stages) : null
  for (const [index, stage] of stages.entries()) {
    const denominator = denominators?.[index] ?? 1
    physical += stage.physical / denominator
    arts += stage.arts / denominator
  }
  return denominators ? { physical, arts } : { physical: physical / stages.length, arts: arts / stages.length }
}

export function summarizeEnemyDamageTotalsOperators(
  dataset: Pick<EnemyDamageTotalsArchive, 'operators'>,
  kind: RelativeDamageOutputSelection,
): EnemyDamageTotalsOperatorRow[] {
  const rows: EnemyDamageTotalsOperatorRow[] = []
  for (const operator of dataset.operators) {
    let physical = 0
    let arts = 0
    let skillCount = 0
    for (const skill of operator.skills) {
      const average = averageSkillStageTotals(skill, kind)
      if (!average) continue
      // Give each skill equal weight regardless of how many stages qualify.
      physical += average.physical
      arts += average.arts
      skillCount++
    }
    if (skillCount > 0) rows.push({ operator, skillCount, ...compareTotals(physical / skillCount, arts / skillCount) })
  }
  return rows
}

export function summarizeEnemyDamageTotalsSkills(
  dataset: Pick<EnemyDamageTotalsArchive, 'operators'>,
  kind: RelativeDamageOutputSelection,
): EnemyDamageTotalsSkillRow[] {
  const rows: EnemyDamageTotalsSkillRow[] = []
  for (const operator of dataset.operators) {
    for (const skill of operator.skills) {
      const average = averageSkillStageTotals(skill, kind)
      if (average) rows.push({ operator, skill, ...compareTotals(average.physical, average.arts) })
    }
  }
  return rows
}

export function getEnemyDamageTotalsSkillStages(
  skill: EnemyDamageTotalsSkill,
  kind: RelativeDamageOutputSelection,
): EnemyDamageTotalsOperatorStageRow[] {
  return comparableStages(skill, kind).map(stage => ({
    skill, stage, ...compareTotals(stage.physical, stage.arts),
  }))
}

export function getEnemyDamageTotalsOperatorStages(
  operator: EnemyDamageTotalsOperator,
  kind: RelativeDamageOutputSelection,
): EnemyDamageTotalsOperatorStageRow[] {
  return operator.skills.flatMap(skill => getEnemyDamageTotalsSkillStages(skill, kind))
}
