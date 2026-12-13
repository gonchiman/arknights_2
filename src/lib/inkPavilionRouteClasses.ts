import snapshot from '../data/ink-pavilion/route-classes-v1.json' with { type: 'json' }
import type { InkPavilionRouteSection } from './inkPavilionRouteSections.ts'
import { getInkPavilionRouteEdgeKey, type InkPavilionRouteTrafficEdge } from './inkPavilionRouteTraffic.ts'
import type { InkPavilionRouteView } from './inkPavilionRoutes.ts'

export const INK_PAVILION_ROUTE_CLASS_VERSION = 1 as const
export const INK_PAVILION_ROUTE_CLASS_DISPLAY_VERSION = 2 as const
export type InkPavilionRouteClassDisplayVersion =
  typeof INK_PAVILION_ROUTE_CLASS_VERSION | typeof INK_PAVILION_ROUTE_CLASS_DISPLAY_VERSION

export const INK_PAVILION_ROUTE_CLASS_DISPLAY_LABELS: Record<InkPavilionRouteClassDisplayVersion, string> = {
  [INK_PAVILION_ROUTE_CLASS_VERSION]: '敵区分別経路 v1',
  [INK_PAVILION_ROUTE_CLASS_DISPLAY_VERSION]: '敵区分の割合帯 v2',
}

export interface InkPavilionRouteClassComposition {
  readonly normal: number
  readonly elite: number
  readonly boss: number
}

type TrafficEntrance = 'B' | 'C' | 'D'
type CompositionByEdge = Readonly<Partial<Record<string, InkPavilionRouteClassComposition>>>
interface SectionClassTraffic {
  readonly groundTraffic: Readonly<Record<'B' | 'D', CompositionByEdge>>
  readonly connectionTraffic: Readonly<Record<TrafficEntrance, CompositionByEdge>>
}

export function getInkPavilionRouteClassComposition(
  section: InkPavilionRouteSection | undefined,
  routeView: InkPavilionRouteView,
  entrance: TrafficEntrance,
  edge: Pick<InkPavilionRouteTrafficEdge, 'from' | 'to'>,
): InkPavilionRouteClassComposition | undefined {
  const traffic: SectionClassTraffic = snapshot.sections[section ?? 'all']
  const compositions = routeView === 'estimate' && entrance !== 'C'
    ? traffic.groundTraffic[entrance]
    : traffic.connectionTraffic[entrance]
  return compositions[getInkPavilionRouteEdgeKey(edge)]
}
