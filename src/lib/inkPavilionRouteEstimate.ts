import snapshot from '../data/ink-pavilion/route-estimate-v1.json' with { type: 'json' }
import type { MapPosition } from '../types/map.ts'

export const INK_PAVILION_ROUTE_ESTIMATE_VERSION = 1

export interface InkPavilionGroundEstimateLink {
  readonly from: Readonly<MapPosition>
  readonly to: Readonly<MapPosition>
  readonly alternative: boolean
}

interface InkPavilionGroundEstimate {
  readonly links: readonly InkPavilionGroundEstimateLink[]
  readonly unresolvedCount: number
}

export const inkPavilionGroundEstimates: Readonly<Record<'B' | 'D', InkPavilionGroundEstimate>> = snapshot.groups
