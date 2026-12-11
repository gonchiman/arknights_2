import type { ReactNode } from 'react'
import { inkPavilion } from '../lib/inkPavilion'
import type { InkPavilionAppearanceVersion } from '../lib/inkPavilionAppearance'
import { inkPavilionGroundEstimates } from '../lib/inkPavilionRouteEstimate'
import { inkPavilionConnectionTraffic, inkPavilionRouteTraffic } from '../lib/inkPavilionRouteTraffic'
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
type TrafficLink = typeof inkPavilionRouteTraffic.B[number]
type TrafficCounts = Pick<TrafficLink, 'min' | 'max'>
const edgeKey = ({ from, to }: Pick<TrafficLink, 'from' | 'to'>) => `${positionKey(from)}>${positionKey(to)}`
const trafficByEntrance = {
  B: new Map(inkPavilionRouteTraffic.B.map(link => [edgeKey(link), link])),
  D: new Map(inkPavilionRouteTraffic.D.map(link => [edgeKey(link), link])),
}
const connectionTraffic = {
  B: new Map(inkPavilionConnectionTraffic.B.map(link => [edgeKey(link), link])),
  C: new Map(inkPavilionConnectionTraffic.C.map(link => [edgeKey(link), link])),
  D: new Map(inkPavilionConnectionTraffic.D.map(link => [edgeKey(link), link])),
}

function connectionsOverlap(link: TrafficLink, other: TrafficLink) {
  const columns = link.to.col - link.from.col
  const rows = link.to.row - link.from.row
  const onLine = (point: MapPosition) =>
    (point.col - link.from.col) * rows === (point.row - link.from.row) * columns
  if (!onLine(other.from) || !onLine(other.to)) return false
  const axis = columns ? 'col' : 'row'
  const [start, end] = [link.from[axis], link.to[axis]].sort((a, b) => a - b)
  const [otherStart, otherEnd] = [other.from[axis], other.to[axis]].sort((a, b) => a - b)
  return Math.max(start, otherStart) < Math.min(end, otherEnd)
}

function getConnectionOffsets() {
  const offsets = new Map<string, number>()
  const lanes: TrafficLink[][] = []
  const length = (link: TrafficLink) =>
    Math.hypot(link.to.row - link.from.row, link.to.col - link.from.col)
  const links = Object.values(inkPavilionConnectionTraffic).flat().sort((a, b) => length(b) - length(a))
  for (const link of links) {
    const lane = lanes.findIndex(used => used.every(other => !connectionsOverlap(link, other)))
    const index = lane === -1 ? lanes.length : lane
    const used = (lanes[index] ??= [])
    used.push(link)
    const direction = Math.sign(link.to.col - link.from.col || link.to.row - link.from.row)
    const offset = Math.ceil(index / 2) * (index % 2 ? 4 : -4)
    offsets.set(edgeKey(link), index === 0 ? 0 : offset * direction)
  }
  return offsets
}

const connectionOffsets = getConnectionOffsets()
const sharedTraffic = new Map(inkPavilionRouteTraffic.B.flatMap(link => {
  const key = edgeKey(link)
  const fromD = trafficByEntrance.D.get(key)
  return fromD ? [[key, { ...link, min: link.min + fromD.min, max: link.max + fromD.max }] as const] : []
}))
const trafficStrokeWidth = (count: number) => count * 0.18
const SHARED_ROUTE_COLOR = '#36596b'
const trafficLabel = ({ min, max }: TrafficCounts) => min === max ? `${min}体` : `${min}〜${max}体`

function TrafficLabel({ link, shared = false }: { link: TrafficLink; shared?: boolean }) {
  const left = (link.from.col + link.to.col + 1) / (columns * 2) * 100
  const top = (link.from.row + link.to.row + 1) / (rows * 2) * 100
  return <span className="ink-pavilion-traffic-count" data-shared={shared || undefined}
    style={{ left: `${left}%`, top: `${top}%` }} aria-hidden="true">{trafficLabel(link)}</span>
}

function getGroundEstimate(entrance: RouteGroup['entrance'], routeView: InkPavilionRouteView) {
  return routeView === 'estimate' && entrance !== 'C' ? inkPavilionGroundEstimates[entrance] : null
}

