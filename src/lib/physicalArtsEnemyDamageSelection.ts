import type { SkillRecord } from '../types/skill.ts'
import type { DamageThreeAttributeEntry } from './damageCalculatorThreeAttributeComparison.ts'
import { createSkillJsonSelectionKey } from './skillJsonAnalysis.ts'

export interface EnemyDamageSkill {
  key: string
  index: number
  name: string
  stages: readonly DamageThreeAttributeEntry[]
}

export interface EnemyDamageOperator {
  operator: SkillRecord
  skills: readonly EnemyDamageSkill[]
}

export interface EnemyDamageSelection {
  operatorId: string
  skillKey: string | null
  entryId: string | null
}

export function groupEnemyDamageOperators(entries: readonly DamageThreeAttributeEntry[]): EnemyDamageOperator[] {
  const operators = new Map<string, { operator: SkillRecord; skills: Map<string, DamageThreeAttributeEntry[]> }>()
  for (const entry of entries) {
    const { skill } = entry
    let group = operators.get(skill.operatorId)
    if (!group) {
      group = { operator: skill, skills: new Map() }
      operators.set(skill.operatorId, group)
    }
    const key = createSkillJsonSelectionKey(skill)
    let stages = group.skills.get(key)
    if (!stages) {
      stages = []
      group.skills.set(key, stages)
    }
    stages.push(entry)
  }

  const selectable: EnemyDamageOperator[] = []
  for (const { operator, skills } of operators.values()) {
    const skillGroups = Array.from(skills, ([key, stages]): EnemyDamageSkill => ({
      key, index: stages[0].skill.skillIndex, name: stages[0].skill.skillName, stages,
    })).sort((left, right) => left.index - right.index)
    if (skillGroups.some(skill => skill.stages.some(stage => stage.capability.supported))) {
      selectable.push({ operator, skills: skillGroups })
    }
  }
  return selectable
}

export function selectionForEnemyDamageOperator(group: EnemyDamageOperator): EnemyDamageSelection {
  const eligible = group.skills.filter(skill => skill.stages.some(stage => stage.capability.supported))
  return eligible.length === 1 ? selectionForEnemyDamageSkill(group, eligible[0])
    : { operatorId: group.operator.operatorId, skillKey: null, entryId: null }
}

export function selectionForEnemyDamageSkill(group: EnemyDamageOperator, skill: EnemyDamageSkill): EnemyDamageSelection {
  const eligible = skill.stages.filter(stage => stage.capability.supported)
  return { operatorId: group.operator.operatorId, skillKey: skill.key, entryId: eligible.length === 1 ? eligible[0].key : null }
}

export function selectionForEnemyDamageEntry(entry: DamageThreeAttributeEntry): EnemyDamageSelection {
  return { operatorId: entry.skill.operatorId, skillKey: createSkillJsonSelectionKey(entry.skill),
    entryId: entry.capability.supported ? entry.key : null }
}
