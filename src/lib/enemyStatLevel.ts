import type { EnemyRecord, EnemyStats } from '../types/enemy'
import { buildEnemyHistogramObservations, type EnemyHistogramCounts } from './enemyHistogramCounts.ts'
import type { WeightedHistogramObservation } from './enemyWeightedHistogram.ts'

export const ENEMY_STAT_LEVEL_VERSION = 'v1'
export const ENEMY_STAT_LEVEL_AGGREGATION_VERSION = 'v12'
export const ENEMY_STAT_LEVEL_DEFAULT_SCOPE = 'main'
export const ENEMY_STAT_LEVEL_AT_OR_BELOW_LABEL = '選択値以下の出現割合'
export const ENEMY_STAT_LEVEL_AT_OR_ABOVE_LABEL = '出現順位'

export const ENEMY_STAT_LEVEL_CHART_VIEWS = [
  ['breakdown', '内訳'],
  ['atOrBelow', '選択値以下'],
  ['atOrAbove', '上位'],
] as const

export type EnemyStatLevelChartMode = (typeof ENEMY_STAT_LEVEL_CHART_VIEWS)[number][0]

export const ENEMY_STAT_LEVEL_METRICS = [
  { key: 'defense', label: '防御力' },
  { key: 'magicResistance', label: '術耐性' },
] as const

type EnemyStatLevelMetricDefinition = (typeof ENEMY_STAT_LEVEL_METRICS)[number]
export type EnemyStatLevelMetric = EnemyStatLevelMetricDefinition['key']

export interface EnemyStatLevelSplit {
  count: number
  share: number
}

export interface EnemyStatLevelDistribution {
  lower: EnemyStatLevelSplit
  equal: EnemyStatLevelSplit
  higher: EnemyStatLevelSplit
}

export interface EnemyStatLevelRow {
  key: EnemyStatLevelMetric
  label: EnemyStatLevelMetricDefinition['label']
  value: number | null
  rating: string | null
  distribution: EnemyStatLevelDistribution | null
}

export interface EnemyStatLevelResult {
  total: number
  rows: readonly [EnemyStatLevelRow, EnemyStatLevelRow]
}

const isStatValue = (value: number | null | undefined): value is number =>
  typeof value === 'number' && Number.isFinite(value)
const hasPositiveWeight = (weight: number) => Number.isFinite(weight) && weight > 0

export function hasEnemyStatLevelStats(stats: EnemyStats): boolean {
  return isStatValue(stats.defense) || isStatValue(stats.magicResistance)
}

function buildRow(
  enemy: EnemyRecord,
  { key, label }: EnemyStatLevelMetricDefinition,
  observations: readonly WeightedHistogramObservation[],
  total: number,
): EnemyStatLevelRow {
  const value = enemy.stats[key]
  if (!isStatValue(value)) return { key, label, value: null, rating: null, distribution: null }

  let lower = 0
  let equal = 0
  let higher = 0
  for (const observation of observations) {
    if (!isStatValue(observation.value) || !hasPositiveWeight(observation.weight)) continue
    if (observation.value < value) lower += observation.weight
    else if (observation.value === value) equal += observation.weight
    else higher += observation.weight
  }
  const split = (count: number) => ({ count, share: count / total })
  return {
    key, label, value, rating: key === 'defense' ? enemy.ratings.defense : enemy.ratings.resistance,
    distribution: { lower: split(lower), equal: split(equal), higher: split(higher) },
  }
}

export function buildEnemyStatLevels(
  enemy: EnemyRecord,
  rows: readonly EnemyRecord[],
  counts: EnemyHistogramCounts,
): EnemyStatLevelResult | null {
  if (!hasEnemyStatLevelStats(enemy.stats)) return null

  const eligible = rows.filter(({ stats }) => isStatValue(stats.defense) && isStatValue(stats.magicResistance))
  const defense = buildEnemyHistogramObservations(eligible, ({ stats }) => stats.defense, 'SPAWNS', counts)
  const total = defense.reduce((sum, { weight }) => hasPositiveWeight(weight) ? sum + weight : sum, 0)
  if (!Number.isFinite(total) || total === 0) return null

  const resistance = buildEnemyHistogramObservations(eligible, ({ stats }) => stats.magicResistance, 'SPAWNS', counts)
  const [defenseMetric, resistanceMetric] = ENEMY_STAT_LEVEL_METRICS
  return {
    total,
    rows: [buildRow(enemy, defenseMetric, defense, total), buildRow(enemy, resistanceMetric, resistance, total)],
  }
}
