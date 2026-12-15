import type { EnemyAggregationScope } from '../components/EnemyAggregationScopeSelector'
import type { EnemyStatKey, EnemyStatMetric } from './enemyStatMetrics.ts'
import {
  NORMAL_ELITE_METRICS, type NormalEliteStats, type NormalEliteSummary, type NormalEliteUnit,
} from './normalEliteStats.ts'

export const NORMAL_ELITE_VIEWS = [['list', '一覧'], ['detail', '個別']] as const
export const NORMAL_ELITE_UNITS = [['SPAWNS', '出現回数'], ['TYPES', '種類数']] as const
export const NORMAL_ELITE_STATISTICS = [
  ['median', '中央値'], ['mean', '平均値'], ['standardDeviation', '標準偏差'],
  ['minimum', '最小値'], ['firstQuartile', '第1四分位数'], ['thirdQuartile', '第3四分位数'],
  ['maximum', '最大値'], ['count', '有効件数'],
] as const satisfies readonly (readonly [keyof NormalEliteSummary, string])[]

export interface NormalEliteStatsSelection {
  scope: EnemyAggregationScope
  unit: NormalEliteUnit
  mode: typeof NORMAL_ELITE_VIEWS[number][0]
  metric: EnemyStatKey
  statistic: keyof NormalEliteSummary
}

export const DEFAULT_NORMAL_ELITE_SELECTION: NormalEliteStatsSelection = {
  scope: 'main', unit: 'SPAWNS', mode: 'list', metric: 'defense', statistic: 'median',
}

export function isNormalEliteStatsSelection(value: unknown): value is NormalEliteStatsSelection {
  if (!value || typeof value !== 'object') return false
  const selection = value as Partial<NormalEliteStatsSelection>
  return (selection.scope === 'main' || selection.scope === 'all')
    && NORMAL_ELITE_UNITS.some(([key]) => selection.unit === key)
    && NORMAL_ELITE_VIEWS.some(([key]) => selection.mode === key)
    && NORMAL_ELITE_METRICS.some(({ key }) => selection.metric === key)
    && NORMAL_ELITE_STATISTICS.some(([key]) => selection.statistic === key)
}

const DETAIL_ORDER: readonly (keyof NormalEliteSummary)[] = [
  'count', 'mean', 'standardDeviation', 'minimum', 'firstQuartile', 'median', 'thirdQuartile', 'maximum',
]
const labels = new Map<keyof NormalEliteSummary, string>(NORMAL_ELITE_STATISTICS)
const countFormatter = new Intl.NumberFormat('ja-JP', { maximumFractionDigits: 3 })
export const normalEliteCountLabel = (count: number, unit: NormalEliteUnit) =>
  countFormatter.format(count) + (unit === 'SPAWNS' ? '回' : '種類')

/** Both the page and PNG consume these cells. Calculate differences before rounding either group. */
export function buildNormalEliteStatsTable(stats: NormalEliteStats, selection: NormalEliteStatsSelection) {
  const { mode, statistic, unit } = selection
  const metric = NORMAL_ELITE_METRICS.find(item => item.key === selection.metric)!
  const detail = mode === 'detail'
  function makeRow(item: EnemyStatMetric<EnemyStatKey>, key: keyof NormalEliteSummary) {
    const normal = stats.normal.metrics[item.key][key]
    const elite = stats.elite.metrics[item.key][key]
    const difference = normal === null || elite === null ? null : elite - normal
    const suffix = key === 'count' ? (unit === 'SPAWNS' ? '回' : '種類') : item.suffix
    const label = detail
      ? labels.get(key)! + (suffix ? `（${suffix}）` : '')
      : key === 'count' ? item.label : item.axisLabel
    const digits = key === 'count' ? 3 : key === 'standardDeviation' || key === 'mean' ? item.summaryDigits : 2
    const format = (value: number | null, signed = false) => {
      if (value === null) return '—'
      const text = Math.abs(value).toLocaleString('ja-JP', { maximumFractionDigits: digits })
      if (text === '0') return text
      return (value < 0 ? '−' : signed ? '+' : '') + text
    }
    return [label, format(normal), format(elite), format(difference, true)]
  }
  const rows = detail ? DETAIL_ORDER.map(key => makeRow(metric, key))
    : NORMAL_ELITE_METRICS.map(item => makeRow(item, statistic))
  const columns = [
    { label: detail ? '統計量' : 'ステータス' },
    { label: '通常敵', numeric: true }, { label: 'エリート', numeric: true },
    { label: '差（エリート − 通常敵）', numeric: true },
  ]
  const title = detail ? `通常敵・エリート　${metric.label}の基本統計量`
    : `通常敵・エリート　ステータス比較　${labels.get(statistic)}`
  return { title, table: { columns, rows } }
}
