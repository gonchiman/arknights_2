import { PHYSICAL_ARTS_ENEMY_DAMAGE_TOTALS_V4 } from './physicalArtsEnemyDamageTotalsV4.ts'

export const {
  minPercentage: SKILL_DAMAGE_RATE_MIN,
  maxPercentage: SKILL_DAMAGE_RATE_MAX,
  binWidthPercentagePoints: SKILL_DAMAGE_RATE_BIN_WIDTH,
} = PHYSICAL_ARTS_ENEMY_DAMAGE_TOTALS_V4.histogram

interface SkillDamageRateBin {
  lower: number
  upper: number
  count: number
}

export interface SkillDamageRateHistogram {
  bins: readonly SkillDamageRateBin[]
  skillCount: number
  ties: number
  below: number
  above: number
  unavailable: number
}

export function summarizeSkillDamageRateHistogram(rates: readonly (number | null)[]): SkillDamageRateHistogram {
  const binCount = (SKILL_DAMAGE_RATE_MAX - SKILL_DAMAGE_RATE_MIN) / SKILL_DAMAGE_RATE_BIN_WIDTH
  const bins = Array.from({ length: binCount }, (_, index) => {
    const lower = SKILL_DAMAGE_RATE_MIN + index * SKILL_DAMAGE_RATE_BIN_WIDTH
    return { lower, upper: lower + SKILL_DAMAGE_RATE_BIN_WIDTH, count: 0 }
  })
  let ties = 0
  let below = 0
  let above = 0
  let unavailable = 0

  for (const rate of rates) {
    if (rate === null || !Number.isFinite(rate)) unavailable++
    else if (rate === 0) ties++
    else if (rate < SKILL_DAMAGE_RATE_MIN / 100) below++
    else if (rate >= SKILL_DAMAGE_RATE_MAX / 100) above++
    else {
      // Compare in the input's fractional unit to keep nominal boundaries such as −55% exact.
      const index = bins.findIndex(bin => rate < bin.upper / 100)
      bins[index].count++
    }
  }

  return { bins, skillCount: rates.length, ties, below, above, unavailable }
}
