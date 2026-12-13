import type { MapTile } from '../types/map.ts'
import type { OperatorPlacementPosition } from './arknightsData.ts'
import { inkPavilion } from './inkPavilion.ts'

export const INK_PAVILION_PLACEMENT_DIRECTIONS = ['up', 'right', 'down', 'left'] as const
export type PlacementDirection = typeof INK_PAVILION_PLACEMENT_DIRECTIONS[number]

export const INK_PAVILION_ATTACK_RANGE_VIEWS = [
  ['none', '非表示'], ['selected', '選択中'], ['all', '全員'],
] as const
export type InkPavilionAttackRangeView = typeof INK_PAVILION_ATTACK_RANGE_VIEWS[number][0]

export function isInkPavilionAttackRangeView(value: unknown): value is InkPavilionAttackRangeView {
  return INK_PAVILION_ATTACK_RANGE_VIEWS.some(([mode]) => mode === value)
}

export interface InkPavilionPlacementOperator {
  readonly operatorId: string
  readonly placementPosition?: OperatorPlacementPosition
}

interface MemberSettings {
  readonly operatorId: string
  readonly direction: PlacementDirection
  /** Omitted for normal attacks, including placements saved before skill selection. */
  readonly skillId?: string
}

export interface InkPavilionPlacement extends MemberSettings {
  readonly row: number
  readonly col: number
}

export type InkPavilionSquadMember = InkPavilionPlacement | (MemberSettings & { readonly row?: never; readonly col?: never })

export function isInkPavilionPlaced(member: InkPavilionSquadMember): member is InkPavilionPlacement {
  return member.row !== undefined && member.col !== undefined
}

export const INK_PAVILION_PLACEMENT_STORAGE_KEY = 'arknights-ink-pavilion-placement'
const SCHEMA_VERSION = 2
const { grid, tiles, levelId } = inkPavilion.detail

export function getInkPavilionPlacementTile(row: number, col: number): MapTile | undefined {
  if (!Number.isInteger(row) || !Number.isInteger(col)) return undefined
  const index = grid[row]?.[col]
  return index === undefined ? undefined : tiles[index]
}

function isPlacementPosition(value: unknown): value is OperatorPlacementPosition {
  return value === 'MELEE' || value === 'RANGED' || value === 'ALL'
}

export function canPlaceInkPavilionOperator(
  plan: readonly InkPavilionPlacement[],
  operator: InkPavilionPlacementOperator | undefined,
  row: number,
  col: number,
): boolean {
  if (!operator?.operatorId || !isPlacementPosition(operator.placementPosition)) return false
  const buildableType = getInkPavilionPlacementTile(row, col)?.buildableType
  if (!isPlacementPosition(buildableType)) return false
  return (operator.placementPosition === 'ALL' || buildableType === 'ALL' || operator.placementPosition === buildableType)
    && !plan.some(entry => entry.row === row && entry.col === col && entry.operatorId !== operator.operatorId)
}

export function addInkPavilionMember(
  squad: InkPavilionSquadMember[],
  operator: InkPavilionPlacementOperator,
): InkPavilionSquadMember[] {
  const { operatorId, placementPosition } = operator
  if (!operatorId || !isPlacementPosition(placementPosition) || squad.some(entry => entry.operatorId === operatorId)) return squad
  return [...squad, { operatorId, direction: 'right' }]
}

export function removeInkPavilionMember(squad: InkPavilionSquadMember[], operatorId: string): InkPavilionSquadMember[] {
  const member = squad.find(entry => entry.operatorId === operatorId)
  if (!member || isInkPavilionPlaced(member)) return squad
  return squad.filter(entry => entry !== member)
}

export function placeInkPavilionOperator(
  squad: InkPavilionSquadMember[],
  operator: InkPavilionPlacementOperator,
  row: number,
  col: number,
): InkPavilionSquadMember[] {
  const old = squad.find(entry => entry.operatorId === operator.operatorId)
  if (!old || (old.row === row && old.col === col)) return squad
  if (!canPlaceInkPavilionOperator(squad.filter(isInkPavilionPlaced), operator, row, col)) return squad
  return squad.map(entry => entry === old ? { ...old, row, col } : entry)
}

