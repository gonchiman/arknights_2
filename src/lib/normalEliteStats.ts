import type { EnemyRecord } from '../types/enemy.ts'
import { summarizeEnemyBoxplot, type EnemyBoxplotStatistics } from './enemyBoxplotComparison.ts'
import { buildEnemyHistogramObservations, getEnemyCountWeight, type EnemyHistogramCounts } from './enemyHistogramCounts.ts'
import { ENEMY_STAT_METRICS, type EnemyStatKey } from './enemyStatMetrics.ts'
import type { NumericStatistics } from './enemyStatistics.ts'
import { calculateWeightedHistogram } from './enemyWeightedHistogram.ts'

export const NORMAL_ELITE_STATS_VERSION = 'v2'
export const NORMAL_ELITE_AGGREGATION_VERSION = 'v12'

export const NORMAL_ELITE_METRICS = ENEMY_STAT_METRICS

export type NormalEliteUnit = 'SPAWNS' | 'TYPES'
export type NormalEliteSummary = Pick<NumericStatistics,
  'count' | 'mean' | 'standardDeviation' | 'minimum' | 'firstQuartile' | 'median' | 'thirdQuartile' | 'maximum'>

interface GroupStats {
  total: number
  metrics: Record<EnemyStatKey, NormalEliteSummary>
  boxes: Record<EnemyStatKey, EnemyBoxplotStatistics | null>
}

export interface NormalEliteStats {
  normal: GroupStats
  elite: GroupStats
}

export function eligibleDefenseResistanceRows(rows: readonly EnemyRecord[], counts: EnemyHistogramCounts) {
  // Even in TYPES mode, select only enemies that spawned in this scope.
  return rows.filter(({ id, stats }) => {
    const spawns = getEnemyCountWeight(id, 'SPAWNS', counts)
    return Number.isFinite(spawns) && spawns > 0
      && Number.isFinite(stats.defense) && Number.isFinite(stats.magicResistance)
  })
}

export function buildNormalEliteStats(
  rows: readonly EnemyRecord[],
  counts: EnemyHistogramCounts,
  unit: NormalEliteUnit,
): NormalEliteStats {
  const eligible = eligibleDefenseResistanceRows(rows, counts)

  function summarize(level: 'NORMAL' | 'ELITE'): GroupStats {
    const group = eligible.filter(enemy => enemy.levelType === level)
    const metrics = {} as GroupStats['metrics']
    const boxes = {} as GroupStats['boxes']
    for (const { key } of NORMAL_ELITE_METRICS) {
      const values = buildEnemyHistogramObservations(group, enemy => enemy.stats[key], unit, counts)
      const { count, mean, standardDeviation, minimum, firstQuartile, median, thirdQuartile, maximum } =
        calculateWeightedHistogram(values)
      metrics[key] = { count, mean, standardDeviation, minimum, firstQuartile, median, thirdQuartile, maximum }
      boxes[key] = summarizeEnemyBoxplot(values, metrics[key]).statistics
    }
    // Defense is required for every eligible ID. Other metrics can have fewer valid values.
    return { total: metrics.defense.count, metrics, boxes }
  }

  return { normal: summarize('NORMAL'), elite: summarize('ELITE') }
}
