import { getBlazeS3Sequence } from './blazeSkillHits.ts'
import {
  evaluateDamageThreeComparisonEntry, type DamageThreeComparisonCommon, type DamageThreeComparisonEntry,
} from './damageCalculatorThreeComparison.ts'
import type { CombatSkillProfile, TimedHit } from './damageThreeCombatClock.ts'
import { getTimedHit } from './damageThreeTimedHit.ts'

/** The single ground target stays in the front tile. The cast replaces ordinary swings.
 * Measured sequence: cuts at frames 42, 72, …, 252, explosion at 270, SP unlock at 300.
 */
export function buildTimedBlazeSkill(
  entries: readonly DamageThreeComparisonEntry[], common: DamageThreeComparisonCommon,
): CombatSkillProfile['skill'] | null {
  const cut = entries.find(entry => entry.stageId === 'normal')
  const burst = entries.find(entry => entry.stageId === 'end')
  if (!cut || !burst) return null
  const sequence = getBlazeS3Sequence(cut.skill.skillLevels[cut.levelIndex])
  if (!sequence) return null
  const scheduledHits: { offset: number; hit: TimedHit }[] = []
  for (const { offset, atkBonus } of sequence.cuts) {
    const hit = getTimedHit(evaluateDamageThreeComparisonEntry(cut, common, { 'guard.currentAtkBonus': atkBonus }))
    if (!hit) return null
    scheduledHits.push({ offset, hit })
  }
  const final = getTimedHit(evaluateDamageThreeComparisonEntry(burst, common))
  if (!final) return null
  scheduledHits.push({ offset: sequence.explosionOffset, hit: final })
  return { kind: 'DURATION', duration: sequence.duration, attack: null, scheduledHits }
}
