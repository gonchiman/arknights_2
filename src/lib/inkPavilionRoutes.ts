import snapshot from '../data/ink-pavilion/route-overview-v1.json' with { type: 'json' }
import type { MapPosition } from '../types/map.ts'

export const INK_PAVILION_ROUTE_SELECTIONS = ['all', 'B', 'C', 'D'] as const
export type InkPavilionRouteSelection = typeof INK_PAVILION_ROUTE_SELECTIONS[number]

export const INK_PAVILION_ROUTE_VIEW_LABELS = {
  connections: '経由地点の接続',
  estimate: '推定経路',
} as const
export type InkPavilionRouteView = keyof typeof INK_PAVILION_ROUTE_VIEW_LABELS

export function isInkPavilionRouteView(value: unknown): value is InkPavilionRouteView {
  return typeof value === 'string' && Object.hasOwn(INK_PAVILION_ROUTE_VIEW_LABELS, value)
}

export const INK_PAVILION_ROUTE_OPACITY_VIEWS = [
  ['all', '経路全体'],
  ['overlap', '重なる部分だけ'],
] as const
export type InkPavilionRouteOpacity = typeof INK_PAVILION_ROUTE_OPACITY_VIEWS[number][0]

export function isInkPavilionRouteOpacity(value: unknown): value is InkPavilionRouteOpacity {
  return INK_PAVILION_ROUTE_OPACITY_VIEWS.some(([mode]) => mode === value)
}

interface InkPavilionRouteLink {
  readonly from: Readonly<MapPosition>
  readonly to: Readonly<MapPosition>
}

interface InkPavilionRouteGroup {
  readonly entrance: Exclude<InkPavilionRouteSelection, 'all'>
  readonly position: Readonly<MapPosition>
  readonly routeCount: number
  readonly spawnCount: number
  readonly links: readonly InkPavilionRouteLink[]
  readonly transfers: readonly InkPavilionRouteLink[]
}

export const inkPavilionRoutes = snapshot.groups as readonly InkPavilionRouteGroup[]

export function isInkPavilionRouteSelection(value: unknown): value is InkPavilionRouteSelection {
  return INK_PAVILION_ROUTE_SELECTIONS.some(selection => selection === value)
}

export function getInkPavilionRouteSummary(selection: InkPavilionRouteSelection, groups = inkPavilionRoutes) {
  const selectedGroups = selection === 'all' ? groups : groups.filter(group => group.entrance === selection)
  return selectedGroups.reduce((summary, group) => ({
    routeCount: summary.routeCount + group.routeCount,
    spawnCount: summary.spawnCount + group.spawnCount,
  }), { routeCount: 0, spawnCount: 0 })
}
