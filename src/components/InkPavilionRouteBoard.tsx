import type { ComponentProps, ReactNode } from 'react'
import { inkPavilion } from '../lib/inkPavilion'
import type { InkPavilionAppearanceVersion } from '../lib/inkPavilionAppearance'
import { getInkPavilionRouteData, type InkPavilionRouteSection } from '../lib/inkPavilionRouteSections'
import type { InkPavilionRouteTrafficEdge } from '../lib/inkPavilionRouteTraffic'
import { INK_PAVILION_ROUTE_VIEW_LABELS, type InkPavilionRouteSelection, type InkPavilionRouteView } from '../lib/inkPavilionRoutes'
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
export const INK_PAVILION_ROUTE_STYLES = {
  B: { color: '#1d5f9a', dash: '4 2' },
  C: { color: '#744092', dash: '1 2.7' },
  D: { color: '#146a52', dash: '6 2.4' },
}
type RouteData = ReturnType<typeof getInkPavilionRouteData>
type RouteGroup = RouteData['groups'][number]
type GroundEstimate = RouteData['groundEstimates']['B']
type TrafficLink = InkPavilionRouteTrafficEdge
type TrafficCounts = Pick<TrafficLink, 'min' | 'max'>
const edgeKey = ({ from, to }: Pick<TrafficLink, 'from' | 'to'>) => `${positionKey(from)}>${positionKey(to)}`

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

