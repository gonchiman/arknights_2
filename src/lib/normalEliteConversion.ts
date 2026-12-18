import type { EnemyAggregationScope } from '../components/EnemyAggregationScopeSelector.tsx'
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
export const CONVERSION_LINES = [
  ['normal', '通常敵'], ['elite', 'エリート'], ['both', '合算'], ['all', '全敵'],
] as const

export type ConversionEnemy = typeof CONVERSION_ENEMIES[number][0]

export interface ConversionSelection {
  scope: EnemyAggregationScope
  unit: NormalEliteUnit
  enemy: ConversionEnemy | ConversionEnemy[]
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

export interface ConversionSeries {
  enemy: ConversionEnemy
  label: string
  reference: ConversionReference
}

export function isConversionEnemy(value: unknown): value is ConversionEnemy {
  return CONVERSION_ENEMIES.some(([key]) => key === value)
}

export function isConversionSelection(value: unknown): value is ConversionSelection {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const { scope, unit, enemy, resistance, mode } = value as Partial<ConversionSelection>
  return (scope === 'main' || scope === 'all') && (unit === 'SPAWNS' || unit === 'TYPES')
    && (Array.isArray(enemy)
      ? enemy.length >= 2 && enemy.length <= CONVERSION_LINES.length
        && new Set(enemy).size === enemy.length && Array.from(enemy).every(isConversionEnemy)
      : isConversionEnemy(enemy))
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

export function buildConversionReferences(
  rows: readonly EnemyRecord[],
  counts: EnemyHistogramCounts,
  unit: NormalEliteUnit,
): Partial<Record<ConversionEnemy, ConversionReference>> {
  const references: Partial<Record<ConversionEnemy, ConversionReference>> = {}
  for (const [enemy] of CONVERSION_ENEMIES) {
    const reference = buildConversionReference(rows, counts, unit, enemy)
    if (reference) references[enemy] = reference
  }
  return references
}

function selectedLines(enemy: ConversionSelection['enemy']) {
  const selected = Array.isArray(enemy) ? enemy : [enemy]
  return CONVERSION_LINES.filter(([key]) => selected.includes(key))
}

export function conversionSelectionLabel(enemy: ConversionSelection['enemy']): string {
  if (!Array.isArray(enemy)) return CONVERSION_ENEMIES.find(([key]) => key === enemy)![1]
  return selectedLines(enemy).map(([, label]) => label).join('・')
}

// The first selection occupies the original single-image reference slot.
function referenceFor(document: GraphExportConversionDocument, enemy: ConversionEnemy) {
  const selected = document.selection.enemy
  const first = Array.isArray(selected) ? selected[0] : selected
  return enemy === first ? document.reference : document.otherReferences?.[enemy]
}

export function conversionSeries(document: GraphExportConversionDocument): ConversionSeries[] {
  const series: ConversionSeries[] = []
  for (const [enemy, label] of selectedLines(document.selection.enemy)) {
    const reference = referenceFor(document, enemy)
    if (!reference) return []
    series.push({ enemy, label, reference })
  }
  return series
}

export function conversionDocuments(document: GraphExportConversionDocument): GraphExportConversionDocument[] {
  const { otherReferences, ...current } = document
  if (!otherReferences) return [document]
  const [scope, unit] = current.conditions
  const documents: GraphExportConversionDocument[] = []
  for (const [enemy, label] of CONVERSION_ENEMIES) {
    const reference = referenceFor(document, enemy)
    if (!reference) return [Array.isArray(current.selection.enemy) ? document : current]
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

export function conversionResistances(resistance: number): number[] {
  const values = Array.from({ length: 11 }, (_, i) => i * 10)
  if (!values.includes(resistance)) values.push(resistance)
  return values.sort((a, b) => a - b)
}

export function conversionRows(reference: ConversionReference, resistance: number) {
  return conversionResistances(resistance).map(value => getConversion(reference, value))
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

export function formatConversionDifference(value: number): string {
  return signedNumber(value, 2)
}

export function formatConversionZ(value: number): string {
  return signedNumber(value, 3)
}
