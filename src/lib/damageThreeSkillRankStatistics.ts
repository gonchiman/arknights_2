import { getAttributeStageLabel, type DamageThreeAttributeEntry } from './damageCalculatorThreeAttributeComparison.ts'
import { getDamageThreeMainAttackDetails, type EnemyDamageStatPair } from './damageCalculatorThreeAttributeTables.ts'
import { evaluateVirtualSkillRankRow, type DamageCell, type SkillRankEffectPolicy } from './damageThreeSkillRankMatrix.ts'
import type { EnemyResistanceThreshold } from './enemyDefenseResistance.ts'
import { calculateBoxPlotStatistics } from './enemyStatistics.ts'
import { createSkillJsonSelectionKey } from './skillJsonAnalysis.ts'

interface DamageQuartiles {
  q1: number
  median: number
  q3: number
}

export type AdvantageUnit = 'skill' | 'stage'

export interface AdvantageVotes {
  physicalWins: number
  ties: number
  artsWins: number
}

const DAMAGE_BIN_WIDTH = 500
const OVERFLOW_BIN_INDEX = 4000 / DAMAGE_BIN_WIDTH

interface DamageHistogramBin {
  lower: number
  upper: number | null
  physical: number
  arts: number
}

function createDamageHistogram(): DamageHistogramBin[] {
  return Array.from({ length: OVERFLOW_BIN_INDEX + 1 }, (_, index) => ({
    lower: index * DAMAGE_BIN_WIDTH,
    upper: index === OVERFLOW_BIN_INDEX ? null : (index + 1) * DAMAGE_BIN_WIDTH,
    physical: 0,
    arts: 0,
  }))
}

function damageBinIndex(value: number) {
  return Math.min(Math.floor(value / DAMAGE_BIN_WIDTH), OVERFLOW_BIN_INDEX)
}

export interface SkillRankStatistics extends AdvantageVotes {
  resistance: number
  defense: number | null
  count: number
  physical: DamageQuartiles | null
  arts: DamageQuartiles | null
  histogram: readonly DamageHistogramBin[]
  bySkill: AdvantageVotes & { count: number }
}

export interface SkillRankStageSample {
  skill: Pick<DamageThreeAttributeEntry['skill'], 'operatorId' | 'skillId' | 'skillIndex'>
  cells: readonly DamageCell[]
}

export interface NamedSkillRankStageSample extends SkillRankStageSample {
  key?: string
  stageGroupKey?: string
  finalAttack?: number | null
  skill: SkillRankStageSample['skill'] & Pick<DamageThreeAttributeEntry['skill'], 'operatorName' | 'skillName'>
    & Partial<Pick<DamageThreeAttributeEntry['skill'], 'profession' | 'rarity'>>
  stageLabel: string
}

export function isComparableDamage(cell: DamageCell): cell is { physical: number; arts: number } {
  return cell.physical !== null && cell.arts !== null && Number.isFinite(cell.physical) && Number.isFinite(cell.arts)
    && cell.physical >= 0 && cell.arts >= 0
}

export function getAdvantageOutcome(physical: number, arts: number): keyof AdvantageVotes {
  const tolerance = 1e-9 * Math.max(1, Math.abs(physical), Math.abs(arts))
  if (Math.abs(physical - arts) <= tolerance) return 'ties'
  return physical > arts ? 'physicalWins' : 'artsWins'
}

function quartiles(values: number[]): DamageQuartiles | null {
  const box = calculateBoxPlotStatistics(values)
  return box && { q1: box.firstQuartile, median: box.median, q3: box.thirdQuartile }
}

export function evaluateSkillRankStatisticsStage(
  entry: DamageThreeAttributeEntry,
  pairs: readonly EnemyDamageStatPair[],
  effectPolicy: SkillRankEffectPolicy | boolean = 'apply',
) {
  if (!entry.capability.supported) return null
  return evaluateVirtualSkillRankRow(entry, pairs, effectPolicy).cells
}

/** Use the evaluated main hit(s) at the shared DEF/RES zero reference, before mitigation. */
export function evaluateSkillRankStageSample(
  entry: DamageThreeAttributeEntry, pairs: readonly EnemyDamageStatPair[], effectPolicy: SkillRankEffectPolicy | boolean,
): NamedSkillRankStageSample | null {
  if (!entry.capability.supported) return null
  const { reference, cells } = evaluateVirtualSkillRankRow(entry, pairs, effectPolicy)
  let finalAttack: number | null = null
  if (!reference.errors.length) {
    try {
      const hits = getDamageThreeMainAttackDetails(reference).filter(hit => hit.expectedHitCount > 0)
      const attack = hits[0]?.attack
      if (attack != null && Number.isFinite(attack) && hits.every(hit => hit.attack === attack)) finalAttack = attack
    } catch (error) {
      // An unresolved main hit removes only the attack value; comparable enemy cells still count.
      if (!(error instanceof RangeError)) throw error
    }
  }
  return { key: entry.key, skill: entry.skill, stageLabel: getAttributeStageLabel(entry), cells, finalAttack,
    ...(entry.stageGroupKey ? { stageGroupKey: entry.stageGroupKey } : {}) }
}

export function summarizeSkillRankStatistics(
  pairs: readonly EnemyResistanceThreshold[],
  stages: Iterable<SkillRankStageSample>,
): SkillRankStatistics[] {
  const samples = pairs.map(({ resistance, defense }) => ({
    resistance, defense, physical: [] as number[], arts: [] as number[],
    histogram: createDamageHistogram(),
    stageVotes: { physicalWins: 0, ties: 0, artsWins: 0 },
    skills: new Map<string, AdvantageVotes>(),
  }))
  for (const { skill, cells } of stages) {
    const skillKey = createSkillJsonSelectionKey(skill)
    cells.forEach((cell, index) => {
      const sample = samples[index]
      if (!sample || sample.defense === null || !isComparableDamage(cell)) return
      const { physical, arts } = cell
      sample.physical.push(physical)
      sample.arts.push(arts)
      sample.histogram[damageBinIndex(physical)].physical++
      sample.histogram[damageBinIndex(arts)].arts++
      let votes = sample.skills.get(skillKey)
      if (!votes) {
        votes = { physicalWins: 0, ties: 0, artsWins: 0 }
        sample.skills.set(skillKey, votes)
      }
      const result = getAdvantageOutcome(physical, arts)
      votes[result]++
      sample.stageVotes[result]++
    })
  }
  return samples.map(({ resistance, defense, physical, arts, histogram, stageVotes, skills }) => {
    const bySkill = { count: skills.size, physicalWins: 0, ties: 0, artsWins: 0 }
    for (const votes of skills.values()) {
      const validStages = votes.physicalWins + votes.ties + votes.artsWins
      bySkill.physicalWins += votes.physicalWins / validStages
      bySkill.ties += votes.ties / validStages
      bySkill.artsWins += votes.artsWins / validStages
    }
    return { resistance, defense, count: physical.length, physical: quartiles(physical),
      arts: quartiles(arts), histogram, ...stageVotes, bySkill }
  })
}
