import { getBlazeS3Sequence } from './blazeSkillHits.ts'
import {
  getDamageThreeComparisonEntries, evaluateDamageThreeComparisonEntry,
  type DamageThreeComparisonEntry, type DamageThreeComparisonCommon,
  type DamageThreeComparisonOverrides, type DamageThreeComparisonResult,
  type DamageThreeComparisonEvaluationOptions,
} from './damageCalculatorThreeComparison.ts'
import { getDamageCalculatorThreeVirtualAttackCapability } from './damageCalculatorThree.ts'
import { getOperatorStats } from './damageCalculator.ts'
import { getPhysicalArtsConditionStates, type PhysicalArtsConditionState } from './physicalArtsCondition.ts'
import type { SkillRecord } from '../types/skill.ts'

export type DamageThreeAttributeAxis = 'defense' | 'resistance'
export type DamageThreeAttributeType = 'PHYSICAL' | 'ARTS'
export interface DamageThreeAttributeEntry extends DamageThreeComparisonEntry {
  /** Original stage key shared by all variants of a split stage. */
  stageGroupKey?: string
  capability: { supported: boolean; reason: string | null }
}
export interface DamageThreeAttributeMetrics {
  perAttack: number | null
  dps: number | null
  combinedDps: number | null
}
export interface DamageThreeAttributeSample {
  x: number
  original: DamageThreeAttributeMetrics
  changed: DamageThreeAttributeMetrics
}
export interface DamageThreeAttributeComparisonInput {
  entry: DamageThreeAttributeEntry
  common: DamageThreeComparisonCommon
  overrides?: DamageThreeComparisonOverrides
  operatorLevel?: number
  trust?: number
  targetType: DamageThreeAttributeType
  axis: DamageThreeAttributeAxis
}
export interface DamageThreeAttributeComparison {
  original: DamageThreeComparisonResult
  changed: DamageThreeComparisonResult | null
  errors: string[]
  samples: DamageThreeAttributeSample[]
  axisMaximum: number
}

/** Share the DC3 catalog, including one-shot attacks and unavailable stages with their original errors. */
export function getDamageThreeAttributeEntries(rows: readonly SkillRecord[]): DamageThreeAttributeEntry[] {
  return getDamageThreeComparisonEntries(rows).map(entry => ({
    ...entry, capability: getDamageCalculatorThreeVirtualAttackCapability(entry.structure, entry.stageId),
  }))
}

const operatorOrder = new Intl.Collator('ja', { numeric: true })

export function getOrderedDamageThreeAttributeEntries(rows: readonly SkillRecord[]): DamageThreeAttributeEntry[] {
  return getDamageThreeAttributeEntries(rows).sort((left, right) =>
    operatorOrder.compare(left.skill.operatorName, right.skill.operatorName)
    || left.skill.skillIndex - right.skill.skillIndex || left.levelIndex - right.levelIndex)
}

// v3 models one SP and one of 40 trait stacks per idle second. Recast starts
// with an empty SP gauge, no stored charges and no carried-over trait stacks.
function liberatorStages(entry: DamageThreeAttributeEntry): DamageThreeAttributeEntry[] {
  const sp = entry.skill.skillLevels[entry.levelIndex]?.spData
  if (sp?.spType !== 'INCREASE_WITH_TIME' || sp.initSp == null || sp.spCost == null || sp.spCost <= 0) return [entry]
  const secondsToCap = 40
  const timings: [number, string][] = [
    [Math.max(0, sp.spCost - sp.initSp), '初回最速'],
    [sp.spCost, '再発動最速'],
    [secondsToCap, '最大蓄積'],
  ]
  // Group within this native attack only. Equal charge changes neither the
  // comparison nor its weight, but both timing names remain searchable.
  const byCharge = new Map<number, string[]>()
  for (const [seconds, name] of timings) {
    const percent = Math.min(seconds, secondsToCap) * 100 / secondsToCap
    byCharge.set(percent, [...(byCharge.get(percent) ?? []), name])
  }
  return Array.from(byCharge, ([percent, names]) => ({
    ...entry, key: entry.key + ':charge-' + percent, stageGroupKey: entry.key,
    liberatorCharge: {
      percent, label: names.join('／') + ' ' + percent + '%',
      ...(entry.skill.skillId === 'skchr_takila_2' ? { overcharged: percent === 100 } : {}),
    },
  }))
}

