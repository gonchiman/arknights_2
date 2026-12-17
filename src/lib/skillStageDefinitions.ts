import type { SkillRecord } from '../types/skill.ts'
import type { ComparisonConditionField } from './damageCalculatorThreeComparison.ts'
import { getPhysicalArtsStageEntries, type DamageThreeAttributeEntry } from './damageCalculatorThreeAttributeComparison.ts'
import { ignoresNonlethalCap } from './physicalArtsCondition.ts'
import { evaluateVirtualSkillRankRow } from './damageThreeSkillRankMatrix.ts'
import { isComparableDamage } from './damageThreeSkillRankStatistics.ts'
import { getPhysicalArtsEnemyDamageStageLabel, PHYSICAL_ARTS_ENEMY_DAMAGE_EFFECT_POLICY } from './physicalArtsEnemyDamage.ts'
import type { GuardStage } from './guardCombatTypes.ts'
import type { SkillStructureComparison } from './skillStructure.ts'

interface StageCondition {
  key: string
  comparison: SkillStructureComparison
  value: string | number | boolean
}

interface StageField extends ComparisonConditionField {
  defaultValue: ComparisonConditionField['value']
  /** These values come from the enemy being compared or the common target count. */
  source?: 'enemyResistance' | 'actualAttackTargetCount'
}

export interface SkillStageDefinition {
  key: string
  operatorId: string
  operatorName: string
  skillId: string
  skillIndex: number
  skillName: string
  stageGroupKey?: string
  ignoreNonlethalCap?: true
  stageId: string
  label: string
  kind: DamageThreeAttributeEntry['kind']
  phaseIndex: number
  operatorLevel: number
  levelIndex: number
  when: StageCondition | null
  requirements?: { when: StageCondition | null; condition: StageCondition; reason: string; supportedCondition?: string }[]
  fields: StageField[]
  supported: boolean
  comparable: boolean
  isExpectedValue: boolean
  reason: string | null
}

function guardCondition({ input, comparison, value }: NonNullable<GuardStage['when']>): StageCondition {
  return { key: `guard.${input}`, comparison, value }
}

function stageCondition({ structure, stageId }: DamageThreeAttributeEntry): StageCondition | null {
  if (structure.guardRecipe) {
    const when = structure.guardRecipe.stages.find(stage => stage.id === stageId)?.when
    return when ? guardCondition(when) : null
  }
  const condition = structure.effectStructure.stages.find(stage => stage.id === stageId)?.applicability
  return condition ? { key: condition.metric, comparison: condition.comparison, value: condition.value } : null
}

function byKey(a: { key: string }, b: { key: string }) {
  return a.key < b.key ? -1 : a.key > b.key ? 1 : 0
}

/** Archive conditions at DC3's zero-DEF/RES reference, without freezing enemy stats in actual comparisons. */
export function collectSkillStageDefinitions(rows: readonly SkillRecord[]): SkillStageDefinition[] {
  return getPhysicalArtsStageEntries(rows).map((entry): SkillStageDefinition => {
    const { key, skill, structure, stageId, kind, phaseIndex, operatorLevel, levelIndex, capability } = entry
    const { operatorId, operatorName, skillId, skillIndex, skillName } = skill
    const { reference, errors, cells, hasProbabilisticMainAttack } = evaluateVirtualSkillRankRow(
      entry, [{ defense: 0, resistance: 0 }], PHYSICAL_ARTS_ENEMY_DAMAGE_EFFECT_POLICY,
    )
    const comparable = capability.supported && !errors.length && isComparableDamage(cells[0])
    const defaults = new Map<string, StageField['value']>()
    for (const input of reference.output?.guard?.inputs ?? []) defaults.set(`guard.${input.key}`, input.defaultValue)
    for (const input of reference.output?.conditionInputs ?? []) defaults.set(input.metric, input.defaultValue)

    const fields = reference.fields.map(({ key, label, kind, value, locked, min, max, step, options }): StageField => {
      const metric = key.replace(/^guard\./, '')
      return {
        key, label, kind, defaultValue: defaults.get(key) ?? null, value, locked,
        ...(metric === 'enemyResistance' || metric === 'actualAttackTargetCount' ? { source: metric } : {}),
        ...(min === undefined ? {} : { min }), ...(max === undefined ? {} : { max }),
        ...(step === undefined ? {} : { step }),
        ...(options ? { options: options.map(({ value, label }) => ({ value, label })) } : {}),
      }
    }).sort(byKey)
    const ignoreNonlethalCap = ignoresNonlethalCap(skillId, stageId)
    const requirements = structure.guardRecipe?.conditionRequirements
      ?.filter(rule => !ignoreNonlethalCap || rule.condition.input !== 'targetCurrentHp')
      .map(rule => ({
        when: rule.when ? guardCondition(rule.when) : null,
        condition: guardCondition(rule.condition), reason: rule.reason,
        ...(rule.supportedCondition ? { supportedCondition: rule.supportedCondition } : {}),
      }))
    return {
      key, operatorId, operatorName, skillId, skillIndex, skillName,
      ...(ignoreNonlethalCap ? { ignoreNonlethalCap: true } : {}),
      ...(entry.stageGroupKey ? { stageGroupKey: entry.stageGroupKey } : {}),
      stageId, label: getPhysicalArtsEnemyDamageStageLabel(entry), kind, phaseIndex, operatorLevel, levelIndex,
      when: stageCondition(entry), ...(requirements?.length ? { requirements } : {}), fields,
      supported: capability.supported, comparable, isExpectedValue: hasProbabilisticMainAttack,
      reason: comparable ? null : capability.reason ?? errors[0] ?? '主攻撃の物理・術ダメージを比較できません。',
    }
  }).sort(byKey)
}
