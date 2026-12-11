import type { EnemySpawnPopulation } from './damageThreeEnemySpawnAdvantage.ts'
import { getAdvantageOutcome, isComparableDamage, type SkillRankStageSample } from './damageThreeSkillRankStatistics.ts'
import { calculateWeightedPercentile, type WeightedHistogramObservation } from './enemyWeightedHistogram.ts'
import { createSkillJsonSelectionKey } from './skillJsonAnalysis.ts'

export const RELATIVE_DAMAGE_OUTPUT_KINDS = ['NORMAL', 'NEXT_ATTACK', 'COUNTER', 'SKILL_ACTION'] as const
export type RelativeDamageOutputKind = typeof RELATIVE_DAMAGE_OUTPUT_KINDS[number]

export const RELATIVE_DAMAGE_MARGIN_BIN_WIDTH = 10
const LIMIT = 100
const BINS_PER_SIDE = LIMIT / RELATIVE_DAMAGE_MARGIN_BIN_WIDTH

export interface RelativeDamageMarginBin {
  lower: number
  upper: number
  votes: number
}

export interface RelativeDamageMarginWinner {
  votes: number
  median: number | null
  p90: number | null
}

export interface RelativeDamageMarginResult {
  bins: readonly RelativeDamageMarginBin[]
  physical: RelativeDamageMarginWinner
  arts: RelativeDamageMarginWinner
  ties: number
  totalVotes: number
  skillCount: number
  stageCount: number
}

export function isRelativeDamageOutputKind(value: unknown): value is RelativeDamageOutputKind {
  return RELATIVE_DAMAGE_OUTPUT_KINDS.some(kind => kind === value)
}

function summarizeWinner(observations: readonly WeightedHistogramObservation[]): RelativeDamageMarginWinner {
  return {
    votes: observations.reduce((sum, { weight }) => sum + weight, 0),
    median: calculateWeightedPercentile(observations, 50),
    p90: calculateWeightedPercentile(observations, 90),
  }
}

export function summarizeRelativeDamageMargins(
  pairs: readonly EnemySpawnPopulation['pairs'][number][], stages: readonly SkillRankStageSample[],
): RelativeDamageMarginResult {
  const weightedPairs = pairs.flatMap(({ spawnCount }, index) =>
    Number.isFinite(spawnCount) && spawnCount > 0 ? [{ index, spawnCount }] : [])
  const skills = new Map<string, SkillRankStageSample[]>()
  let stageCount = 0
  for (const stage of stages) {
    if (!weightedPairs.some(({ index }) => {
      const cell = stage.cells[index]
      return cell !== undefined && isComparableDamage(cell)
    })) continue
    const key = createSkillJsonSelectionKey(stage.skill)
    const group = skills.get(key)
    if (group) group.push(stage)
    else skills.set(key, [stage])
    stageCount++
  }

  const bins = Array.from({ length: BINS_PER_SIDE * 2 }, (_, index) => ({
    lower: (index - BINS_PER_SIDE) * RELATIVE_DAMAGE_MARGIN_BIN_WIDTH,
    upper: (index - BINS_PER_SIDE + 1) * RELATIVE_DAMAGE_MARGIN_BIN_WIDTH,
    votes: 0,
  }))
  const observations = { physical: [] as WeightedHistogramObservation[], arts: [] as WeightedHistogramObservation[] }
  let ties = 0
  let totalVotes = 0
  for (const group of skills.values()) {
    for (const { spawnCount, index } of weightedPairs) {
      const comparisons = group.flatMap(({ cells }) => {
        const cell = cells[index]
        return cell !== undefined && isComparableDamage(cell) ? [cell] : []
      })
      if (!comparisons.length) continue
      totalVotes += spawnCount
      // Like the existing vote analysis, each enemy's appearance contributes
      // one vote per skill, split across the stages comparable on that enemy.
      const weight = spawnCount / comparisons.length
      for (const { physical, arts } of comparisons) {
        const outcome = getAdvantageOutcome(physical, arts)
        if (outcome === 'ties') {
          ties += weight
          continue
        }
        const margin = Math.abs(physical - arts) / Math.max(physical, arts) * LIMIT
        const side = outcome === 'physicalWins' ? 'physical' : 'arts'
        observations[side].push({ value: margin, weight })
        // Assign by magnitude before mirroring so that opposite signs agree on
        // boundaries. The additive tolerance only offsets floating-point error at an edge.
        const offset = Math.min(
          Math.floor((margin + Number.EPSILON * LIMIT) / RELATIVE_DAMAGE_MARGIN_BIN_WIDTH), BINS_PER_SIDE - 1,
        )
        const bin = side === 'physical' ? BINS_PER_SIDE + offset : BINS_PER_SIDE - 1 - offset
        bins[bin].votes += weight
      }
    }
  }

  return {
    bins, physical: summarizeWinner(observations.physical), arts: summarizeWinner(observations.arts),
    ties, totalVotes, skillCount: skills.size, stageCount,
  }
}
