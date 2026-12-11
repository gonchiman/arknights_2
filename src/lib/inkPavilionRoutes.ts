import snapshot from '../data/ink-pavilion/route-overview-v1.json' with { type: 'json' }
import type { MapPosition } from '../types/map.ts'

export const INK_PAVILION_ROUTE_SELECTIONS = ['all', 'B', 'C', 'D'] as const
export type InkPavilionRouteSelection = typeof INK_PAVILION_ROUTE_SELECTIONS[number]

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

export function getInkPavilionRouteSummary(selection: InkPavilionRouteSelection) {
  const groups = selection === 'all' ? inkPavilionRoutes : inkPavilionRoutes.filter(group => group.entrance === selection)
  return groups.reduce((summary, group) => ({
    routeCount: summary.routeCount + group.routeCount,
    spawnCount: summary.spawnCount + group.spawnCount,
  }), { routeCount: 0, spawnCount: 0 })
}
