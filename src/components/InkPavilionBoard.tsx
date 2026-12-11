import { inkPavilion } from '../lib/inkPavilion'
import { MapBoard } from './MapInformation'
import './MapDatabase.css'

const CHARACTER_TILE_LEGEND = { label: '字枠', symbol: '字' }

export function InkPavilionBoard() {
  return <MapBoard detail={inkPavilion.detail} name={inkPavilion.map.name} appearance="terrain-details"
    tileMarks={inkPavilion.tileMarks} tileMarkLegend={CHARACTER_TILE_LEGEND} />
}
