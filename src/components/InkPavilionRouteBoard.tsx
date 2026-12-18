import { useId, type ComponentProps, type ReactNode } from 'react'
import { inkPavilion } from '../lib/inkPavilion'
import type { InkPavilionAppearanceVersion } from '../lib/inkPavilionAppearance'
import {
  getInkPavilionRouteClassComposition, INK_PAVILION_ROUTE_CLASS_DISPLAY_VERSION,
  type InkPavilionRouteClassComposition, type InkPavilionRouteClassDisplayVersion,
} from '../lib/inkPavilionRouteClasses'
import { getInkPavilionRouteData, type InkPavilionRouteSection } from '../lib/inkPavilionRouteSections'
import { getInkPavilionRouteEdgeKey, type InkPavilionRouteTrafficEdge } from '../lib/inkPavilionRouteTraffic'
import {
  INK_PAVILION_ROUTE_VIEW_LABELS, type InkPavilionRouteOpacity, type InkPavilionRouteSelection, type InkPavilionRouteView,
} from '../lib/inkPavilionRoutes'
import type { MapPosition } from '../types/map'
import { InkPavilionBoard } from './InkPavilionBoard'
import './InkPavilionRouteBoard.css'

const { grid, tiles } = inkPavilion.detail
const rows = grid.length
const columns = grid[0].length
const PLACEMENT_ROUTE_OPACITY = 0.6
interface RoutePlacement {
  opacity: InkPavilionRouteOpacity
  cells: readonly MapPosition[]
  legend?: ReactNode
}
const positionKey = ({ row, col }: MapPosition) => `${row}:${col}`
const tileCenter = ({ row, col }: MapPosition) => ({ x: (col + 0.5) * 32, y: (row + 0.5) * 32 })
const baseKeys = new Set(grid.flatMap((row, y) => row.flatMap((tile, x) =>
  tiles[tile].tileKey === 'tile_end' ? [positionKey({ row: y, col: x })] : [])))
export const INK_PAVILION_ROUTE_STYLES = {
  B: { color: '#1d5f9a', dash: '4 2' },
  C: { color: '#744092', dash: '1 2.7' },
  D: { color: '#146a52', dash: '6 2.4' },
}
const ROUTE_CLASS_COLORS = {
  normal: { B: '#9bb9d4', C: '#b8a0cb', D: '#88b6a5', shared: '#a0bac5' },
  elite: '#d17b16',
  boss: '#ad2444',
}
const ROUTE_BAND_COLORS = {
  normal: 'var(--enemy-level-normal)',
  elite: 'var(--enemy-level-elite)',
  boss: 'var(--enemy-level-boss)',
}
const ROUTE_CLASS_KEYS = ['normal', 'elite', 'boss'] as const
const ENTRANCE_BAND_OFFSETS = {
  B: { row: 0, col: -0.5 },
  C: { row: 0.25, col: 0 },
  D: { row: -0.5, col: 0 },
}
const STRIPE_PERIOD = 6
const BOSS_MARK = 'M0 -3.5 L1 -1 L3.6 -1 L1.5 0.7 L2.3 3.3 L0 1.7 L-2.3 3.3 L-1.5 0.7 L-3.6 -1 L-1 -1 Z'
type RouteData = ReturnType<typeof getInkPavilionRouteData>
type RouteGroup = RouteData['groups'][number]
type GroundEstimate = RouteData['groundEstimates']['B']
type TrafficLink = InkPavilionRouteTrafficEdge
type TrafficCounts = Pick<TrafficLink, 'min' | 'max'>
const edgeKey = getInkPavilionRouteEdgeKey

