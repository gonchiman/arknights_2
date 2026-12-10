import { inkPavilion } from '../lib/inkPavilion'
import type { DamageCalculatorThreeAttributeChartImageSnapshot as ChartImageConfig } from './DamageCalculatorThreeAttributeChartImageDialog'
import { MapBoard } from './MapInformation'
import './MapDatabase.css'
import './InkPavilionTerrainChartImage.css'

const { detail, tileMarks } = inkPavilion
const GRID_ASPECT = detail.grid[0].length / detail.grid.length
const LEGEND_HEIGHT = 56

interface TerrainExportDocument {
  title: string
  conditions: readonly string[]
}

function InkPavilionTerrainPlot({ width, height }: { width: number; height: number }) {
  // Keep square tiles and reserve the existing legend's two possible rows.
  // This deterministic layout has no measurement observer or size feedback.
  const boardWidth = Math.max(1, Math.min(width, (height - LEGEND_HEIGHT) * GRID_ASPECT))
  return <div className="ink-pavilion-terrain-chart-plot" style={{ width, height }}>
    <div className="ink-pavilion-terrain-chart-board" style={{ width: boardWidth }}>
      <MapBoard detail={detail} name={inkPavilion.map.name} tileMarks={tileMarks} tileMarkLegend="字枠" />
    </div>
  </div>
}

/** Shared preview and PNG configuration for the fixed, versioned initial terrain. */
export function createInkPavilionTerrainChartImage(document: TerrainExportDocument): ChartImageConfig {
  return {
    title: document.title,
    conditions: [...document.conditions],
    filenameParts: [...document.conditions],
    naturalChartHeight: 420,
    outputWidth: 1920,
    defaultAspect: { preset: '16:9', width: '16', height: '9' },
    axisTitle: '',
    legend: null,
    className: 'ink-pavilion-terrain-chart-image',
    chart: size => <InkPavilionTerrainPlot {...size} />,
  }
}
