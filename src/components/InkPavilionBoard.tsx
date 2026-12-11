import { inkPavilion } from '../lib/inkPavilion'
import { MapBoard } from './MapInformation'
import './MapDatabase.css'

const CHARACTER_TILE_LEGEND = { label: '字枠' }
const CHARACTER_TILE_MARKS = Object.fromEntries(
  Object.entries(inkPavilion.tileMarks).map(([cell, mark]) => [cell, mark === '字' ? '' : mark]),
)

export function InkPavilionBoard() {
  return <MapBoard detail={inkPavilion.detail} name={inkPavilion.map.name} appearance="terrain-details" showTerrainIcons
    tileMarks={CHARACTER_TILE_MARKS} tileMarkLegend={CHARACTER_TILE_LEGEND} />
}
