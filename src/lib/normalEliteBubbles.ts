import type { EnemyRecord } from '../types/enemy.ts'
import { getEnemyCountWeight, type EnemyHistogramCounts } from './enemyHistogramCounts.ts'
import { buildConversionReference, isConversionReference, type ConversionReference } from './normalEliteConversion.ts'
import { eligibleDefenseResistanceRows } from './normalEliteStats.ts'

export const BUBBLES_VERSION = 'v2'

export const BUBBLE_GROUPS = [['normal', '通常敵'], ['elite', 'エリート'], ['boss', 'ボス']] as const
export type BubbleGroup = typeof BUBBLE_GROUPS[number][0]

export function visibleBubbleGroups(groups?: readonly BubbleGroup[]) {
  return BUBBLE_GROUPS.filter(([key]) => !groups || groups.includes(key))
}

export function isVisibleBubblePoint(point: BubblePoint, { limit, groups }: BubbleSelection) {
  return (limit === 'all' || point.defense <= limit) && (!groups || groups.some(key => point[key] > 0))
}

const GROUP_BY_LEVEL = { NORMAL: 'normal', ELITE: 'elite', BOSS: 'boss', UNKNOWN: null } as const

export interface BubblePoint {
  defense: number
  resistance: number
  normal: number
  elite: number
  boss: number
}

export interface BubbleData {
  points: BubblePoint[]
  reference: ConversionReference
}

export type BubbleLimit = 500 | 2000 | 'all'

export interface BubbleSelection {
  /** Drafts saved before the visibility controls show all three groups. */
  groups?: readonly BubbleGroup[]
  limit: BubbleLimit
  focus: Pick<BubblePoint, 'defense' | 'resistance'> | null
}

function comparePoints(a: BubblePoint, b: BubblePoint) {
  return a.resistance - b.resistance || a.defense - b.defense
}

export function buildBubbleData(rows: readonly EnemyRecord[], counts: EnemyHistogramCounts): BubbleData | null {
  const reference = buildConversionReference(rows, counts, 'SPAWNS', 'all')
  if (!reference) return null

  // Keep all coordinates so a change of scale preserves every group's denominator.
  const pairs = new Map<string, BubblePoint>()
  const seen = new Set<string>()
  for (const { id, levelType, stats } of eligibleDefenseResistanceRows(rows, counts)) {
    if (seen.has(id)) continue
    seen.add(id)
    const group = GROUP_BY_LEVEL[levelType]
    if (!group) continue
    const defense = stats.defense!
    const resistance = stats.magicResistance!
    const key = `${defense}/${resistance}`
    const point = pairs.get(key) ?? { defense, resistance, normal: 0, elite: 0, boss: 0 }
    point[group] += getEnemyCountWeight(id, 'SPAWNS', counts)
    pairs.set(key, point)
  }
  const data = { points: [...pairs.values()].sort(comparePoints), reference }
  return isBubbleData(data) ? data : null
}

export function isBubbleData(value: unknown): value is BubbleData {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const { reference, points } = value as Partial<BubbleData>
  if (!isConversionReference(reference) || !Array.isArray(points)) return false
  let normalTotal = 0
  let eliteTotal = 0
  let bossTotal = 0
  let previous: BubblePoint | undefined
  for (const point of points) {
    if (!point || typeof point !== 'object' || Array.isArray(point)) return false
    const { defense, resistance, normal, elite, boss } = point
    if (![defense, resistance, normal, elite, boss].every(Number.isFinite)
      || defense < 0 || defense > Number.MAX_SAFE_INTEGER || resistance < 0 || resistance > 100
      || normal < 0 || elite < 0 || boss < 0 || normal + elite + boss === 0
      || (previous && comparePoints(previous, point) >= 0)) return false
    normalTotal += normal
    eliteTotal += elite
    bossTotal += boss
    previous = point
  }
  return normalTotal > 0 && eliteTotal > 0 && bossTotal > 0
    && normalTotal + eliteTotal + bossTotal <= reference.count
}

export function isBubbleSelection(value: unknown, data: BubbleData): value is BubbleSelection {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const { limit, focus, groups } = value as Partial<BubbleSelection>
  if (limit !== 500 && limit !== 2000 && limit !== 'all') return false
  // Matching the canonical subset rejects duplicates, unknown keys and empty selections.
  if (groups !== undefined && (!Array.isArray(groups) || !groups.length
    || visibleBubbleGroups(groups).length !== groups.length)) return false
  if (focus === null) return true
  if (!focus || typeof focus !== 'object' || Array.isArray(focus)
    || !Number.isFinite(focus.defense) || !Number.isFinite(focus.resistance)) return false
  return data.points.some(point => point.defense === focus.defense && point.resistance === focus.resistance
    && isVisibleBubblePoint(point, { limit, groups, focus }))
}

export function bubbleMaxDefense(data: BubbleData, limit: BubbleLimit): number {
  if (limit !== 'all') return limit
  const maximum = data.points.reduce((max, point) => Math.max(max, point.defense), 4000)
  return Math.ceil(maximum / 500) * 500
}

export function bubbleRadius(share: number, tenPercentRadius: number): number {
  return tenPercentRadius * Math.sqrt(share / 0.1)
}