// One full heal, with no overheal or healing modifiers. A bubble uses the ATK
// at application, so both application and rupture belong to the same phase.
function harukaHealingStates(entry: DamageThreeAttributeEntry): PhysicalArtsConditionState[] | undefined {
  const { skill, phaseIndex, operatorLevel, levelIndex } = entry
  const profile = skill.operatorProfile
  const attack = getOperatorStats(profile, phaseIndex, operatorLevel, 100).attack
  const boost = skill.skillLevels[levelIndex]?.blackboard?.find(item => item.key === 'atk')?.value
  const healing = profile.trait?.candidates?.[0]?.blackboard?.find(item => item.key === 'heal_scale')?.value
  const talent = profile.talents?.[1]?.candidates?.find(item => item.requiredPotentialRank === 0)
  const bubble = talent?.blackboard?.find(item => item.key === 'heal_scale')?.value
  if (boost == null || healing == null || bubble == null || attack <= 0) return undefined
  const phases = [
    { id: 'first', label: '初回発動', attack },
    { id: 'repeat', label: '2回目以降', attack: Math.round(attack * (1 + boost)) },
  ]
  return phases.flatMap(phase => [
    { id: phase.id + '-heal', label: phase.label + '・通常治療',
      values: { 'guard.harukaActualHealing': phase.attack * healing } },
    { id: phase.id + '-bubble', label: phase.label + '・シャボン玉破裂',
      values: { 'guard.harukaActualHealing': phase.attack * bubble } },
  ])
}

/** Keep DC3's editable inputs and older analyses intact. */
export function getPhysicalArtsStageEntries(rows: readonly SkillRecord[]): DamageThreeAttributeEntry[] {
  return getOrderedDamageThreeAttributeEntries(rows).flatMap(entry => {
    if (!entry.capability.supported) return [entry]
    const { skill, stageId, levelIndex } = entry
    let states: readonly PhysicalArtsConditionState[] | undefined
    if (skill.skillId === 'skchr_huang_3' && stageId === 'normal') {
      const sequence = getBlazeS3Sequence(skill.skillLevels[levelIndex])
      if (!sequence) return [{ ...entry, capability: {
        supported: false, reason: 'ブレイズS3の持続時間または攻撃力上昇率を確認できません。',
      } }]
      states = sequence.cuts.map(({ step, atkBonus }) => ({
        id: 'hit-' + step, label: '第' + step + '打', values: { 'guard.currentAtkBonus': atkBonus },
      }))
    } else if (skill.skillId === 'skchr_haruka_2' && stageId === 'measured') {
      states = harukaHealingStates(entry)
      if (!states) return [{ ...entry, capability: {
        supported: false, reason: 'ハルカS2の治療量を算出するための攻撃力または倍率を取得できません。',
      } }]
    } else {
      states = getPhysicalArtsConditionStates(skill.operatorId, skill.skillId, stageId)
    }
    if (states) return states.map(conditionState => ({
      ...entry, key: entry.key + ':' + conditionState.id, stageGroupKey: entry.key, conditionState,
    }))
    if (entry.skill.subProfessionId === 'librator') return liberatorStages(entry)
    if (entry.skill.subProfessionId !== 'funnel') return [entry]
    const stage = entry.structure.guardRecipe?.stages.find(item => item.id === entry.stageId)
    if (!stage || stage.unresolved?.length || stage.when?.input === 'droneState'
      || !stage.actions.some(action => action.role === 'MAIN' && action.drone?.atMaximum !== undefined)) return [entry]
    return (['FIRST', 'CAPPED'] as const).map(droneState => ({
      ...entry, key: entry.key + ':' + droneState.toLowerCase(), stageGroupKey: entry.key, droneState,
    }))
  })
}

export function getAttributeStageLabel(entry: Pick<DamageThreeAttributeEntry, 'stageLabel' | 'droneState' | 'liberatorCharge' | 'conditionState'>) {
  if (entry.conditionState) return entry.stageLabel + '・' + entry.conditionState.label
  if (entry.liberatorCharge) return entry.stageLabel + '・' + entry.liberatorCharge.label
  if (!entry.droneState) return entry.stageLabel
  const state = entry.droneState === 'FIRST' ? '初撃' : '上限到達'
  return entry.stageLabel + '・' + state
}

