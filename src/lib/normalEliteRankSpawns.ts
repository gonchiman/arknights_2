import type { EnemyRecord } from '../types/enemy.ts'
import { buildEnemyHistogramObservations, type EnemyHistogramCounts } from './enemyHistogramCounts.ts'
import { buildEnemyRatingHistogramBins } from './enemyRatingHistogram.ts'
import { ENEMY_STAT_METRICS } from './enemyStatMetrics.ts'
import { getEnemyRatingRanges } from './enemyStatRatings.ts'
import { eligibleDefenseResistanceRows } from './normalEliteStats.ts'

export const RANK_SPAWNS_VERSION = 'v2'
export const RANK_SPAWN_VIEWS = [
  ['counts', '出現回数'],
  ['byRank', 'ランク別の敵区分構成比'],
  ['byGroup', '敵区分別のランク構成比'],
] as const
export type RankSpawnView = typeof RANK_SPAWN_VIEWS[number][0]
export type RankSpawnMetric = 'defense' | 'magicResistance'

export function isRankSpawnView(value: unknown): value is RankSpawnView {
  return RANK_SPAWN_VIEWS.some(([key]) => key === value)
}

export function isRankSpawnMetric(value: unknown): value is RankSpawnMetric {
  return value === 'defense' || value === 'magicResistance'
}

export const RANK_SPAWN_METRICS: readonly (readonly [RankSpawnMetric, string])[] =
  ENEMY_STAT_METRICS.flatMap(({ key, label }) => isRankSpawnMetric(key) ? [[key, label] as const] : [])

export function rankSpawnTitle(metric: RankSpawnMetric, view: RankSpawnView = 'counts'): string {
  const label = RANK_SPAWN_METRICS.find(([key]) => key === metric)![1]
  switch (view) {
    case 'counts': return label + 'ランク別の敵出現回数'
    case 'byRank': return label + 'ランク別の敵区分構成比'
    case 'byGroup': return '敵区分別の' + label + 'ランク構成比'
  }
}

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

/** Shares use raw spawn counts. A missing denominator has no share, even when the numerator is zero. */
export function buildRankSpawnShares(bins: readonly RankSpawnBin[], view: Exclude<RankSpawnView, 'counts'>) {
  const normalTotal = bins.reduce((sum, bin) => sum + bin.normal, 0)
  const eliteTotal = bins.reduce((sum, bin) => sum + bin.elite, 0)
  const share = (count: number, denominator: number) => denominator === 0 ? null : count / denominator
  return bins.map(({ rating, normal, elite }) => {
    const total = normal + elite
    return {
      rating, total,
      normal: share(normal, view === 'byRank' ? total : normalTotal),
      elite: share(elite, view === 'byRank' ? total : eliteTotal),
    }
  })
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
