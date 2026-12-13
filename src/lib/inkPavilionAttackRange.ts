import snapshot from '../data/ink-pavilion/attack-ranges-v1.json' with { type: 'json' }
import type { OperatorTalentRecord } from '../types/skill.ts'
import { inkPavilion } from './inkPavilion.ts'
import type { InkPavilionAttackRangeView, InkPavilionPlacement, PlacementDirection } from './inkPavilionPlacement.ts'

const ranges = new Map(Object.entries(snapshot.ranges))

// The game stores offsets facing right, with positive rows pointing up.
// Board rows increase downwards from the top left.
function screenOffset(direction: PlacementDirection, up: number, forward: number): [number, number] {
  switch (direction) {
    case 'right': return [-up, forward]
    case 'down': return [forward, up]
    case 'left': return [up, -forward]
    case 'up': return [-forward, -up]
  }
}

export function getInkPavilionAttackCoverage(
  plan: readonly InkPavilionPlacement[],
  operators: ReadonlyMap<string, Pick<OperatorTalentRecord, 'operatorProfile'>>,
  view: InkPavilionAttackRangeView,
  selectedId: string | null,
) {
  const counts = inkPavilion.detail.grid.map(row => row.map(() => 0))
  let unavailable = 0
  for (const placement of plan) {
    if (view === 'none' || (view === 'selected' && placement.operatorId !== selectedId)) continue
    const rangeId = operators.get(placement.operatorId)?.operatorProfile.phases.at(-1)?.rangeId
    const offsets = rangeId && ranges.get(rangeId)
    if (!offsets) {
      unavailable++
      continue
    }
    for (const [up, forward] of offsets) {
      const [dy, dx] = screenOffset(placement.direction, up, forward)
      const row = counts[placement.row + dy]
      const col = placement.col + dx
      // Non-buildable tiles (including enemy entrances) can still be in range.
      if (row && col >= 0 && col < row.length) row[col]++
    }
  }
  return { counts, unavailable }
}
