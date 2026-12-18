import type { EnemyRecord } from '../types/enemy.ts'
import { buildEnemyHistogramObservations, type EnemyHistogramCounts } from './enemyHistogramCounts.ts'
import { buildEnemyRatingHistogramBins } from './enemyRatingHistogram.ts'
import { ENEMY_STAT_METRICS } from './enemyStatMetrics.ts'
import { getEnemyRatingRanges } from './enemyStatRatings.ts'
import { eligibleDefenseResistanceRows } from './normalEliteStats.ts'

export const RANK_SPAWNS_VERSION = 'v1'
export type RankSpawnMetric = 'defense' | 'magicResistance'

export function isRankSpawnMetric(value: unknown): value is RankSpawnMetric {
  return value === 'defense' || value === 'magicResistance'
}

export const RANK_SPAWN_METRICS: readonly (readonly [RankSpawnMetric, string])[] =
  ENEMY_STAT_METRICS.flatMap(({ key, label }) => isRankSpawnMetric(key) ? [[key, label] as const] : [])

export interface RankSpawnBin {
  rating: string
  normal: number
  elite: number
}

export function buildRankSpawnBins(
  rows: readonly EnemyRecord[],
  counts: EnemyHistogramCounts,
  metric: RankSpawnMetric,
): RankSpawnBin[] {
  const eligible = eligibleDefenseResistanceRows(rows, counts)
  function summarize(level: 'NORMAL' | 'ELITE') {
    const group = eligible.filter(enemy => enemy.levelType === level)
    const observations = buildEnemyHistogramObservations(group, enemy => enemy.stats[metric], 'SPAWNS', counts)
    return buildEnemyRatingHistogramBins(observations, metric)
  }

  const normal = summarize('NORMAL')
  const elite = summarize('ELITE')
  return normal.map(({ rating, count }, index) => ({ rating, normal: count, elite: elite[index].count }))
}

export function isRankSpawnBins(value: unknown, metric: RankSpawnMetric): value is RankSpawnBin[] {
  if (!Array.isArray(value) || !isRankSpawnMetric(metric)) return false
  const ranges = getEnemyRatingRanges(metric)
  if (value.length !== ranges.length) return false

  let normal = 0
  let elite = 0
  for (const [index, bin] of value.entries()) {
    if (!bin || typeof bin !== 'object' || Array.isArray(bin) || bin.rating !== ranges[index].rating
      || !Number.isSafeInteger(bin.normal) || bin.normal < 0
      || !Number.isSafeInteger(bin.elite) || bin.elite < 0) return false
    normal += bin.normal
    elite += bin.elite
  }
  return normal > 0 && elite > 0 && Number.isSafeInteger(normal + elite)
}
