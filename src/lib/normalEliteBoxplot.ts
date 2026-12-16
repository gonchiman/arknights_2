import type { EnemyBoxplotRange, EnemyBoxplotStatistics } from './enemyBoxplotComparison.ts'
import type { EnemyStatKey } from './enemyStatMetrics.ts'
import type { GraphExportNormalEliteBoxplotDocument } from './graphExportDraft.ts'
import { NORMAL_ELITE_METRICS, type NormalEliteStats, type NormalEliteUnit } from './normalEliteStats.ts'
import { normalEliteCountLabel } from './normalEliteStatsTable.ts'

const GROUPS = [['normal', '通常敵'], ['elite', 'エリート']] as const

export interface NormalEliteBoxSeries {
  key: keyof NormalEliteStats
  label: string
  validCount: number
  statistics: EnemyBoxplotStatistics | null
}

export function normalEliteBoxSeries(stats: NormalEliteStats, metric: EnemyStatKey): NormalEliteBoxSeries[] {
  return GROUPS.map(([key, label]) => ({
    key, label, validCount: stats[key].metrics[metric].count, statistics: stats[key].boxes[metric],
  }))
}

export function normalEliteBoxplotTitle(axisLabel: string) {
  return `通常敵・エリート　${axisLabel}の箱ひげ図`
}

// Keep the current metric in the original draft slot so its data is stored only once.
export function normalEliteOtherBoxSeries(stats: NormalEliteStats, selected: EnemyStatKey) {
  const otherSeries: Partial<Record<EnemyStatKey, NormalEliteBoxSeries[]>> = {}
  for (const { key } of NORMAL_ELITE_METRICS) {
    if (key === selected) continue
    const series = normalEliteBoxSeries(stats, key)
    if (!series.some(row => row.validCount > 0)) return undefined
    otherSeries[key] = series
  }
  return otherSeries
}

export function normalEliteBoxplotDocuments(document: GraphExportNormalEliteBoxplotDocument): GraphExportNormalEliteBoxplotDocument[] {
  const { otherSeries, ...current } = document
  if (!otherSeries) return [document]
  return NORMAL_ELITE_METRICS.map(({ key, axisLabel }) => key === current.selection.metric ? current : {
    ...current, title: normalEliteBoxplotTitle(axisLabel), series: otherSeries[key]!,
    selection: { ...current.selection, metric: key },
  })
}

export function normalEliteBoxCounts(series: NormalEliteBoxSeries, unit: NormalEliteUnit, range: EnemyBoxplotRange) {
  const count = series.statistics?.outlierCount
  const hidden = range === 'WHISKERS' && count ? '（非表示）' : ''
  return [
    '有効 ' + normalEliteCountLabel(series.validCount, unit),
    '外れ値' + hidden + ' ' + (count === undefined ? '—' : normalEliteCountLabel(count, unit)),
  ]
}

export function isNormalEliteBoxSeries(value: unknown): value is NormalEliteBoxSeries[] {
  if (!Array.isArray(value) || value.length !== GROUPS.length) return false
  return GROUPS.every(([key, label], index) => {
    const row = value[index] as NormalEliteBoxSeries | undefined
    if (row?.key !== key || row.label !== label || !Number.isFinite(row.validCount) || row.validCount < 0) return false
    const box = row.statistics
    if (row.validCount === 0) return box === null
    if (!box || !Array.isArray(box.outliers) || !Number.isFinite(box.mean) || !Number.isFinite(box.outlierCount)) return false
    const ordered = [box.minimum, box.firstQuartile, box.median, box.thirdQuartile, box.maximum]
    if (!ordered.every((n, i) => Number.isFinite(n) && (!i || n >= ordered[i - 1]))) return false
    if (!Number.isFinite(box.lowerWhisker) || !Number.isFinite(box.upperWhisker)
      || box.lowerWhisker < box.minimum || box.upperWhisker > box.maximum || box.lowerWhisker > box.upperWhisker) return false
    let count = 0
    for (const point of box.outliers) {
      if (!point || !Number.isFinite(point.value) || !Number.isFinite(point.count) || point.count <= 0
        || point.value < box.minimum || point.value > box.maximum
        || (point.value >= box.lowerWhisker && point.value <= box.upperWhisker)) return false
      count += point.count
    }
    return count === box.outlierCount && count <= row.validCount
  })
}