function getConnectionOffsets(traffic: RouteData['connectionTraffic']) {
  const offsets = new Map<string, number>()
  const lanes: TrafficLink[][] = []
  const length = (link: TrafficLink) =>
    Math.hypot(link.to.row - link.from.row, link.to.col - link.from.col)
  const links = Object.values(traffic).flat().sort((a, b) => length(b) - length(a))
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

function getSharedTraffic(traffic: RouteData['groundTraffic']) {
  const fromD = new Map(traffic.D.map(link => [edgeKey(link), link]))
  return new Map(traffic.B.flatMap(link => {
    const key = edgeKey(link)
    const other = fromD.get(key)
    return other ? [[key, { ...link, min: link.min + other.min, max: link.max + other.max }] as const] : []
  }))
}
const trafficStrokeWidth = (count: number) => count * 0.18
const SHARED_ROUTE_COLOR = '#36596b'
const trafficLabel = ({ min, max }: TrafficCounts) => min === max ? `${min}体` : `${min}〜${max}体`

function TrafficLabel({ link, shared = false }: { link: TrafficLink; shared?: boolean }) {
  const left = (link.from.col + link.to.col + 1) / (columns * 2) * 100
  const top = (link.from.row + link.to.row + 1) / (rows * 2) * 100
  return <span className="ink-pavilion-traffic-count" data-shared={shared || undefined}
    style={{ left: `${left}%`, top: `${top}%` }} aria-hidden="true">{trafficLabel(link)}</span>
}

function RouteOverlay({ group, muted, estimate, trafficEdges, sharedTraffic, connectionOffsets }: {
  group: RouteGroup
  muted: boolean
  estimate: GroundEstimate | null
  trafficEdges?: readonly TrafficLink[]
  sharedTraffic?: ReadonlyMap<string, TrafficLink>
  connectionOffsets?: ReadonlyMap<string, number>
}) {
  const { color, dash } = INK_PAVILION_ROUTE_STYLES[group.entrance]
  const traffic = trafficEdges && new Map(trafficEdges.map(link => [edgeKey(link), link]))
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
    const shared = traffic && sharedTraffic?.get(key)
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
    const offset = connectionOffsets?.get(key) ?? 0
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
      const haloDash = connectionOffsets ? strokeDash : undefined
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

export function InkPavilionRouteBoard({
  appearanceVersion, headerNote, selection, routeView, section, part, showTraffic = false, showLegendCounts = true, onSelect,
}: {
  appearanceVersion: InkPavilionAppearanceVersion
  headerNote?: string
  selection: InkPavilionRouteSelection
  routeView: InkPavilionRouteView
  section?: InkPavilionRouteSection
  part?: ComponentProps<typeof InkPavilionBoard>['part']
  showTraffic?: boolean
  showLegendCounts?: boolean
  onSelect?: (selection: InkPavilionRouteSelection) => void
}) {
  const { groups, groundEstimates, groundTraffic, connectionTraffic } = getInkPavilionRouteData(section)
  const isMuted = (entrance: RouteGroup['entrance']) => selection !== 'all' && entrance !== selection
  const getGroundEstimate = (entrance: RouteGroup['entrance']) => routeView === 'estimate' && entrance !== 'C'
    ? groundEstimates[entrance]
    : null
  const orderedGroups = [...groups].sort((a, b) => Number(isMuted(b.entrance)) - Number(isMuted(a.entrance)))
  const estimateTraffic = showTraffic && routeView === 'estimate'
  const waypointTraffic = showTraffic && routeView === 'connections'
  const sharedTraffic = estimateTraffic && (selection === 'all' || selection === 'C')
    ? getSharedTraffic(groundTraffic)
    : undefined
  const connectionOffsets = waypointTraffic && part !== 'legend' ? getConnectionOffsets(connectionTraffic) : undefined
  const routeLinks = part === 'legend' ? undefined : orderedGroups.map(group => {
    const { entrance } = group
    const muted = isMuted(entrance)
    const trafficEdges = waypointTraffic ? connectionTraffic[entrance]
      : estimateTraffic && entrance !== 'C' && (!muted || sharedTraffic) ? groundTraffic[entrance] : undefined
    return <RouteOverlay key={entrance} group={group} muted={muted} estimate={getGroundEstimate(entrance)}
      trafficEdges={trafficEdges} sharedTraffic={sharedTraffic} connectionOffsets={connectionOffsets} />
  })
  const visibleGroups = groups.filter(({ entrance }) => !isMuted(entrance))
  const entranceCounts = estimateTraffic ? visibleGroups.flatMap(group => {
    if (group.entrance === 'C') return []
    const position = positionKey(group.position)
    return groundTraffic[group.entrance].filter(link => positionKey(link.from) === position)
  }) : []
  const sharedCounts = selection === 'all' && sharedTraffic ? [...sharedTraffic.values()] : []
  const hasAlternatives = visibleGroups.some(({ entrance }) =>
    getGroundEstimate(entrance)?.links.some(link => link.alternative))
  const unresolvedCount = visibleGroups.reduce((count, { entrance }) =>
    count + (getGroundEstimate(entrance)?.unresolvedCount ?? 0), 0)
  const description = visibleGroups.map(({ entrance, routeCount, spawnCount, transfers }) => {
    const mode = getGroundEstimate(entrance) ? '推定経路' : '経由地点の接続'
    return `出現口${entrance}、${mode}、${routeCount}経路、${spawnCount}体${transfers.length ? '、転送あり' : ''}`
  })
  for (const count of sharedCounts) description.push(`B・Dの合流区間、推定通過数${trafficLabel(count)}`)
  const routeLegend = part === 'terrain' ? undefined : <span className="ink-pavilion-route-key">
    <span>{estimateTraffic ? '地上の推定通過数' : waypointTraffic ? '経由地点の通過数' : INK_PAVILION_ROUTE_VIEW_LABELS[routeView]}</span>
    {groups.map(({ entrance, spawnCount }) => <span key={entrance} className="ink-pavilion-route-key-entry"
      data-muted={isMuted(entrance) || undefined}>
      <svg width="17" height="10" viewBox="0 0 17 10" aria-hidden="true">
        <path d="M1 5H16" stroke={INK_PAVILION_ROUTE_STYLES[entrance].color} strokeWidth="2.3"
          strokeDasharray={getGroundEstimate(entrance) ? undefined : INK_PAVILION_ROUTE_STYLES[entrance].dash} strokeLinecap="round" />
      </svg>{entrance}{routeView === 'estimate' && entrance === 'C' && (showLegendCounts
        ? (estimateTraffic ? `（飛行・出現${spawnCount}体）` : '（飛行・経由地点）') : '（飛行）')}
      {waypointTraffic && showLegendCounts && `（${[...new Set(connectionTraffic[entrance].map(link => link.max))].sort((a, b) => a - b).join('・')}体）`}
    </span>)}
    {sharedCounts.length > 0 && <span className="ink-pavilion-route-key-entry">
      <svg width="17" height="10" viewBox="0 0 17 10" aria-hidden="true">
        <path d="M2 5H15" stroke={SHARED_ROUTE_COLOR} strokeWidth="3.5" strokeLinecap="round" />
      </svg>{showLegendCounts ? '合流' : 'B・D 合流'}
    </span>}
    {hasAlternatives && <span>{estimateTraffic ? '破線は分岐候補・線幅は上限' : '破線の地上区間は分岐候補'}</span>}
    {unresolvedCount > 0 && <span>候補なし {unresolvedCount}区間</span>}
  </span>
  let boardOverlay: ReactNode
  if (part !== 'legend' && (onSelect || entranceCounts.length || sharedCounts.length)) {
    boardOverlay = <>
      {onSelect && groups.map(({ entrance, position: { row, col } }) => <button
        className="ink-pavilion-route-gate" key={entrance} type="button" aria-label={`地図上の出現口${entrance}`}
        aria-pressed={selection === entrance}
        style={{ left: `${col / columns * 100}%`, top: `${row / rows * 100}%`, width: `${100 / columns}%`, height: `${100 / rows}%` }}
        onClick={() => onSelect(entrance)} />)}
      {entranceCounts.map(link => <TrafficLabel key={edgeKey(link)} link={link} />)}
      {sharedCounts.map(link => <TrafficLabel key={edgeKey(link)} link={link} shared />)}
    </>
  }

  return <InkPavilionBoard appearanceVersion={appearanceVersion} headerNote={headerNote} part={part} routeLinks={routeLinks}
    routeDescription={description.join('。')} routeLegend={routeLegend} boardOverlay={boardOverlay} />
}