function routeClassPaint(composition: InkPavilionRouteClassComposition | undefined, normalColor: string, id: string) {
  if (!composition) return { stroke: 'currentColor', pattern: null }
  const { normal, elite, boss } = composition
  const total = normal + elite + boss
  if (elite === 0 && boss === 0) return { stroke: normalColor, pattern: null }
  if (elite === total) return { stroke: ROUTE_CLASS_COLORS.elite, pattern: null }
  if (boss === total) return { stroke: ROUTE_CLASS_COLORS.boss, pattern: null }
  const eliteWidth = STRIPE_PERIOD * elite / total
  const bossWidth = STRIPE_PERIOD * boss / total
  return {
    stroke: `url(#${id})`,
    pattern: <pattern id={id} patternUnits="userSpaceOnUse" width={STRIPE_PERIOD} height={STRIPE_PERIOD}
      patternTransform="skewX(-26)">
      <rect width={STRIPE_PERIOD} height={STRIPE_PERIOD} fill={normalColor} />
      {elite > 0 && <rect width={eliteWidth} height={STRIPE_PERIOD} fill={ROUTE_CLASS_COLORS.elite} />}
      {boss > 0 && <rect x={eliteWidth} width={bossWidth} height={STRIPE_PERIOD} fill={ROUTE_CLASS_COLORS.boss} />}
    </pattern>,
  }
}