function RouteOverlay({ group, muted, routeView, showTraffic, combineTraffic }: {
  group: RouteGroup
  muted: boolean
  routeView: InkPavilionRouteView
  showTraffic: boolean
  combineTraffic: boolean
}) {
  const { color, dash } = routeStyles[group.entrance]
  const estimate = getGroundEstimate(group.entrance, routeView)
  const traffic = showTraffic
    ? (routeView === 'connections' ? connectionTraffic[group.entrance] : group.entrance === 'C' ? null : trafficByEntrance[group.entrance])
    : null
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

  const segments = links.flatMap(link => {
    const { from, to, alternative } = link
    const key = edgeKey(link)
    const shared = traffic && combineTraffic ? sharedTraffic.get(key) : undefined
    if (shared && group.entrance === 'B') return []
    const count = shared ?? traffic?.get(key)
    const strokeWidth = count ? trafficStrokeWidth(count.max) : 1.9
    const a = tileCenter(from)
    const b = tileCenter(to)
    const length = Math.hypot(b.x - a.x, b.y - a.y)
    const angle = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI
    const start = inset(from)
    const end = length - inset(to)
    const branching = count ? count.min !== count.max : alternative
    const offset = traffic && routeView === 'connections' ? connectionOffsets.get(key) ?? 0 : 0
    const join = Math.min(7, (end - start) / 4)
    const path = offset ? `M${start} 0 L${start + join} ${offset} H${end - join} L${end} 0` : undefined
    return [{
      key, count, shared, start, end, strokeWidth, offset, path,
      strokeDash: estimate ? (branching ? '4 2' : undefined) : dash,
      transform: `translate(${a.x} ${a.y}) rotate(${angle})`,
    }]
  })

  return <g className="ink-pavilion-route-layer" data-entrance={group.entrance} data-muted={muted || undefined}
    data-route-kind={estimate ? 'estimate' : 'connections'} color={color} aria-hidden="true">
    {traffic && segments.map(({ key, start, end, path, transform, strokeWidth, strokeDash }) => {
      const haloDash = routeView === 'connections' ? strokeDash : undefined
      const haloCap = haloDash ? 'butt' : 'round'
      return path
        ? <path key={key} d={path} fill="none" transform={transform} stroke="white" strokeWidth={strokeWidth + 1.4}
            strokeDasharray={haloDash} strokeLinecap={haloCap} strokeLinejoin="round" />
        : <line key={key} x1={start} x2={end} y1="0" y2="0" transform={transform}
            stroke="white" strokeWidth={strokeWidth + 1.4} strokeDasharray={haloDash} strokeLinecap={haloCap} />
    })}
    {segments.map(({ key, count, shared, start, end, strokeWidth, strokeDash, offset, path, transform }) =>
      <g key={key} color={shared ? SHARED_ROUTE_COLOR : undefined}
        data-traffic-count={count?.max} transform={transform}>
        {!traffic && <line x1={start} x2={end} y1="0" y2="0" stroke="white" strokeWidth="3.3" strokeLinecap="round" />}
        {path
          ? <path d={path} fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeDasharray={strokeDash} strokeLinejoin="round" />
          : <line x1={start} x2={end} y1="0" y2="0" stroke="currentColor" strokeWidth={strokeWidth}
              strokeDasharray={strokeDash} strokeLinecap={traffic && strokeDash ? 'butt' : 'round'} />}
        <path d="M-2.5 -2.7 L3 0 L-2.5 2.7 Z" transform={`translate(${start + (end - start) * 0.68} ${offset}) scale(${Math.max(1, strokeWidth / 4)})`}
          fill="currentColor" stroke="white" strokeWidth="0.45" paintOrder="stroke" />
      </g>)}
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

export function InkPavilionRouteBoard({ appearanceVersion, headerNote, selection, routeView, showTraffic = false, onSelect }: {
  appearanceVersion: InkPavilionAppearanceVersion
  headerNote?: string
  selection: InkPavilionRouteSelection
  routeView: InkPavilionRouteView
  showTraffic?: boolean
  onSelect?: (selection: InkPavilionRouteSelection) => void
}) {
  const isMuted = (entrance: RouteGroup['entrance']) => selection !== 'all' && entrance !== selection
  const orderedGroups = [...inkPavilionRoutes].sort((a, b) => Number(isMuted(b.entrance)) - Number(isMuted(a.entrance)))
  const estimateTraffic = showTraffic && routeView === 'estimate'
  const waypointTraffic = showTraffic && routeView === 'connections'
  const combineTraffic = estimateTraffic && (selection === 'all' || selection === 'C')
  const routeLinks = orderedGroups.map(group =>
    <RouteOverlay key={group.entrance} group={group} muted={isMuted(group.entrance)} routeView={routeView}
      showTraffic={waypointTraffic || (estimateTraffic && (!isMuted(group.entrance) || combineTraffic))} combineTraffic={combineTraffic} />)
  const visibleGroups = inkPavilionRoutes.filter(({ entrance }) => !isMuted(entrance))
  const entranceCounts = estimateTraffic ? visibleGroups.flatMap(group => {
    if (group.entrance === 'C') return []
    const position = positionKey(group.position)
    return inkPavilionRouteTraffic[group.entrance].filter(link => positionKey(link.from) === position)
  }) : []
  const sharedCounts = estimateTraffic && selection === 'all' ? [...sharedTraffic.values()] : []
  const hasAlternatives = visibleGroups.some(({ entrance }) =>
    getGroundEstimate(entrance, routeView)?.links.some(link => link.alternative))
  const unresolvedCount = visibleGroups.reduce((count, { entrance }) =>
    count + (getGroundEstimate(entrance, routeView)?.unresolvedCount ?? 0), 0)
  const description = visibleGroups.map(({ entrance, routeCount, spawnCount, transfers }) => {
    const mode = getGroundEstimate(entrance, routeView) ? '推定経路' : '経由地点の接続'
    return `出現口${entrance}、${mode}、${routeCount}経路、${spawnCount}体${transfers.length ? '、転送あり' : ''}`
  })
  for (const count of sharedCounts) description.push(`B・Dの合流区間、推定通過数${trafficLabel(count)}`)
  const routeLegend = <span className="ink-pavilion-route-key">
    <span>{estimateTraffic ? '地上の推定通過数' : waypointTraffic ? '経由地点の通過数' : INK_PAVILION_ROUTE_VIEW_LABELS[routeView]}</span>
    {inkPavilionRoutes.map(({ entrance, spawnCount }) => <span key={entrance} className="ink-pavilion-route-key-entry"
      data-muted={isMuted(entrance) || undefined}>
      <svg width="17" height="10" viewBox="0 0 17 10" aria-hidden="true">
        <path d="M1 5H16" stroke={routeStyles[entrance].color} strokeWidth="2.3"
          strokeDasharray={getGroundEstimate(entrance, routeView) ? undefined : routeStyles[entrance].dash} strokeLinecap="round" />
      </svg>{entrance}{routeView === 'estimate' && entrance === 'C' && (estimateTraffic ? `（飛行・出現${spawnCount}体）` : '（飛行・経由地点）')}
      {waypointTraffic && `（${[...new Set(inkPavilionConnectionTraffic[entrance].map(link => link.max))].sort((a, b) => a - b).join('・')}体）`}
    </span>)}
    {sharedCounts.length > 0 && <span className="ink-pavilion-route-key-entry">
      <svg width="17" height="10" viewBox="0 0 17 10" aria-hidden="true">
        <path d="M2 5H15" stroke={SHARED_ROUTE_COLOR} strokeWidth="3.5" strokeLinecap="round" />
      </svg>合流
    </span>}
    {hasAlternatives && <span>{estimateTraffic ? '破線は分岐候補・線幅は上限' : '破線の地上区間は分岐候補'}</span>}
    {unresolvedCount > 0 && <span>候補なし {unresolvedCount}区間</span>}
  </span>
  let boardOverlay: ReactNode
  if (onSelect || entranceCounts.length || sharedCounts.length) {
    boardOverlay = <>
      {onSelect && inkPavilionRoutes.map(({ entrance, position: { row, col } }) => <button
        className="ink-pavilion-route-gate" key={entrance} type="button" aria-label={`地図上の出現口${entrance}`}
        aria-pressed={selection === entrance}
        style={{ left: `${col / columns * 100}%`, top: `${row / rows * 100}%`, width: `${100 / columns}%`, height: `${100 / rows}%` }}
        onClick={() => onSelect(entrance)} />)}
      {entranceCounts.map(link => <TrafficLabel key={edgeKey(link)} link={link} />)}
      {sharedCounts.map(link => <TrafficLabel key={edgeKey(link)} link={link} shared />)}
    </>
  }

  return <InkPavilionBoard appearanceVersion={appearanceVersion} headerNote={headerNote} routeLinks={routeLinks}
    routeDescription={description.join('。')} routeLegend={routeLegend} boardOverlay={boardOverlay} />
}
