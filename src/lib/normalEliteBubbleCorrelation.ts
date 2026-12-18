import {
  buildBubblePanels, visibleBubbleGroups,
  type BubbleData, type BubbleGroup, type BubbleLimit, type BubbleSelection,
} from './normalEliteBubbles.ts'
import { calculatePearsonCorrelation } from './pearsonCorrelation.ts'

export interface BubbleCorrelationRow {
  group: BubbleGroup | 'combined'
  spawns: number
  types: number
  spawnR: number | null
  typeR: number | null
}

export interface BubbleCorrelationSection {
  limit: BubbleLimit
  rows: BubbleCorrelationRow[]
}

function summarize(data: BubbleData, groups: readonly BubbleGroup[], limit: BubbleLimit) {
  // One group and a pooled selection both yield a single panel. Its points have
  // positive frequencies, including all IDs that share a coordinate.
  const [{ points, shown }] = buildBubblePanels(data, { groups, limit, mode: 'combined', focus: null })
  const r = calculatePearsonCorrelation(
    points.map(p => p.defense), points.map(p => p.resistance), points.map(p => p.count),
  )
  return { count: shown, r }
}

function correlationLayout(selection: BubbleSelection) {
  const selected = visibleBubbleGroups(selection.groups).map(([key]) => key)
  const groups: BubbleCorrelationRow['group'][] = [...selected]
  if (selected.length > 1) groups.push('combined')
  const limits: BubbleLimit[] = selection.limit === 'all' ? ['all'] : ['all', selection.limit]
  return { selected, groups, limits }
}

export function isBubbleCorrelationSnapshot(value: unknown, selection: BubbleSelection): value is BubbleCorrelationSection[] {
  const { groups, limits } = correlationLayout(selection)
  const validR = (r: unknown, count: number) =>
    r === null || (count > 1 && typeof r === 'number' && Math.abs(r) <= 1)
  return Array.isArray(value) && value.length === limits.length && value.every((section, i) => {
    if (section?.limit !== limits[i] || !Array.isArray(section.rows) || section.rows.length !== groups.length) return false
    return section.rows.every((row: BubbleCorrelationRow, j: number) =>
      row?.group === groups[j] && Number.isSafeInteger(row.types) && row.types >= 0
      && Number.isFinite(row.spawns) && row.spawns >= 0
      && validR(row.spawnR, row.spawns) && validR(row.typeR, row.types))
  })
}

export function buildBubbleCorrelations(
  spawns: BubbleData, types: BubbleData, selection: BubbleSelection,
): BubbleCorrelationSection[] {
  const { selected, groups, limits } = correlationLayout(selection)
  return limits.map(limit => ({
    limit,
    rows: groups.map(group => {
      const members = group === 'combined' ? selected : [group]
      const spawn = summarize(spawns, members, limit)
      const type = summarize(types, members, limit)
      return { group, spawns: spawn.count, types: type.count, spawnR: spawn.r, typeR: type.r }
    }),
  }))
}
