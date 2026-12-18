import type { EnemyRecord } from '../types/enemy.ts'
import { getEnemyCountWeight, type EnemyHistogramCounts } from './enemyHistogramCounts.ts'
import { buildConversionReference, isConversionReference, type ConversionReference } from './normalEliteConversion.ts'
import { eligibleDefenseResistanceRows, type NormalEliteUnit } from './normalEliteStats.ts'

export const BUBBLES_VERSION = 'v4'
export const BUBBLE_MODES = [['split', '区分別'], ['combined', '合算']] as const
export type BubbleMode = typeof BUBBLE_MODES[number][0]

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

export const BUBBLE_LIMITS = [[500, '0～500'], [2000, '0～2,000'], ['all', '全範囲']] as const
export type BubbleLimit = typeof BUBBLE_LIMITS[number][0]
export const bubbleRangeLabel = (limit: BubbleLimit) => '防御力 ' + BUBBLE_LIMITS.find(([key]) => key === limit)![1]

export interface BubbleSelection {
  /** Legacy v2 drafts always use split panels and may omit the groups (all three). */
  mode?: BubbleMode
  /** v2 and v3 always count spawns. */
  unit?: NormalEliteUnit
  groups?: readonly BubbleGroup[]
  limit: BubbleLimit
  focus: Pick<BubblePoint, 'defense' | 'resistance'> | null
}

export interface BubblePlotPoint {
  defense: number
  resistance: number
  count: number
}

export function bubbleGroupLabel(selection: BubbleSelection) {
  const selected = visibleBubbleGroups(selection.groups)
  const combined = selection.mode === 'combined'
  if (combined && selected.length === BUBBLE_GROUPS.length) return '全敵'
  return selected.map(([, name]) => name).join(combined ? '＋' : '・')
}

export function buildBubblePanels(data: BubbleData, selection: BubbleSelection) {
  const selected = visibleBubbleGroups(selection.groups)
  const sets = selection.mode === 'combined' ? [selected] : selected.map(group => [group])
  const { limit, focus } = selection
  return sets.map(members => {
    const single = members.length === 1
    const group = single ? members[0][0] : members.length === BUBBLE_GROUPS.length ? 'all' : 'combined'
    const name = single ? members[0][1] : bubbleGroupLabel(selection)
    const points: BubblePlotPoint[] = []
    let focused: BubblePlotPoint | undefined
    let total = 0
    let shown = 0
    for (const point of data.points) {
      // Sum counts at the same coordinate before calculating any shares.
      const count = members.reduce((sum, [key]) => sum + point[key], 0)
      total += count
      const { defense, resistance } = point
      if (limit !== 'all' && defense > limit) continue
      const dot = { defense, resistance, count }
      if (focus && defense === focus.defense && resistance === focus.resistance) focused = dot
      if (count > 0) points.push(dot)
      shown += count
    }
    points.sort((a, b) => b.count - a.count)
    return { group, name, points, focused, total, shown }
  })
}

function comparePoints(a: BubblePoint, b: BubblePoint) {
  return a.resistance - b.resistance || a.defense - b.defense
}

export function buildBubbleData(
  rows: readonly EnemyRecord[], counts: EnemyHistogramCounts, unit: NormalEliteUnit = 'SPAWNS',
): BubbleData | null {
  const reference = buildConversionReference(rows, counts, unit, 'all')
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
    point[group] += getEnemyCountWeight(id, unit, counts)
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
  const { limit, focus, groups, mode, unit } = value as Partial<BubbleSelection>
  if (unit !== undefined && unit !== 'SPAWNS' && unit !== 'TYPES') return false
  if (mode !== undefined && !BUBBLE_MODES.some(([key]) => key === mode)) return false
  if (limit === undefined || !BUBBLE_LIMITS.some(([key]) => key === limit)) return false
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
