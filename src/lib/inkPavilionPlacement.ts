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

export interface InkPavilionPlacement {
  readonly operatorId: string
  readonly row: number
  readonly col: number
  readonly direction: PlacementDirection
  /** Omitted for normal attacks, including placements saved before skill selection. */
  readonly skillId?: string
}

export const INK_PAVILION_PLACEMENT_STORAGE_KEY = 'arknights-ink-pavilion-placement'
const SCHEMA_VERSION = 1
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

export function placeInkPavilionOperator(
  plan: InkPavilionPlacement[],
  operator: InkPavilionPlacementOperator,
  row: number,
  col: number,
): InkPavilionPlacement[] {
  if (!canPlaceInkPavilionOperator(plan, operator, row, col)) return plan
  const old = plan.find(entry => entry.operatorId === operator.operatorId)
  if (old?.row === row && old.col === col) return plan
  if (old) return plan.map(entry => entry === old ? { ...old, row, col } : entry)
  return [...plan, { operatorId: operator.operatorId, row, col, direction: 'right' }]
}

function isDirection(value: unknown): value is PlacementDirection {
  return INK_PAVILION_PLACEMENT_DIRECTIONS.some(direction => direction === value)
}

export function setInkPavilionPlacementDirection(
  plan: InkPavilionPlacement[],
  operatorId: string,
  direction: PlacementDirection,
): InkPavilionPlacement[] {
  if (!isDirection(direction)) return plan
  const old = plan.find(entry => entry.operatorId === operatorId)
  if (!old || old.direction === direction) return plan
  return plan.map(entry => entry === old ? { ...old, direction } : entry)
}

function isSkillId(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

export function setInkPavilionPlacementSkill(
  plan: InkPavilionPlacement[],
  operatorId: string,
  skillId: string | null,
): InkPavilionPlacement[] {
  if (skillId !== null && !isSkillId(skillId)) return plan
  const old = plan.find(entry => entry.operatorId === operatorId)
  if (!old || (old.skillId ?? null) === skillId) return plan
  const next = { ...old }
  if (skillId === null) delete next.skillId
  else next.skillId = skillId
  return plan.map(entry => entry === old ? next : entry)
}

export function removeInkPavilionPlacement(plan: InkPavilionPlacement[], operatorId: string): InkPavilionPlacement[] {
  return plan.some(entry => entry.operatorId === operatorId)
    ? plan.filter(entry => entry.operatorId !== operatorId) : plan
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
): InkPavilionPlacement[] {
  let saved: unknown
  try {
    const raw = storage?.getItem(INK_PAVILION_PLACEMENT_STORAGE_KEY)
    if (!raw) return []
    saved = JSON.parse(raw)
  } catch {
    return []
  }

  if (!isRecord(saved) || saved.schemaVersion !== SCHEMA_VERSION || saved.levelId !== levelId
    || saved.terrainVersion !== inkPavilion.version || !Array.isArray(saved.placements)) return []

  const plan: InkPavilionPlacement[] = []
  const byId = new Map(operators.map(operator => [operator.operatorId, operator]))
  const placedIds = new Set<string>()
  for (const entry of saved.placements as unknown[]) {
    if (!isRecord(entry)) continue
    const { operatorId, row, col, direction, skillId } = entry
    if (typeof operatorId !== 'string' || typeof row !== 'number' || typeof col !== 'number'
      || !isDirection(direction) || placedIds.has(operatorId)
      || !canPlaceInkPavilionOperator(plan, byId.get(operatorId), row, col)) continue

    const hasSkill = isSkillId(skillId)
      && (!skillsByOperator || skillsByOperator.get(operatorId)?.some(skill => skill.skillId === skillId))
    plan.push({ operatorId, row, col, direction, ...(hasSkill ? { skillId } : {}) })
    placedIds.add(operatorId)
  }
  return plan
}

export function writeInkPavilionPlacementPlan(
  storage: Pick<Storage, 'setItem'> | null,
  plan: readonly InkPavilionPlacement[],
): boolean {
  if (!storage) return false
  try {
    storage.setItem(INK_PAVILION_PLACEMENT_STORAGE_KEY, JSON.stringify({
      schemaVersion: SCHEMA_VERSION, levelId, terrainVersion: inkPavilion.version, placements: plan,
    }))
    return true
  } catch {
    return false
  }
}
