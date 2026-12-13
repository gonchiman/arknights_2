import snapshot from '../data/ink-pavilion/route-traffic-v1.json' with { type: 'json' }
import connectionSnapshot from '../data/ink-pavilion/route-traffic-v2.json' with { type: 'json' }
import type { MapPosition } from '../types/map.ts'

export const INK_PAVILION_ROUTE_TRAFFIC_VERSION = 1 as const
export const INK_PAVILION_CONNECTION_TRAFFIC_VERSION = 2 as const

export interface InkPavilionRouteTrafficEdge {
  readonly from: Readonly<MapPosition>
  readonly to: Readonly<MapPosition>
  readonly min: number
  readonly max: number
}

export function getInkPavilionRouteEdgeKey({ from, to }: Pick<InkPavilionRouteTrafficEdge, 'from' | 'to'>) {
  return `${from.row}:${from.col}>${to.row}:${to.col}`
}

export const inkPavilionRouteTraffic: Readonly<Record<'B' | 'D', readonly InkPavilionRouteTrafficEdge[]>> = snapshot.groups
export const inkPavilionConnectionTraffic: Readonly<Record<'B' | 'C' | 'D', readonly InkPavilionRouteTrafficEdge[]>> =
  connectionSnapshot.groups
