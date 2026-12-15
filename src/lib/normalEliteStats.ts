import type { EnemyRecord } from '../types/enemy.ts'
import { buildEnemyHistogramObservations, getEnemyCountWeight, type EnemyHistogramCounts } from './enemyHistogramCounts.ts'
import { ENEMY_STAT_METRICS, type EnemyStatKey } from './enemyStatMetrics.ts'
import type { NumericStatistics } from './enemyStatistics.ts'
import { calculateWeightedHistogram } from './enemyWeightedHistogram.ts'

export const NORMAL_ELITE_STATS_VERSION = 'v1'
export const NORMAL_ELITE_AGGREGATION_VERSION = 'v12'

export const NORMAL_ELITE_METRICS = ENEMY_STAT_METRICS

export type NormalEliteUnit = 'SPAWNS' | 'TYPES'
export type NormalEliteSummary = Pick<NumericStatistics,
  'count' | 'mean' | 'standardDeviation' | 'minimum' | 'firstQuartile' | 'median' | 'thirdQuartile' | 'maximum'>

interface GroupStats {
  total: number
  metrics: Record<EnemyStatKey, NormalEliteSummary>
}

export interface NormalEliteStats {
  normal: GroupStats
  elite: GroupStats
}

export function buildNormalEliteStats(
  rows: readonly EnemyRecord[],
  counts: EnemyHistogramCounts,
  unit: NormalEliteUnit,
): NormalEliteStats {
  // Even in TYPES mode, select only enemies that spawned in this scope.
  const eligible = rows.filter(({ id, stats }) => {
    const spawns = getEnemyCountWeight(id, 'SPAWNS', counts)
    return Number.isFinite(spawns) && spawns > 0
      && Number.isFinite(stats.defense) && Number.isFinite(stats.magicResistance)
  })

  function summarize(level: 'NORMAL' | 'ELITE'): GroupStats {
    const group = eligible.filter(enemy => enemy.levelType === level)
    const metrics = Object.fromEntries(NORMAL_ELITE_METRICS.map(({ key }) => {
      const values = buildEnemyHistogramObservations(group, enemy => enemy.stats[key], unit, counts)
      const { count, mean, standardDeviation, minimum, firstQuartile, median, thirdQuartile, maximum } =
        calculateWeightedHistogram(values)
      return [key, { count, mean, standardDeviation, minimum, firstQuartile, median, thirdQuartile, maximum }]
    })) as GroupStats['metrics']
    // Defense is required for every eligible ID. Other metrics can have fewer valid values.
    return { total: metrics.defense.count, metrics }
  }

  return { normal: summarize('NORMAL'), elite: summarize('ELITE') }
}
