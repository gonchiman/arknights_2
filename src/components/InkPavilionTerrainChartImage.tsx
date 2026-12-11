import type { GraphExportInkPavilionDocument } from '../lib/graphExportDraft'
import { inkPavilion } from '../lib/inkPavilion'
import { INK_PAVILION_LEGACY_APPEARANCE_VERSION, type InkPavilionAppearanceVersion } from '../lib/inkPavilionAppearance'
import type { DamageCalculatorThreeAttributeChartImageSnapshot as ChartImageConfig } from './DamageCalculatorThreeAttributeChartImageDialog'
import { InkPavilionBoard, inkPavilionShowsCoordinates } from './InkPavilionBoard'
import './InkPavilionTerrainChartImage.css'

const { detail } = inkPavilion
const GRID_ASPECT = detail.grid[0].length / detail.grid.length
const LEGEND_HEIGHT = 56
// A 12px label with a 1.75 line height and rank-column width in MapBoard.
const COORDINATE_LABEL_SIZE = 21

function InkPavilionTerrainPlot({ width, height, appearanceVersion }: {
  width: number
  height: number
  appearanceVersion: InkPavilionAppearanceVersion
}) {
  const coordinateSize = inkPavilionShowsCoordinates(appearanceVersion) ? COORDINATE_LABEL_SIZE : 0
  const gridHeight = height - LEGEND_HEIGHT - coordinateSize
  const boardWidth = Math.max(1, Math.min(width, gridHeight * GRID_ASPECT + coordinateSize))
  return <div className="ink-pavilion-terrain-chart-plot" style={{ width, height }}>
    <div className="ink-pavilion-terrain-chart-board" style={{ width: boardWidth }}>
      <InkPavilionBoard appearanceVersion={appearanceVersion} />
    </div>
  </div>
}

/** Shared preview and PNG configuration for the fixed, versioned initial terrain. */
export function createInkPavilionTerrainChartImage(document: GraphExportInkPavilionDocument): ChartImageConfig {
  const appearanceVersion = document.appearanceVersion ?? INK_PAVILION_LEGACY_APPEARANCE_VERSION
  const conditions = [...document.conditions, `表示版 ${appearanceVersion}`]
  return {
    title: document.title,
    conditions,
    filenameParts: conditions,
    naturalChartHeight: 420,
    outputWidth: 1920,
    defaultAspect: { preset: '16:9', width: '16', height: '9' },
    axisTitle: '',
    legend: null,
    className: 'ink-pavilion-terrain-chart-image',
    chart: size => <InkPavilionTerrainPlot {...size} appearanceVersion={appearanceVersion} />,
  }
}