function RouteClassLegend({ bands }: { bands: boolean }) {
  return <>
    <span className="ink-pavilion-route-key-entry">
      <svg width="17" height="10" viewBox="0 0 17 10" aria-hidden="true">
        <path d="M1 5H16" stroke={bands ? ROUTE_BAND_COLORS.normal : ROUTE_CLASS_COLORS.normal.D}
          strokeWidth="3.5" strokeLinecap="round" />
      </svg>通常
    </span>
    <span className="ink-pavilion-route-key-entry">
      <svg width="17" height="10" viewBox="0 0 17 10" aria-hidden="true">
        <path d="M1 5H16" stroke={bands ? ROUTE_BAND_COLORS.elite : ROUTE_CLASS_COLORS.elite} strokeWidth="3.5" strokeLinecap="round" />
      </svg>エリート
    </span>
    <span className="ink-pavilion-route-key-entry">
      <svg width="17" height="10" viewBox="0 0 17 10" aria-hidden="true">
        {bands ? <path d="M1 5H16" stroke={ROUTE_BAND_COLORS.boss} strokeWidth="3.5" strokeLinecap="round" />
          : <path d={BOSS_MARK} transform="translate(8.5 5)" fill={ROUTE_CLASS_COLORS.boss} />}
      </svg>ボス
    </span>
  </>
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
// Retain a readable width on low-traffic links without widening the 35-enemy segment.
const trafficStrokeWidth = (count: number, hasComposition: boolean) =>
  hasComposition ? 1.4 + count * 0.14 : count * 0.18
const SHARED_ROUTE_COLOR = '#36596b'
const trafficLabel = ({ min, max }: TrafficCounts) => min === max ? `${min}体` : `${min}〜${max}体`
const linkCenter = ({ from, to }: TrafficLink) => ({ row: (from.row + to.row) / 2, col: (from.col + to.col) / 2 })
const compositionTotal = ({ normal, elite, boss }: InkPavilionRouteClassComposition) => normal + elite + boss

function describeComposition(composition: InkPavilionRouteClassComposition) {
  return `通常${composition.normal}体・エリート${composition.elite}体・ボス${composition.boss}体`
}

function addCompositions(a: InkPavilionRouteClassComposition, b: InkPavilionRouteClassComposition) {
  return { normal: a.normal + b.normal, elite: a.elite + b.elite, boss: a.boss + b.boss }
}

function sharedComposition(section: InkPavilionRouteSection | undefined, link: Pick<TrafficLink, 'from' | 'to'>) {
  const fromB = getInkPavilionRouteClassComposition(section, 'estimate', 'B', link)
  const fromD = getInkPavilionRouteClassComposition(section, 'estimate', 'D', link)
  return fromB && fromD ? addCompositions(fromB, fromD) : undefined
}

function entranceBandLabel(
  group: RouteGroup,
  links: readonly TrafficLink[],
  section: InkPavilionRouteSection | undefined,
) {
  const { entrance, position, spawnCount } = group
  const outgoing = links.filter(link => positionKey(link.from) === positionKey(position))
  let composition: InkPavilionRouteClassComposition | undefined = { normal: 0, elite: 0, boss: 0 }
  for (const link of outgoing) {
    const edgeComposition = getInkPavilionRouteClassComposition(section, 'connections', entrance, link)
    composition = composition && edgeComposition && addCompositions(composition, edgeComposition)
  }
  if (composition && compositionTotal(composition) !== spawnCount) composition = undefined
  const offset = ENTRANCE_BAND_OFFSETS[entrance]
  const anchor = { row: position.row + offset.row, col: position.col + offset.col }
  return { position: anchor, count: { min: spawnCount, max: spawnCount }, composition, entrance }
}

function TrafficValue({ count, composition }: {
  count: TrafficCounts
  composition?: InkPavilionRouteClassComposition
}) {
  const total = composition ? compositionTotal(composition) : 0
  return <>
    {composition && total > 0 && <span className="ink-pavilion-route-share" data-normal={composition.normal}
      data-elite={composition.elite} data-boss={composition.boss}>
      {ROUTE_CLASS_KEYS.map(key => composition[key] > 0 && <span key={key}
        style={{ width: `${composition[key] / total * 100}%`, backgroundColor: ROUTE_BAND_COLORS[key] }} />)}
    </span>}
    {trafficLabel(count)}
  </>
}

function TrafficLabel({ position, count, shared = false, composition, entrance }: {
  position: MapPosition
  count: TrafficCounts
  shared?: boolean
  composition?: InkPavilionRouteClassComposition
  entrance?: RouteGroup['entrance']
}) {
  const left = (position.col + 0.5) / columns * 100
  const top = (position.row + 0.5) / rows * 100
  return <span className="ink-pavilion-traffic-count" data-shared={shared || undefined} data-entrance={entrance}
    style={{ left: `${left}%`, top: `${top}%` }} aria-hidden="true">
    <TrafficValue count={count} composition={composition} />
  </span>
}

function RouteOverlay({ group, muted, estimate, trafficEdges, sharedTraffic, connectionOffsets, classView, section, stripes }: {
  group: RouteGroup
  muted: boolean
  estimate: GroundEstimate | null
  trafficEdges?: readonly TrafficLink[]
  sharedTraffic?: ReadonlyMap<string, TrafficLink>
  connectionOffsets?: ReadonlyMap<string, number>
  classView?: InkPavilionRouteView
  section?: InkPavilionRouteSection
  stripes: boolean
}) {
  const stripeId = useId()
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

  const segments = links.flatMap((link, index) => {
    const { from, to, alternative } = link
    const key = edgeKey(link)
    const shared = traffic && sharedTraffic?.get(key)
    if (shared && group.entrance === 'B') return []
    const count = shared ?? traffic?.get(key)
    const composition = classView && (shared ? sharedComposition(section, link)
      : getInkPavilionRouteClassComposition(section, classView, group.entrance, link))
    const paint = routeClassPaint(stripes ? composition : undefined,
      ROUTE_CLASS_COLORS.normal[shared ? 'shared' : group.entrance], `${stripeId}-${index}`)
    const strokeWidth = count ? trafficStrokeWidth(count.max, composition !== undefined) : 1.9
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
      key, count, composition, paint, shared, start, end, strokeWidth, offset, path, angle,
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
    {segments.map(({ key, count, composition, paint, shared, start, end, strokeWidth, strokeDash, offset, path, angle, transform }) =>
      <g key={key} color={shared ? SHARED_ROUTE_COLOR : undefined}
        data-traffic-count={count?.max} data-route-normal={composition?.normal}
        data-route-elite={composition?.elite} data-route-boss={composition?.boss} transform={transform}>
        {paint.pattern && <defs>{paint.pattern}</defs>}
        {!traffic && <line x1={start} x2={end} y1="0" y2="0" stroke="white" strokeWidth="3.3" strokeLinecap="round" />}
        {path
          ? <path d={path} fill="none" stroke={paint.stroke} strokeWidth={strokeWidth} strokeDasharray={strokeDash} strokeLinejoin="round" />
          : <line x1={start} x2={end} y1="0" y2="0" stroke={paint.stroke} strokeWidth={strokeWidth}
              strokeDasharray={strokeDash} strokeLinecap={traffic && strokeDash ? 'butt' : 'round'} />}
        <path d="M-2.5 -2.7 L3 0 L-2.5 2.7 Z" transform={`translate(${start + (end - start) * 0.68} ${offset}) scale(${Math.max(1, strokeWidth / 4)})`}
          fill="currentColor" stroke="white" strokeWidth="0.45" paintOrder="stroke" />
        {stripes && !!composition?.boss && <path d={BOSS_MARK}
          transform={`translate(${(start + end) / 2} ${offset - strokeWidth / 2 - 4}) rotate(${-angle})`}
          fill={ROUTE_CLASS_COLORS.boss} stroke="white" strokeWidth="1.1" paintOrder="stroke" />}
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

function PlacementRoutes({ placement, children }: { placement: RoutePlacement; children: ReactNode }) {
  const maskId = useId()
  const overlapOnly = placement.opacity === 'overlap' && placement.cells.length > 0
  // Composite the paths once so crossing strokes and arrowheads share the same opacity.
  return <svg className="ink-pavilion-placement-routes" aria-hidden="true" viewBox={`0 0 ${columns * 32} ${rows * 32}`}>
    {overlapOnly && <defs>
      <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width={columns * 32} height={rows * 32}>
        <rect width="100%" height="100%" fill="white" />
        {placement.cells.map(cell => <rect key={positionKey(cell)} x={cell.col * 32} y={cell.row * 32}
          width="32" height="32" fill="black" opacity={1 - PLACEMENT_ROUTE_OPACITY} />)}
      </mask>
    </defs>}
    <g opacity={placement.opacity === 'all' ? PLACEMENT_ROUTE_OPACITY : undefined}
      mask={overlapOnly ? `url(#${maskId})` : undefined}>{children}</g>
  </svg>
}

export function InkPavilionRouteBoard({
  appearanceVersion, headerNote, selection, routeView, section, part,
  showTraffic = false, showLegendCounts = true, routeClassVersion, onSelect, boardOverlay, placement,
}: {
  appearanceVersion: InkPavilionAppearanceVersion
  headerNote?: string
  selection: InkPavilionRouteSelection
  routeView: InkPavilionRouteView
  section?: InkPavilionRouteSection
  part?: ComponentProps<typeof InkPavilionBoard>['part']
  showTraffic?: boolean
  showLegendCounts?: boolean
  routeClassVersion?: InkPavilionRouteClassDisplayVersion
  onSelect?: (selection: InkPavilionRouteSelection) => void
  boardOverlay?: ReactNode
  placement?: RoutePlacement
}) {
  const { groups, groundEstimates, groundTraffic, connectionTraffic } = getInkPavilionRouteData(section)
  const bands = routeClassVersion === INK_PAVILION_ROUTE_CLASS_DISPLAY_VERSION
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
      trafficEdges={trafficEdges} sharedTraffic={sharedTraffic} connectionOffsets={connectionOffsets}
      classView={routeClassVersion === undefined ? undefined : routeView} section={section} stripes={routeClassVersion === 1} />
  })
  const visibleGroups = groups.filter(({ entrance }) => !isMuted(entrance))
  const entranceBandCounts = bands ? visibleGroups.map(group =>
    entranceBandLabel(group, connectionTraffic[group.entrance], section)) : []
  const countsInLegend = placement !== undefined && bands
  const entranceCounts = !bands && estimateTraffic ? visibleGroups.flatMap(group => {
    if (group.entrance === 'C') return []
    const position = positionKey(group.position)
    return groundTraffic[group.entrance].filter(link => positionKey(link.from) === position)
  }) : []
  const sharedCounts = selection === 'all' && sharedTraffic ? [...sharedTraffic.values()] : []
  const hasAlternatives = visibleGroups.some(({ entrance }) =>
    getGroundEstimate(entrance)?.links.some(link => link.alternative))
  const unresolvedCount = visibleGroups.reduce((count, { entrance }) =>
    count + (getGroundEstimate(entrance)?.unresolvedCount ?? 0), 0)
  const description = visibleGroups.map(({ entrance, routeCount, spawnCount, transfers }, index) => {
    const mode = getGroundEstimate(entrance) ? '推定経路' : '経由地点の接続'
    const composition = entranceBandCounts[index]?.composition
    return `出現口${entrance}、${mode}、${routeCount}経路、${spawnCount}体${transfers.length ? '、転送あり' : ''}`
      + (composition ? `、${describeComposition(composition)}` : '')
  })
  const sharedLabels = sharedCounts.map(count => ({
    count, composition: bands ? sharedComposition(section, count) : undefined,
  }))
  for (const { count, composition } of sharedLabels) {
    description.push(`B・Dの合流区間、推定通過数${trafficLabel(count)}` + (composition ? `、${describeComposition(composition)}` : ''))
  }
  function entranceLegend({ entrance, spawnCount }: RouteGroup) {
    const band = countsInLegend && entranceBandCounts.find(label => label.entrance === entrance)
    const counts = waypointTraffic && showLegendCounts
      ? [...new Set(connectionTraffic[entrance].map(link => link.max))].sort((a, b) => a - b)
      : []
    const sameCount = band && counts.length === 1 && counts[0] === spawnCount
    return <span key={entrance} className="ink-pavilion-route-key-entry"
      data-muted={isMuted(entrance) || undefined}>
      <svg width="17" height="10" viewBox="0 0 17 10" aria-hidden="true">
        <path d="M1 5H16" stroke={INK_PAVILION_ROUTE_STYLES[entrance].color} strokeWidth="2.3"
          strokeDasharray={getGroundEstimate(entrance) ? undefined : INK_PAVILION_ROUTE_STYLES[entrance].dash} strokeLinecap="round" />
      </svg>{entrance}{routeView === 'estimate' && entrance === 'C' && (showLegendCounts
        ? (estimateTraffic ? (bands ? '（飛行）' : `（飛行・出現${spawnCount}体）`) : '（飛行・経由地点）') : '（飛行）')}
      {band && <TrafficValue count={band.count} composition={band.composition} />}
      {counts.length > 0 && !sameCount && `（${band ? '通過' : ''}${counts.join('・')}体）`}
    </span>
  }
  const routeLegend = part === 'terrain' ? undefined : <span className="ink-pavilion-route-key">
    <span>{estimateTraffic ? '地上の推定通過数' : waypointTraffic ? '経由地点の通過数' : INK_PAVILION_ROUTE_VIEW_LABELS[routeView]}</span>
    {groups.map(entranceLegend)}
    {sharedCounts.length > 0 && <span className="ink-pavilion-route-key-entry">
      <svg width="17" height="10" viewBox="0 0 17 10" aria-hidden="true">
        <path d="M2 5H15" stroke={SHARED_ROUTE_COLOR} strokeWidth="3.5" strokeLinecap="round" />
      </svg>{showLegendCounts ? '合流' : 'B・D 合流'}
      {countsInLegend && sharedLabels.map(({ count, composition }) =>
        <TrafficValue key={edgeKey(count)} count={count} composition={composition} />)}
    </span>}
    {countsInLegend ? <span><RouteClassLegend bands={bands} /></span>
      : routeClassVersion !== undefined && <RouteClassLegend bands={bands} />}
    {hasAlternatives && <span>{estimateTraffic ? '破線は分岐候補・線幅は上限' : '破線の地上区間は分岐候補'}</span>}
    {unresolvedCount > 0 && <span>候補なし {unresolvedCount}区間</span>}
  </span>
  let overlay: ReactNode
  if (part !== 'legend' && (placement || boardOverlay != null || onSelect || entranceCounts.length || entranceBandCounts.length || sharedLabels.length)) {
    overlay = <>
      {boardOverlay}
      {placement && <PlacementRoutes placement={placement}>{routeLinks}</PlacementRoutes>}
      {onSelect && groups.map(({ entrance, position: { row, col } }) => <button
        className="ink-pavilion-route-gate" key={entrance} type="button" aria-label={`地図上の出現口${entrance}`}
        aria-pressed={selection === entrance}
        style={{ left: `${col / columns * 100}%`, top: `${row / rows * 100}%`, width: `${100 / columns}%`, height: `${100 / rows}%` }}
        onClick={() => onSelect(entrance)} />)}
      {entranceCounts.map(link => <TrafficLabel key={edgeKey(link)} position={linkCenter(link)} count={link} />)}
      {!countsInLegend && entranceBandCounts.map(label => <TrafficLabel key={label.entrance} {...label} />)}
      {!countsInLegend && sharedLabels.map(({ count, composition }) => <TrafficLabel key={edgeKey(count)} position={linkCenter(count)}
        count={count} composition={composition} shared />)}
    </>
  }

  return <InkPavilionBoard appearanceVersion={appearanceVersion} headerNote={headerNote} part={part} routeLinks={placement ? undefined : routeLinks}
    routeDescription={description.join('。')} routeLegend={<>{placement?.legend}{routeLegend}</>} boardOverlay={overlay} />
}
