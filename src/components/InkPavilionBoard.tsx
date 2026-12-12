import type { ComponentProps } from 'react'
import { inkPavilion } from '../lib/inkPavilion'
import type { InkPavilionAppearanceVersion } from '../lib/inkPavilionAppearance'
import { MapBoard } from './MapInformation'
import type { FenceTerrainIconKind } from './MapTerrainIcon'
import './MapDatabase.css'

const CHARACTER_TILE_MARKS = Object.fromEntries(
  Object.entries(inkPavilion.tileMarks).map(([cell, mark]) => [cell, mark === '字' ? '' : mark]),
)

const APPEARANCE_PRESETS: Record<InkPavilionAppearanceVersion, {
  appearance: 'terrain-details' | undefined
  terrainDetailLevel: 'passability' | 'all'
  icons: boolean
  legendSymbol: string | undefined
  uniformGroundColor?: boolean
  fenceIcon?: FenceTerrainIconKind
  showShogiCoordinates?: boolean
  hatchLineColor?: string
}> = {
  v1: { appearance: undefined, terrainDetailLevel: 'all', icons: false, legendSymbol: undefined },
  v2: { appearance: 'terrain-details', terrainDetailLevel: 'passability', icons: false, legendSymbol: '字' },
  v3: { appearance: 'terrain-details', terrainDetailLevel: 'all', icons: false, legendSymbol: '字' },
  v4: { appearance: 'terrain-details', terrainDetailLevel: 'all', icons: true, legendSymbol: undefined },
  v5: { appearance: 'terrain-details', terrainDetailLevel: 'all', icons: true, legendSymbol: undefined, uniformGroundColor: true },
  v6: {
    appearance: 'terrain-details', terrainDetailLevel: 'all', icons: true, legendSymbol: undefined,
    uniformGroundColor: true, fenceIcon: 'fence-rim',
  },
  v7: {
    appearance: 'terrain-details', terrainDetailLevel: 'all', icons: true, legendSymbol: undefined,
    uniformGroundColor: true, fenceIcon: 'fence-rails',
  },
  v8: {
    appearance: 'terrain-details', terrainDetailLevel: 'all', icons: true, legendSymbol: undefined,
    uniformGroundColor: true, fenceIcon: 'fence-rails', showShogiCoordinates: true,
  },
  v9: {
    appearance: 'terrain-details', terrainDetailLevel: 'all', icons: true, legendSymbol: undefined,
    uniformGroundColor: true, fenceIcon: 'fence-rails', showShogiCoordinates: true, hatchLineColor: '#a3aaa8',
  },
}

export function inkPavilionShowsCoordinates(appearanceVersion: InkPavilionAppearanceVersion): boolean {
  return APPEARANCE_PRESETS[appearanceVersion].showShogiCoordinates === true
}

export function InkPavilionBoard({ appearanceVersion, headerNote, ...overlay }: {
  appearanceVersion: InkPavilionAppearanceVersion
  headerNote?: string
} & Pick<ComponentProps<typeof MapBoard>, 'part' | 'routeLinks' | 'routeDescription' | 'routeLegend' | 'boardOverlay'>) {
  const preset = APPEARANCE_PRESETS[appearanceVersion]
  return <MapBoard {...overlay} detail={inkPavilion.detail} name={inkPavilion.map.name} headerNote={headerNote}
    appearance={preset.appearance} terrainDetailLevel={preset.terrainDetailLevel} showTerrainIcons={preset.icons}
    uniformGroundColor={preset.uniformGroundColor} fenceIcon={preset.fenceIcon}
    showShogiCoordinates={preset.showShogiCoordinates} hatchLineColor={preset.hatchLineColor}
    tileMarks={preset.icons ? CHARACTER_TILE_MARKS : inkPavilion.tileMarks}
    tileMarkLegend={{ label: '字枠', symbol: preset.legendSymbol }} />
}
