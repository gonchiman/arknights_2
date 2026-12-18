import type { RawSkillLevel } from '../types/skill.ts'

// The 9th ATK increase belongs to the explosion. The eight earlier bonuses
// are estimates, particularly for hits 1–4. Keep the unrounded values in DC3.
// https://gameludens.com/tool/arknightsdps/verify/ (Blaze S3, RE41)
export function getBlazeS3Sequence(level: RawSkillLevel | undefined) {
  const maxBonus = level?.blackboard?.find(item => item.key === 'atk')?.value
  if (level?.duration !== 10 || typeof maxBonus !== 'number' || !Number.isFinite(maxBonus) || maxBonus < 0) return undefined
  const cuts = Array.from({ length: 8 }, (_, index) => ({
    step: index + 1,
    offset: (42 + index * 30) / 30,
    atkBonus: maxBonus * (index + 1) / 9,
  }))
  return { cuts, explosionOffset: 9, duration: level.duration }
}
