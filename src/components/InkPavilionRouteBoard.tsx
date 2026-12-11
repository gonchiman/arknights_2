import type { ReactNode } from 'react'
import { inkPavilion } from '../lib/inkPavilion'
import type { InkPavilionAppearanceVersion } from '../lib/inkPavilionAppearance'
import { inkPavilionRoutes, type InkPavilionRouteSelection } from '../lib/inkPavilionRoutes'
import type { MapPosition } from '../types/map'
import { InkPavilionBoard } from './InkPavilionBoard'
import './InkPavilionRouteBoard.css'

const { grid, tiles } = inkPavilion.detail
const rows = grid.length
const columns = grid[0].length
const positionKey = ({ row, col }: MapPosition) => `${row}:${col}`
const tileCenter = ({ row, col }: MapPosition) => ({ x: (col + 0.5) * 32, y: (row + 0.5) * 32 })
const baseKeys = new Set(grid.flatMap((row, y) => row.flatMap((tile, x) =>
  tiles[tile].tileKey === 'tile_end' ? [positionKey({ row: y, col: x })] : [])))
const routeStyles = {
  B: { color: '#1d5f9a', dash: '4 2' },
  C: { color: '#744092', dash: '1 2.7' },
  D: { color: '#146a52', dash: '6 2.4' },
}
type RouteGroup = typeof inkPavilionRoutes[number]

function RouteOverlay({ group, muted }: { group: RouteGroup; muted: boolean }) {
  const { color, dash } = routeStyles[group.entrance]
  const ends = new Set([...baseKeys, positionKey(group.position)])
  const transferPositions = new Map(group.transfers.flatMap(({ from, to }) =>
    [from, to].map(point => [positionKey(point), point] as const)))
  const points = new Map(group.links.flatMap(({ from, to }) =>
    [from, to].map(point => [positionKey(point), point] as const)))
  const inset = (point: MapPosition) => {
    const key = positionKey(point)
    return ends.has(key) || transferPositions.has(key) ? 13 : 3.5
  }

  return <g className="ink-pavilion-route-layer" data-entrance={group.entrance} data-muted={muted || undefined}
    color={color} aria-hidden="true">
    {group.links.map(({ from, to }) => {
      const a = tileCenter(from)
      const b = tileCenter(to)
      const length = Math.hypot(b.x - a.x, b.y - a.y)
      const angle = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI
      const start = inset(from)
      const end = length - inset(to)
      return <g key={`${positionKey(from)}>${positionKey(to)}`} transform={`translate(${a.x} ${a.y}) rotate(${angle})`}>
        <line x1={start} x2={end} y1="0" y2="0" stroke="white" strokeWidth="3.3" strokeLinecap="round" />
        <line x1={start} x2={end} y1="0" y2="0" stroke="currentColor" strokeWidth="1.9" strokeDasharray={dash} strokeLinecap="round" />
        <path d="M-2.5 -2.7 L3 0 L-2.5 2.7 Z" transform={`translate(${start + (end - start) * 0.68} 0)`}
          fill="currentColor" stroke="white" strokeWidth="0.45" paintOrder="stroke" />
      </g>
    })}
    {[...points].filter(([key]) => !ends.has(key) && !transferPositions.has(key)).map(([key, point]) => {
      const { x, y } = tileCenter(point)
      return <circle key={key} cx={x} cy={y} r="2.6" fill="currentColor" stroke="white" strokeWidth="0.8" />
    })}
    {[...transferPositions].map(([key, point]) => {
      const { x, y } = tileCenter(point)
      return <rect key={key} x={x - 11} y={y - 11} width="22" height="22" rx="2" fill="none"
        stroke="currentColor" strokeWidth="1.8" strokeDasharray="3 1.6" />
    })}
  </g>
}

export function InkPavilionRouteBoard({ appearanceVersion, headerNote, selection, onSelect }: {
  appearanceVersion: InkPavilionAppearanceVersion
  headerNote?: string
  selection: InkPavilionRouteSelection
  onSelect?: (selection: InkPavilionRouteSelection) => void
}) {
  const isMuted = (entrance: RouteGroup['entrance']) => selection !== 'all' && entrance !== selection
  const orderedGroups = [...inkPavilionRoutes].sort((a, b) => Number(isMuted(b.entrance)) - Number(isMuted(a.entrance)))
  const routeLinks = orderedGroups.map(group => <RouteOverlay key={group.entrance} group={group} muted={isMuted(group.entrance)} />)
  const description = inkPavilionRoutes.filter(({ entrance }) => !isMuted(entrance))
    .map(({ entrance, routeCount, spawnCount, transfers }) =>
      `出現口${entrance}、${routeCount}経路、${spawnCount}体${transfers.length ? '、転送あり' : ''}`).join('。')
  const routeLegend = <span className="ink-pavilion-route-key">
    <span>経由地点の接続</span>
    {inkPavilionRoutes.map(({ entrance }) => <span key={entrance} className="ink-pavilion-route-key-entry"
      data-muted={isMuted(entrance) || undefined}>
      <svg width="17" height="10" viewBox="0 0 17 10" aria-hidden="true">
        <path d="M1 5H16" stroke={routeStyles[entrance].color} strokeWidth="2.3"
          strokeDasharray={routeStyles[entrance].dash} strokeLinecap="round" />
      </svg>{entrance}
    </span>)}
  </span>
  let boardOverlay: ReactNode
  if (onSelect) {
    boardOverlay = inkPavilionRoutes.map(({ entrance, position: { row, col } }) => <button
      className="ink-pavilion-route-gate" key={entrance} type="button" aria-label={`地図上の出現口${entrance}`}
      aria-pressed={selection === entrance}
      style={{ left: `${col / columns * 100}%`, top: `${row / rows * 100}%`, width: `${100 / columns}%`, height: `${100 / rows}%` }}
      onClick={() => onSelect(entrance)} />)
  }

  return <InkPavilionBoard appearanceVersion={appearanceVersion} headerNote={headerNote} routeLinks={routeLinks} routeDescription={description}
    routeLegend={routeLegend} boardOverlay={boardOverlay} />
}
