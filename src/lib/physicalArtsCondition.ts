import { battleConditions } from './physicalArtsBattleConditions.ts'
import { enhancementConditions } from './physicalArtsEnhancementConditions.ts'

export interface PhysicalArtsConditionState {
  id: string
  label: string
  values: Readonly<Record<string, number | boolean | string>>
}

export interface PhysicalArtsConditionRule {
  skillId: string
  /** Required for skill IDs shared by multiple operators. */
  operatorId?: string
  stageIds: readonly string[]
  /** The original DC3 selection comes first, including for restored comparisons. */
  states: readonly PhysicalArtsConditionState[]
}

// One reviewed set per native attack. Do not multiply independent input ranges
// or assign the same conditions to unrelated attacks of the same skill.
export const physicalArtsConditionRules = [...enhancementConditions, ...battleConditions]

export function getPhysicalArtsConditionStates(operatorId: string, skillId: string, stageId: string) {
  return physicalArtsConditionRules.find(rule => rule.skillId === skillId &&
    (!rule.operatorId || rule.operatorId === operatorId) && rule.stageIds.includes(stageId))?.states
}
