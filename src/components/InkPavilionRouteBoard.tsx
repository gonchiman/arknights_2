import type { ReactNode } from 'react'
import { inkPavilion } from '../lib/inkPavilion'
import type { InkPavilionAppearanceVersion } from '../lib/inkPavilionAppearance'
import { inkPavilionGroundEstimates } from '../lib/inkPavilionRouteEstimate'
import { INK_PAVILION_ROUTE_VIEW_LABELS, inkPavilionRoutes, type InkPavilionRouteSelection, type InkPavilionRouteView } from '../lib/inkPavilionRoutes'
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

function getGroundEstimate(entrance: RouteGroup['entrance'], routeView: InkPavilionRouteView) {
  return routeView === 'estimate' && entrance !== 'C' ? inkPavilionGroundEstimates[entrance] : null
}

function RouteOverlay({ group, muted, routeView }: { group: RouteGroup; muted: boolean; routeView: InkPavilionRouteView }) {
  const { color, dash } = routeStyles[group.entrance]
  const estimate = getGroundEstimate(group.entrance, routeView)
  const links = estimate?.links ?? group.links.map(link => ({ ...link, alternative: false }))
  const ends = new Set([...baseKeys, positionKey(group.position)])
  const transferPositions = new Map(group.transfers.flatMap(({ from, to }) =>
    [from, to].map(point => [positionKey(point), point] as const)))
  const points = new Map(group.links.flatMap(({ from, to }) =>
    [from, to].map(point => [positionKey(point), point] as const)))
  const inset = (point: MapPosition) => {
    const key = positionKey(point)
    if (ends.has(key) || transferPositions.has(key)) return 13
    return !estimate || points.has(key) ? 3.5 : 0
  }

  return <g className="ink-pavilion-route-layer" data-entrance={group.entrance} data-muted={muted || undefined}
    data-route-kind={estimate ? 'estimate' : 'connections'} color={color} aria-hidden="true">
    {links.map(({ from, to, alternative }) => {
      const a = tileCenter(from)
      const b = tileCenter(to)
      const length = Math.hypot(b.x - a.x, b.y - a.y)
      const angle = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI
      const start = inset(from)
      const end = length - inset(to)
      const strokeDash = estimate ? (alternative ? '4 2' : undefined) : dash
      return <g key={`${positionKey(from)}>${positionKey(to)}`} transform={`translate(${a.x} ${a.y}) rotate(${angle})`}>
        <line x1={start} x2={end} y1="0" y2="0" stroke="white" strokeWidth="3.3" strokeLinecap="round" />
        <line x1={start} x2={end} y1="0" y2="0" stroke="currentColor" strokeWidth="1.9" strokeDasharray={strokeDash} strokeLinecap="round" />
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

export function InkPavilionRouteBoard({ appearanceVersion, headerNote, selection, routeView, onSelect }: {
  appearanceVersion: InkPavilionAppearanceVersion
  headerNote?: string
  selection: InkPavilionRouteSelection
  routeView: InkPavilionRouteView
  onSelect?: (selection: InkPavilionRouteSelection) => void
}) {
  const isMuted = (entrance: RouteGroup['entrance']) => selection !== 'all' && entrance !== selection
  const orderedGroups = [...inkPavilionRoutes].sort((a, b) => Number(isMuted(b.entrance)) - Number(isMuted(a.entrance)))
  const routeLinks = orderedGroups.map(group =>
    <RouteOverlay key={group.entrance} group={group} muted={isMuted(group.entrance)} routeView={routeView} />)
  const visibleGroups = inkPavilionRoutes.filter(({ entrance }) => !isMuted(entrance))
  const hasAlternatives = visibleGroups.some(({ entrance }) =>
    getGroundEstimate(entrance, routeView)?.links.some(link => link.alternative))
  const unresolvedCount = visibleGroups.reduce((count, { entrance }) =>
    count + (getGroundEstimate(entrance, routeView)?.unresolvedCount ?? 0), 0)
  const description = visibleGroups.map(({ entrance, routeCount, spawnCount, transfers }) => {
    const mode = getGroundEstimate(entrance, routeView) ? '推定経路' : '経由地点の接続'
    return `出現口${entrance}、${mode}、${routeCount}経路、${spawnCount}体${transfers.length ? '、転送あり' : ''}`
  }).join('。')
  const routeLegend = <span className="ink-pavilion-route-key">
    <span>{INK_PAVILION_ROUTE_VIEW_LABELS[routeView]}</span>
    {inkPavilionRoutes.map(({ entrance }) => <span key={entrance} className="ink-pavilion-route-key-entry"
      data-muted={isMuted(entrance) || undefined}>
      <svg width="17" height="10" viewBox="0 0 17 10" aria-hidden="true">
        <path d="M1 5H16" stroke={routeStyles[entrance].color} strokeWidth="2.3"
          strokeDasharray={getGroundEstimate(entrance, routeView) ? undefined : routeStyles[entrance].dash} strokeLinecap="round" />
      </svg>{entrance}{routeView === 'estimate' && entrance === 'C' && '（飛行・経由地点）'}
    </span>)}
    {hasAlternatives && <span>破線の地上区間は分岐候補</span>}
    {unresolvedCount > 0 && <span>候補なし {unresolvedCount}区間</span>}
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
