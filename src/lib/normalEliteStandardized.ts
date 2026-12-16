import type { EnemyStatMetric } from './enemyStatMetrics.ts'
import { NORMAL_ELITE_METRICS, type NormalEliteStats, type NormalEliteSummary } from './normalEliteStats.ts'

export const STANDARDIZED_STATS_VERSION = 'v1'
export type StandardizedStatistic = 'mean' | 'median'

export interface StandardizedRow {
  key: 'maxHp' | 'defense' | 'magicResistance'
  label: string
  normalCount: number
  eliteCount: number
  normalRaw: number | null
  eliteRaw: number | null
  normalZ: number | null
  eliteZ: number | null
  difference: number | null
}

export const STANDARDIZED_METRICS = NORMAL_ELITE_METRICS.filter(
  (metric): metric is EnemyStatMetric<StandardizedRow['key']> =>
    metric.key === 'maxHp' || metric.key === 'defense' || metric.key === 'magicResistance',
)

// Combine the two populations using the valid weight of this metric. The variance
// includes both the spread within each group and the distance between their means.
function combinedReference(a: NormalEliteSummary, b: NormalEliteSummary) {
  if (a.count <= 0 || b.count <= 0 || a.mean === null || b.mean === null
    || a.standardDeviation === null || b.standardDeviation === null
    || a.standardDeviation < 0 || b.standardDeviation < 0) return null
  if (a.minimum === a.maximum && b.minimum === b.maximum && a.minimum === b.minimum) return null
  const total = a.count + b.count
  const mean = (a.count * a.mean + b.count * b.mean) / total
  const variance = (a.count * (a.standardDeviation ** 2 + (a.mean - mean) ** 2)
    + b.count * (b.standardDeviation ** 2 + (b.mean - mean) ** 2)) / total
  if (!Number.isFinite(variance) || variance <= 0) return null
  return { mean, sd: Math.sqrt(variance) }
}

export function buildStandardizedRows(stats: NormalEliteStats, statistic: StandardizedStatistic): StandardizedRow[] {
  return STANDARDIZED_METRICS.map(({ key, label }) => {
    const normal = stats.normal.metrics[key]
    const elite = stats.elite.metrics[key]
    const reference = combinedReference(normal, elite)
    const normalRaw = Number.isFinite(normal[statistic]) ? normal[statistic] : null
    const eliteRaw = Number.isFinite(elite[statistic]) ? elite[statistic] : null
    const normalZ = reference && normalRaw !== null ? (normalRaw - reference.mean) / reference.sd : null
    const eliteZ = reference && eliteRaw !== null ? (eliteRaw - reference.mean) / reference.sd : null
    return {
      key, label, normalCount: normal.count, eliteCount: elite.count,
      normalRaw, eliteRaw, normalZ, eliteZ,
      difference: normalZ === null || eliteZ === null ? null : eliteZ - normalZ,
    }
  })
}

const rawFormatter = new Intl.NumberFormat('ja-JP', { maximumFractionDigits: 1 })
const zFormatter = new Intl.NumberFormat('ja-JP', {
  signDisplay: 'exceptZero', minimumFractionDigits: 2, maximumFractionDigits: 2,
})

export function formatRaw(value: number | null): string {
  return value !== null && Number.isFinite(value) ? rawFormatter.format(value) : '—'
}

export function formatZ(value: number | null): string {
  return value !== null && Number.isFinite(value) ? zFormatter.format(value).replace('-', '−') : '—'
}
