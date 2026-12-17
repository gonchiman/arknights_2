import type { EnemyStats } from '../types/enemy.ts'
import { getAttributeStageLabel, type DamageThreeAttributeEntry } from './damageCalculatorThreeAttributeComparison.ts'
import { evaluateDamageThreeSkillRankRow } from './damageThreeSkillRankMatrix.ts'
import { isComparableDamage } from './damageThreeSkillRankStatistics.ts'

export const PHYSICAL_ARTS_ENEMY_DAMAGE_VERSION = 'v2'
export const PHYSICAL_ARTS_ENEMY_DAMAGE_AGGREGATION_VERSION = 'v12'
export const PHYSICAL_ARTS_ENEMY_DAMAGE_EFFECT_POLICY = 'excludeAttributeEffects'

const UNIT_LABELS: Record<DamageThreeAttributeEntry['kind'], string> = {
  NORMAL: '主攻撃1回',
  NEXT_ATTACK: '強化攻撃1回',
  COUNTER: '反撃1回',
  SKILL_ACTION: '1発動分の主攻撃',
}

export function getPhysicalArtsEnemyDamageUnitLabel(kind: DamageThreeAttributeEntry['kind']) {
  return UNIT_LABELS[kind]
}

export function getPhysicalArtsEnemyDamageStageLabel(entry: Pick<DamageThreeAttributeEntry, 'stageId' | 'stageLabel' | 'droneState' | 'liberatorCharge' | 'conditionState'>) {
  return getAttributeStageLabel(entry.stageId === 'active' && entry.stageLabel === '通常'
    ? { ...entry, stageLabel: '発動中' } : entry)
}

type EnemyDamageStats = Pick<EnemyStats, 'defense' | 'magicResistance'>

export type PhysicalArtsEnemyDamageResult = { unitLabel: string; isExpectedValue: boolean } & (
  | { physical: number; arts: number; error: null }
  | { physical: null; arts: null; error: string }
)

export function hasPhysicalArtsEnemyDamageStats(stats: EnemyDamageStats): stats is { defense: number; magicResistance: number } {
  const { defense, magicResistance } = stats
  return defense !== null && Number.isFinite(defense) && defense >= 0
    && magicResistance !== null && Number.isFinite(magicResistance) && magicResistance >= 0 && magicResistance <= 100
}

export function evaluatePhysicalArtsEnemyDamage(entry: DamageThreeAttributeEntry, stats: EnemyDamageStats): PhysicalArtsEnemyDamageResult {
  const unitLabel = getPhysicalArtsEnemyDamageUnitLabel(entry.kind)
  const unavailable = { physical: null, arts: null, unitLabel, isExpectedValue: false }
  if (!hasPhysicalArtsEnemyDamageStats(stats)) return { ...unavailable, error: '敵の防御力または術耐性を取得できません。' }
  if (!entry.capability.supported) return { ...unavailable, error: entry.capability.reason ?? 'この段階の属性変更は未対応です。' }

  const result = evaluateDamageThreeSkillRankRow(entry, [{ defense: stats.defense, resistance: stats.magicResistance }],
    'virtual', PHYSICAL_ARTS_ENEMY_DAMAGE_EFFECT_POLICY)
  const cell = result.cells[0]
  const error = result.errors[0]
  if (error || !cell || !isComparableDamage(cell)) {
    return { ...unavailable, error: error ?? '主攻撃の物理・術ダメージを比較できません。' }
  }
  return { physical: cell.physical, arts: cell.arts, unitLabel, isExpectedValue: result.isExpectedValue, error: null }
}
