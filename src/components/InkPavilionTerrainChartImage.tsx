import type { GraphExportInkPavilionDocument } from '../lib/graphExportDraft'
import { inkPavilion } from '../lib/inkPavilion'
import { INK_PAVILION_LEGACY_APPEARANCE_VERSION, type InkPavilionAppearanceVersion } from '../lib/inkPavilionAppearance'
import {
  INK_PAVILION_ROUTE_CLASS_DISPLAY_LABELS, type InkPavilionRouteClassDisplayVersion,
} from '../lib/inkPavilionRouteClasses'
import { getInkPavilionRouteSummary, type InkPavilionRouteSelection, type InkPavilionRouteView } from '../lib/inkPavilionRoutes'
import { getInkPavilionRouteData, type InkPavilionRouteSection } from '../lib/inkPavilionRouteSections'
import type { DamageCalculatorThreeAttributeChartImageSnapshot as ChartImageConfig } from './DamageCalculatorThreeAttributeChartImageDialog'
import { InkPavilionBoard, inkPavilionShowsCoordinates } from './InkPavilionBoard'
import { InkPavilionRouteBoard } from './InkPavilionRouteBoard'
import './InkPavilionTerrainChartImage.css'

const { detail } = inkPavilion
const GRID_ASPECT = detail.grid[0].length / detail.grid.length
const LEGEND_HEIGHT = 56
// Route keys can make the shared terrain legend wrap to another row.
const ROUTE_LEGEND_HEIGHT = 96
// A 12px label with a 1.75 line height and rank-column width in MapBoard.
const COORDINATE_LABEL_SIZE = 21

function InkPavilionBoardPlot({ width, height, appearanceVersion, routeSelection, routeSection, routeView, showTraffic, routeClassVersion }: {
  width: number
  height: number
  appearanceVersion: InkPavilionAppearanceVersion
  routeSelection?: InkPavilionRouteSelection
  routeSection?: InkPavilionRouteSection
  routeView: InkPavilionRouteView
  showTraffic: boolean
  routeClassVersion?: InkPavilionRouteClassDisplayVersion
}) {
  const coordinateSize = inkPavilionShowsCoordinates(appearanceVersion) ? COORDINATE_LABEL_SIZE : 0
  const legendHeight = routeSelection === undefined ? LEGEND_HEIGHT : ROUTE_LEGEND_HEIGHT
  const gridHeight = height - legendHeight - coordinateSize
  const boardWidth = Math.max(1, Math.min(width, gridHeight * GRID_ASPECT + coordinateSize))
  return <div className="ink-pavilion-terrain-chart-plot" style={{ width, height }}>
    <div className="ink-pavilion-terrain-chart-board" style={{ width: boardWidth }}>
      {routeSelection === undefined ? <InkPavilionBoard appearanceVersion={appearanceVersion} />
        : <InkPavilionRouteBoard appearanceVersion={appearanceVersion} selection={routeSelection}
          section={routeSection} routeView={routeView} showTraffic={showTraffic} routeClassVersion={routeClassVersion} />}
    </div>
  </div>
}

export function createInkPavilionBoardChartImage(
  document: Extract<GraphExportInkPavilionDocument, { mode: 'terrain' | 'routes' }>,
): ChartImageConfig {
  const appearanceVersion = document.appearanceVersion ?? INK_PAVILION_LEGACY_APPEARANCE_VERSION
  const routeClassVersion = document.mode === 'routes' ? document.routeClassVersion : undefined
  const filenameParts = [...document.conditions,
    ...(routeClassVersion === undefined ? [] : [INK_PAVILION_ROUTE_CLASS_DISPLAY_LABELS[routeClassVersion]]), `表示版 ${appearanceVersion}`,
  ]
  const conditions = [...filenameParts]
  if (document.mode === 'routes') {
    const { routeCount, spawnCount } = getInkPavilionRouteSummary(document.routeSelection, getInkPavilionRouteData(document.routeSection).groups)
    conditions.push(`${routeCount}経路・${spawnCount}体`)
  }
  return {
    title: document.title,
    conditions,
    filenameParts,
    naturalChartHeight: 420,
    outputWidth: 1920,
    defaultAspect: { preset: '16:9', width: '16', height: '9' },
    axisTitle: '',
    legend: null,
    className: 'ink-pavilion-terrain-chart-image',
    chart: size => <InkPavilionBoardPlot {...size} appearanceVersion={appearanceVersion} routeSelection={document.routeSelection}
      routeSection={document.routeSection} routeView={document.routeView ?? 'connections'}
      showTraffic={document.trafficVersion !== undefined} routeClassVersion={routeClassVersion} />,
  }
}