function isDirection(value: unknown): value is PlacementDirection {
  return INK_PAVILION_PLACEMENT_DIRECTIONS.some(direction => direction === value)
}

export function setInkPavilionPlacementDirection(
  plan: InkPavilionSquadMember[],
  operatorId: string,
  direction: PlacementDirection,
): InkPavilionSquadMember[] {
  if (!isDirection(direction)) return plan
  const old = plan.find(entry => entry.operatorId === operatorId)
  if (!old || old.direction === direction) return plan
  return plan.map(entry => entry === old ? { ...old, direction } : entry)
}

function isSkillId(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

export function setInkPavilionPlacementSkill(
  plan: InkPavilionSquadMember[],
  operatorId: string,
  skillId: string | null,
): InkPavilionSquadMember[] {
  if (skillId !== null && !isSkillId(skillId)) return plan
  const old = plan.find(entry => entry.operatorId === operatorId)
  if (!old || (old.skillId ?? null) === skillId) return plan
  const next = { ...old }
  if (skillId === null) delete next.skillId
  else next.skillId = skillId
  return plan.map(entry => entry === old ? next : entry)
}

export function removeInkPavilionPlacement(squad: InkPavilionSquadMember[], operatorId: string): InkPavilionSquadMember[] {
  const placed = squad.find(entry => entry.operatorId === operatorId)
  if (!placed || !isInkPavilionPlaced(placed)) return squad
  const { row, col, ...member } = placed
  return squad.map(entry => entry === placed ? member : entry)
}

export function getInkPavilionPlacementStorage(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage
  } catch {
    return null
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

export function readInkPavilionPlacementPlan(
  storage: Pick<Storage, 'getItem'> | null,
  operators: readonly InkPavilionPlacementOperator[],
  skillsByOperator?: ReadonlyMap<string, readonly { skillId: string }[]>,
): InkPavilionSquadMember[] {
  let saved: unknown
  try {
    const raw = storage?.getItem(INK_PAVILION_PLACEMENT_STORAGE_KEY)
    if (!raw) return []
    saved = JSON.parse(raw)
  } catch {
    return []
  }

  if (!isRecord(saved) || saved.levelId !== levelId || saved.terrainVersion !== inkPavilion.version) return []
  // Older plans only stored operators on the board. Preserve their order in the squad.
  const legacy = saved.schemaVersion === 1
  const members = legacy ? saved.placements : saved.members
  if ((!legacy && saved.schemaVersion !== SCHEMA_VERSION) || !Array.isArray(members)) return []

  const squad: InkPavilionSquadMember[] = []
  const byId = new Map(operators.map(operator => [operator.operatorId, operator]))
  const memberIds = new Set<string>()
  for (const entry of members as unknown[]) {
    if (!isRecord(entry)) continue
    const { operatorId, row, col, direction, skillId } = entry
    if (typeof operatorId !== 'string' || !operatorId || memberIds.has(operatorId) || !isDirection(direction)) continue
    const operator = byId.get(operatorId)
    if (!isPlacementPosition(operator?.placementPosition)) continue

    const hasSkill = isSkillId(skillId)
      && (!skillsByOperator || skillsByOperator.get(operatorId)?.some(skill => skill.skillId === skillId))
    const member = { operatorId, direction, ...(hasSkill ? { skillId } : {}) }
    if (!legacy && row === undefined && col === undefined) {
      squad.push(member)
    } else {
      if (typeof row !== 'number' || typeof col !== 'number'
        || !canPlaceInkPavilionOperator(squad.filter(isInkPavilionPlaced), operator, row, col)) continue
      squad.push({ ...member, row, col })
    }
    memberIds.add(operatorId)
  }
  return squad
}

export function writeInkPavilionPlacementPlan(
  storage: Pick<Storage, 'setItem'> | null,
  members: readonly InkPavilionSquadMember[],
): boolean {
  if (!storage) return false
  try {
    storage.setItem(INK_PAVILION_PLACEMENT_STORAGE_KEY, JSON.stringify({
      schemaVersion: SCHEMA_VERSION, levelId, terrainVersion: inkPavilion.version, members,
    }))
    return true
  } catch {
    return false
  }
}
