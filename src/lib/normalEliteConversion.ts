import type { EnemyAggregationScope } from '../components/EnemyAggregationScopeSelector'
import type { EnemyRecord } from '../types/enemy.ts'
import { buildEnemyHistogramObservations, type EnemyHistogramCounts } from './enemyHistogramCounts.ts'
import { calculateWeightedHistogram } from './enemyWeightedHistogram.ts'
import type { GraphExportConversionDocument } from './graphExportDraft.ts'
import { eligibleDefenseResistanceRows, type NormalEliteUnit } from './normalEliteStats.ts'

export const CONVERSION_VERSION = 'v1'
export const CONVERSION_VIEWS = [['chart', 'グラフ'], ['table', 'テーブル']] as const
export const CONVERSION_ENEMIES = [
  ['all', '全敵'], ['both', '通常敵＋エリート'], ['normal', '通常敵'], ['elite', 'エリート'],
] as const

export type ConversionEnemy = typeof CONVERSION_ENEMIES[number][0]

export interface ConversionSelection {
  scope: EnemyAggregationScope
  unit: NormalEliteUnit
  enemy: ConversionEnemy
  resistance: number
  mode: typeof CONVERSION_VIEWS[number][0]
}

export interface ConversionReference {
  count: number
  defenseMean: number
  defenseSd: number
  resistanceMean: number
  resistanceSd: number
}

export function isConversionSelection(value: unknown): value is ConversionSelection {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const { scope, unit, enemy, resistance, mode } = value as Partial<ConversionSelection>
  return (scope === 'main' || scope === 'all') && (unit === 'SPAWNS' || unit === 'TYPES')
    && CONVERSION_ENEMIES.some(([key]) => key === enemy)
    && typeof resistance === 'number' && Number.isInteger(resistance) && resistance >= 0 && resistance <= 100
    && CONVERSION_VIEWS.some(([key]) => key === mode)
}

export function isConversionReference(value: unknown): value is ConversionReference {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const reference = value as ConversionReference
  const { count, defenseMean, defenseSd, resistanceMean, resistanceSd } = reference
  if (![count, defenseMean, defenseSd, resistanceMean, resistanceSd].every(Number.isFinite)
    || count <= 0 || count > Number.MAX_SAFE_INTEGER || defenseSd <= 0 || resistanceSd <= 0) return false
  // Finite inputs can still overflow in a restored chart's coefficients or endpoints.
  return [0, 100].every(resistance => Object.values(getConversion(reference, resistance)).every(Number.isFinite))
}

export function buildConversionReference(
  rows: readonly EnemyRecord[],
  counts: EnemyHistogramCounts,
  unit: NormalEliteUnit,
  enemy: ConversionEnemy,
): ConversionReference | null {
  // Both axes must use the same spawned IDs, including when counting types.
  const eligible = eligibleDefenseResistanceRows(rows, counts).filter(({ levelType }) => {
    if (enemy === 'all') return true
    if (enemy === 'both') return levelType === 'NORMAL' || levelType === 'ELITE'
    return levelType === (enemy === 'normal' ? 'NORMAL' : 'ELITE')
  })
  const summarize = (key: 'defense' | 'magicResistance') =>
    calculateWeightedHistogram(buildEnemyHistogramObservations(eligible, row => row.stats[key], unit, counts))
  const defense = summarize('defense')
  const resistance = summarize('magicResistance')
  if (defense.minimum === defense.maximum || resistance.minimum === resistance.maximum) return null
  const reference = {
    count: defense.count,
    defenseMean: defense.mean, defenseSd: defense.standardDeviation,
    resistanceMean: resistance.mean, resistanceSd: resistance.standardDeviation,
  }
  return isConversionReference(reference) ? reference : null
}

export function buildOtherConversionReferences(
  rows: readonly EnemyRecord[],
  counts: EnemyHistogramCounts,
  unit: NormalEliteUnit,
  selected: ConversionEnemy,
) {
  const otherReferences: Partial<Record<ConversionEnemy, ConversionReference>> = {}
  for (const [enemy] of CONVERSION_ENEMIES) {
    if (enemy === selected) continue
    const reference = buildConversionReference(rows, counts, unit, enemy)
    if (!reference) return undefined
    otherReferences[enemy] = reference
  }
  return otherReferences
}

export function conversionDocuments(document: GraphExportConversionDocument): GraphExportConversionDocument[] {
  const { otherReferences, ...current } = document
  if (!otherReferences) return [document]
  const [scope, unit] = current.conditions
  const documents: GraphExportConversionDocument[] = []
  for (const [enemy, label] of CONVERSION_ENEMIES) {
    const reference = enemy === current.selection.enemy ? current.reference : otherReferences[enemy]
    if (!reference) return [current]
    documents.push({
      ...current, reference, selection: { ...current.selection, enemy }, conditions: [scope, unit, label],
    })
  }
  return documents
}

export function getConversion(reference: ConversionReference, resistance: number) {
  const { defenseMean, defenseSd, resistanceMean, resistanceSd } = reference
  const slope = defenseSd / resistanceSd
  const intercept = defenseMean - slope * resistanceMean
  const z = (resistance - resistanceMean) / resistanceSd
  const defense = defenseMean + defenseSd * z
  return { slope, intercept, zero: -intercept / slope, defense, resistance, z }
}

export function conversionRows(reference: ConversionReference, resistance: number) {
  const values = Array.from({ length: 11 }, (_, i) => i * 10)
  if (!values.includes(resistance)) values.push(resistance)
  return values.sort((a, b) => a - b).map(value => getConversion(reference, value))
}

function signedNumber(value: number, digits: number) {
  if (!Number.isFinite(value)) return '—'
  return value.toLocaleString('ja-JP', {
    signDisplay: 'exceptZero', minimumFractionDigits: digits, maximumFractionDigits: digits,
  }).replace('-', '−')
}

export function formatConversionNumber(value: number, digits = 2): string {
  return signedNumber(value, digits).replace('+', '')
}

export function formatConversionZ(value: number): string {
  return signedNumber(value, 3)
}