function metrics(result: DamageThreeComparisonResult | null): DamageThreeAttributeMetrics {
  if (!result || result.errors.length) return { perAttack: null, dps: null, combinedDps: null }
  const finite = (value: number | null) => value !== null && Number.isFinite(value) ? value : null
  return { perAttack: finite(result.perAttack), dps: finite(result.dps), combinedDps: finite(result.combinedDps) }
}

export function getDamageThreeAttributeChangeRate(original: number | null, changed: number | null): number | null {
  if (original === null || changed === null || !Number.isFinite(original) || !Number.isFinite(changed)
    || original < 0 || changed < 0) return null
  if (original === 0) return changed === 0 ? 0 : null
  const rate = (changed / original - 1) * 100
  return Number.isFinite(rate) ? rate : null
}

/** Evaluate both series through DC3 at identical explicit DEF/RES, never its type-dependent automatic axes. */
export function evaluateDamageThreeAttributeComparison(input: DamageThreeAttributeComparisonInput): DamageThreeAttributeComparison {
  const { entry, common, overrides = {}, targetType, axis } = input
  const settings: DamageThreeComparisonEvaluationOptions = {
    attributeComparison: true,
    ...(input.operatorLevel === undefined ? {} : { operatorLevel: input.operatorLevel }),
    ...(input.trust === undefined ? {} : { trust: input.trust }),
  }
  const original = evaluateDamageThreeComparisonEntry(entry, common, overrides, settings)
  const errors: string[] = []
  if (!Number.isFinite(common.defense) || common.defense < 0) errors.push('敵の防御力は0以上で入力してください。')
  if (!Number.isFinite(common.resistance) || common.resistance < 0 || common.resistance > 100) errors.push('敵の術耐性は0〜100で入力してください。')
  if (!Number.isSafeInteger(common.enemyCount) || common.enemyCount < 1 || common.enemyCount > 10000) errors.push('敵の数は1〜10000の整数で入力してください。')
  if (axis !== 'defense' && axis !== 'resistance') errors.push('横軸を選択してください。')
  if (targetType !== 'PHYSICAL' && targetType !== 'ARTS') errors.push('変更後の属性を物理・術から選択してください。')
  // Derive eligibility from the structure again; callers cannot enable an unsupported stage via a UI flag.
  const capability = getDamageCalculatorThreeVirtualAttackCapability(entry.structure, entry.stageId)
  if (!capability.supported) errors.push(capability.reason ?? 'この段階の属性変更は未対応です。')
  const maximum = axis === 'resistance' ? 100 : Number.isFinite(common.defense) && common.defense >= 0
    ? Math.max(3000, common.defense) : 3000
  if (errors.length) return { original, changed: null, errors: [...new Set(errors)], samples: [], axisMaximum: maximum }

  const changedSettings = { ...settings, virtualMainAttackType: targetType }
  const changed = evaluateDamageThreeComparisonEntry(entry, common, overrides, changedSettings)
  errors.push(...original.errors, ...changed.errors)
  if (original.actualTargetCount !== changed.actualTargetCount) errors.push('元の属性と変更後で攻撃対象数が一致しません。')
  if (errors.length) return { original, changed, errors: [...new Set(errors)], samples: [], axisMaximum: maximum }

  // Samples span the requested axis only, include the selected point exactly, and retain nulls for uncomputable points.
  const selectedX = common[axis]
  const coordinates = [...new Set([
    ...Array.from({ length: 61 }, (_, index) => maximum * (index / 60)), selectedX,
    ...(axis === 'resistance' ? [95] : []),
  ])].sort((left, right) => left - right)
  const samples = coordinates.map(x => {
    if (x === selectedX) return { x, original: metrics(original), changed: metrics(changed) }
    const enemy = { ...common, [axis]: x }
    const before = evaluateDamageThreeComparisonEntry(entry, enemy, overrides, settings)
    const after = evaluateDamageThreeComparisonEntry(entry, enemy, overrides, changedSettings)
    // A failed side makes the point non-comparable. Do not draw an apparent advantage from a missing value.
    if (before.errors.length || after.errors.length || before.actualTargetCount !== after.actualTargetCount) {
      return { x, original: metrics(null), changed: metrics(null) }
    }
    return { x, original: metrics(before), changed: metrics(after) }
  })
  return { original, changed, errors: [], samples, axisMaximum: maximum }
}
