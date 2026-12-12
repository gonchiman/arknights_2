import snapshot from '../data/ink-pavilion/route-sections-v1.json' with { type: 'json' }
import { inkPavilionGroundEstimates } from './inkPavilionRouteEstimate.ts'
import { inkPavilionConnectionTraffic, inkPavilionRouteTraffic } from './inkPavilionRouteTraffic.ts'
import { inkPavilionRoutes } from './inkPavilionRoutes.ts'

export const INK_PAVILION_ROUTE_SECTION_VERSION = 1 as const
export const INK_PAVILION_ROUTE_SECTION_VIEWS = [
  ['all', '全区間'], ['1', '区間 1'], ['2', '区間 2'], ['3', '区間 3'],
] as const
export type InkPavilionRouteSection = typeof INK_PAVILION_ROUTE_SECTION_VIEWS[number][0]

const allRouteData = {
  groups: inkPavilionRoutes,
  groundEstimates: inkPavilionGroundEstimates,
  groundTraffic: inkPavilionRouteTraffic,
  connectionTraffic: inkPavilionConnectionTraffic,
}
const routeSections = new Map(
  snapshot.sections.map(section => [String(section.fragmentNumber), {
    ...section, groups: section.groups as typeof inkPavilionRoutes,
  }]),
)

export function isInkPavilionRouteSection(value: unknown): value is InkPavilionRouteSection {
  return value === 'all' || (typeof value === 'string' && routeSections.has(value))
}

export function getInkPavilionRouteData(section: InkPavilionRouteSection = 'all'): typeof allRouteData {
  return routeSections.get(section) ?? allRouteData
}
