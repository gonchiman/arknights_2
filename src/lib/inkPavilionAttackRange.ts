import snapshot from '../data/ink-pavilion/attack-ranges-v1.json' with { type: 'json' }
import normalRangeRules from '../data/ink-pavilion/normal-range-skills-v2.json' with { type: 'json' }
import type { OperatorTalentRecord, SkillRecord } from '../types/skill.ts'
import { inkPavilion } from './inkPavilion.ts'
import type { InkPavilionAttackRangeView, InkPavilionPlacement, PlacementDirection } from './inkPavilionPlacement.ts'

const ranges = new Map(Object.entries(snapshot.ranges))
const normalRangeExceptions = new Set(Object.values(normalRangeRules.exceptions).flat())
const { grid } = inkPavilion.detail
const columns = grid[0].length
const boardCells = grid.flatMap((row, y) => row.map((_, x) => y * columns + x))
type RangeSkill = Pick<SkillRecord, 'skillId' | 'raw'>
type Range = number[][] | 'global' | undefined

// The targeting area of the active skill, not splash damage or subsequent bounces.
const globalSkills = new Set([
  'skchr_gdglow_3', 'skchr_glaze_2', 'skchr_agoat2_3', 'skchr_whitw2_1', 'skchr_whitw2_3',
])
// A single operator-centred template cannot represent these skills reliably.
const unresolvedSkills = new Set([
  // Summons, relocation, traps and placed objects.
  'skchr_otter_1', 'skchr_otter_2', 'skchr_mitm_1', 'skchr_monstr_3', 'skchr_wang_3',
  'skchr_ulpia_3', 'skchr_chen3_2', 'skchr_swire2_1', 'skchr_swire2_2', 'skchr_swire2_3',
  // Different ranges across stages or activations.
  'skchr_vvana_3', 'skchr_mudrok_3', 'skchr_texas2_2', 'skchr_crosly_2',
  // The supplied range belongs to a secondary effect or support action.
  'skchr_swire_1', 'skchr_strong_2', 'skchr_blemsh_1', 'skchr_blemsh_2', 'skchr_blemsh_3',
  'skchr_shu_3', 'skchr_nian_3', 'skchr_ghost2_1', 'skchr_elysm_2', 'skchr_bison_2',
  'skchr_zebra_2', 'skchr_sleach_2', 'skchr_myrtle_2', 'skchr_wanqin_2',
])

function skillRange({ skillId, raw }: RangeSkill, normalId: string | null | undefined): Range {
  if (unresolvedSkills.has(skillId)) return undefined
  if (globalSkills.has(skillId)) return 'global'
  if (skillId === 'skchr_fartth_3') {
    return Array.from({ length: Math.max(columns, grid.length) }, (_, i) => [0, i])
  }
  if (raw.rangeId != null) return ranges.get(raw.rangeId)
  const normal = normalId ? ranges.get(normalId) : undefined
  if (!normal) return undefined
  const extension = Array.isArray(raw.blackboard)
    ? raw.blackboard.find(entry => entry.key === 'ability_range_forward_extend') : undefined
  if (extension) {
    const extra = extension.value
    // Only extend known rectangular footprints. Do not infer how an irregular edge changes.
    if (!normalId || !['1-1', '2-2', '3-3', '3-6', '3-10'].includes(normalId)
      || !extra || !Number.isSafeInteger(extra) || extra < 1 || extra > Math.max(columns, grid.length)) return undefined
    const front = Math.max(...normal.map(([, forward]) => forward))
    return normal.concat(normal.filter(([, forward]) => forward === front)
      .flatMap(([up]) => Array.from({ length: extra }, (_, i) => [up, front + i + 1])))
  }
  // Inherit the targeting range even if the skill changes splash radius or target count.
  return normalRangeExceptions.has(skillId) ? undefined : normal
}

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

function rangeCells(placement: InkPavilionPlacement, range: Range): number[] | null {
  if (range === 'global') return boardCells
  if (!range) return null
  const cells: number[] = []
  for (const [up, forward] of range) {
    const [dy, dx] = screenOffset(placement.direction, up, forward)
    const row = placement.row + dy
    const col = placement.col + dx
    // Non-buildable tiles (including enemy entrances) can still be in range.
    if (grid[row]?.[col] !== undefined) cells.push(row * columns + col)
  }
  return cells
}

export function getInkPavilionAttackCoverage(
  plan: readonly InkPavilionPlacement[],
  operators: ReadonlyMap<string, Pick<OperatorTalentRecord, 'operatorProfile'>>,
  view: InkPavilionAttackRangeView,
  selectedId: string | null,
  skillsByOperator?: ReadonlyMap<string, readonly RangeSkill[]>,
) {
  const counts = grid.map(row => row.map(() => 0))
  let selectedRange: { normalCount: number | null; count: number; sameAsNormal: boolean } | null = null
  let unavailable = 0
  for (const placement of plan) {
    if (view === 'none' || (view === 'selected' && placement.operatorId !== selectedId)) continue
    const normalId = operators.get(placement.operatorId)?.operatorProfile.phases.at(-1)?.rangeId
    const normal = normalId ? ranges.get(normalId) : undefined
    const skill = placement.skillId
      ? skillsByOperator?.get(placement.operatorId)?.find(row => row.skillId === placement.skillId) : undefined
    const active = placement.skillId ? skill && skillRange(skill, normalId) : normal
    const cells = rangeCells(placement, active)
    if (!cells) {
      unavailable++
      continue
    }
    for (const index of cells) counts[Math.floor(index / columns)][index % columns]++
    if (placement.operatorId === selectedId) {
      const baseCells = active === normal ? cells : rangeCells(placement, normal)
      selectedRange = {
        normalCount: baseCells?.length ?? null, count: cells.length,
        sameAsNormal: active === normal,
      }
    }
  }
  return { counts, unavailable, selectedRange }
}
