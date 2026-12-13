import { isComparableDamage } from './damageThreeSkillRankStatistics.ts'
import type {
  EnemyDamageTotalsArchive, EnemyDamageTotalsOperator, EnemyDamageTotalsSkill, EnemyDamageTotalsStage,
} from './physicalArtsEnemyDamageTotals.ts'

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

function comparableStages(skill: EnemyDamageTotalsSkill, kind: EnemyDamageTotalsStage['kind']) {
  return skill.stages.filter(stage => stage.kind === kind && stage.votes.count > 0 && isComparableDamage(stage))
}

export function summarizeEnemyDamageTotalsOperators(
  dataset: Pick<EnemyDamageTotalsArchive, 'operators'>,
  kind: EnemyDamageTotalsStage['kind'],
): EnemyDamageTotalsOperatorRow[] {
  const rows: EnemyDamageTotalsOperatorRow[] = []
  for (const operator of dataset.operators) {
    let physical = 0
    let arts = 0
    let skillCount = 0
    for (const skill of operator.skills) {
      const stages = comparableStages(skill, kind)
      if (!stages.length) continue
      let skillPhysical = 0
      let skillArts = 0
      for (const stage of stages) {
        skillPhysical += stage.physical
        skillArts += stage.arts
      }
      // Count each skill once, regardless of how many of its stages match the output kind.
      physical += skillPhysical / stages.length
      arts += skillArts / stages.length
      skillCount++
    }
    if (skillCount > 0) rows.push({ operator, skillCount, ...compareTotals(physical / skillCount, arts / skillCount) })
  }
  return rows
}

export function getEnemyDamageTotalsOperatorStages(
  operator: EnemyDamageTotalsOperator,
  kind: EnemyDamageTotalsStage['kind'],
): EnemyDamageTotalsOperatorStageRow[] {
  return operator.skills.flatMap(skill => comparableStages(skill, kind).map(stage => ({
    skill, stage, ...compareTotals(stage.physical, stage.arts),
  })))
}
