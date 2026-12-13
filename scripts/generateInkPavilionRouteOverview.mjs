import { createHash } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { extractMapGeometry } from './generateMapDatabase.mjs'
import { readEnemySpawnActions } from './lib/enemySpawnActions.mjs'
import { getMapEntrances } from '../src/lib/mapWaves.ts'
import terrainSnapshot from '../src/data/ink-pavilion/v1.json' with { type: 'json' }

const { repository, locale, revision, files } = terrainSnapshot.source
const sourceFile = files[0]
const OUTPUT = new URL('../src/data/ink-pavilion/route-overview-v1.json', import.meta.url)
const positionKey = ({ row, col }) => `${row}:${col}`
const linkKey = ({ from, to }) => `${positionKey(from)}>${positionKey(to)}`
const comparePosition = (left, right) => left.row - right.row || left.col - right.col
const compareLink = (left, right) => comparePosition(left.from, right.from) || comparePosition(left.to, right.to)

export function describeConnections(route, { grid, tiles }) {
  const screenPosition = source => {
    if (!Number.isSafeInteger(source?.row) || !Number.isSafeInteger(source?.col)) {
      throw new Error('Invalid Ink Pavilion route position')
    }
    const position = { row: grid.length - 1 - source.row, col: source.col }
    if (grid[position.row]?.[position.col] == null) throw new Error('Ink Pavilion route position outside the grid')
    return position
  }
  const tileKey = ({ row, col }) => tiles[grid[row][col]].tileKey
  const links = []
  const transfers = []
  let previous = screenPosition(route.startPosition)
  let transferFrom
  function connect(to) {
    if (positionKey(previous) !== positionKey(to)) links.push({ from: previous, to })
    previous = to
  }

  if (!Array.isArray(route.checkpoints)) throw new Error('Unreviewed Ink Pavilion checkpoints')
  for (const checkpoint of route.checkpoints) {
    switch (checkpoint.type) {
      case 'MOVE':
        if (transferFrom) throw new Error('Ink Pavilion moved while hidden')
        connect(screenPosition(checkpoint.position))
        break
      case 'WAIT_FOR_SECONDS':
        // The wait applies at the current point (or during transfer), regardless of its stored position.
        break
      case 'DISAPPEAR':
        if (transferFrom || tileKey(previous) !== 'tile_telin') throw new Error('Unreviewed Ink Pavilion transfer entrance')
        transferFrom = previous
        break
      case 'APPEAR_AT_POS': {
        const destination = screenPosition(checkpoint.position)
        if (!transferFrom || tileKey(destination) !== 'tile_telout') throw new Error('Unreviewed Ink Pavilion transfer exit')
        transfers.push({ from: transferFrom, to: destination })
        previous = destination
        transferFrom = undefined
        break
      }
      default:
        throw new Error(`Unreviewed Ink Pavilion checkpoint: ${checkpoint.type}`)
    }
  }
  if (transferFrom) throw new Error('Ink Pavilion transfer missing a destination')
  const end = screenPosition(route.endPosition)
  if (tileKey(end) !== 'tile_end') throw new Error('Unreviewed Ink Pavilion route destination')
  connect(end)
  return { links, transfers }
}

/** Read positive ordinary spawn cohorts before the waypoint connections are deduplicated. */
export function* readInkPavilionOrdinaryRouteSpawns(level) {
  for (const wave of level.waves) {
    if (wave.advancedWaveTag) throw new Error('Unreviewed Ink Pavilion wave condition')
    for (const fragment of wave.fragments) {
      const actions = readEnemySpawnActions(fragment.actions)
      if (!actions) throw new Error('Invalid Ink Pavilion wave actions')
      for (const action of actions) {
        if (action.actionType !== 'SPAWN' || action.hiddenGroup) continue
        if (action.managedByScheduler !== true || action.randomSpawnGroupKey || action.randomSpawnGroupPackKey
          || !Number.isSafeInteger(action.count) || action.count < 0) throw new Error('Unreviewed Ink Pavilion spawn')
        if (!action.count) continue
        if (!Number.isSafeInteger(action.routeIndex) || action.routeIndex < 0) throw new Error('Invalid Ink Pavilion route reference')
        const route = level.routes[action.routeIndex]
        if (!route?.startPosition) throw new Error('Ink Pavilion spawn route missing a known entrance')
        yield { route, count: action.count, enemyId: action.key }
      }
    }
  }
}

/** Aggregate the visible waypoint connections without retaining individual routes or spawn schedules. */
export function buildInkPavilionRouteOverview(level) {
  const geometry = extractMapGeometry(level)
  const entrances = getMapEntrances(geometry)
  const entranceGroups = new Map(entrances.map(({ row, col, label }) => [`${row}:${col}`, {
    entrance: label,
    position: { row: geometry.grid.length - 1 - row, col },
    spawnCount: 0,
    shapes: new Set(),
    links: new Map(),
    transfers: new Map(),
  }]))

  for (const { route, count } of readInkPavilionOrdinaryRouteSpawns(level)) {
    const group = entranceGroups.get(positionKey(route.startPosition))
    if (!group) throw new Error('Ink Pavilion spawn route missing a known entrance')
    const { links, transfers } = describeConnections(route, geometry)
    group.shapes.add(JSON.stringify([links, transfers]))
    group.spawnCount += count
    for (const link of links) group.links.set(linkKey(link), link)
    for (const link of transfers) group.transfers.set(linkKey(link), link)
  }
  const groups = [...entranceGroups.values()].filter(group => group.spawnCount > 0).map(group => ({
    entrance: group.entrance,
    position: group.position,
    routeCount: group.shapes.size,
    spawnCount: group.spawnCount,
    links: [...group.links.values()].sort(compareLink),
    transfers: [...group.transfers.values()].sort(compareLink),
  }))
  return {
    schemaVersion: 1,
    version: 1,
    publishedAt: '2026-12-11',
    ruleVersion: 'ink-pavilion-waypoint-connections-v1',
    change: { summary: '指標なしの基本出現を出現口ごとに集計し、登録経由点を結ぶ線と転送の関係を保存。' },
    source: { repository, locale, revision, file: sourceFile },
    scope: { criteria: 'none', spawnScope: 'unconditional-main-wave-only', connectionBasis: 'registered-waypoints' },
    groups,
  }
}

export async function readPinnedInkPavilionLevel(fetchImpl = fetch) {
  const url = `https://raw.githubusercontent.com/${repository}/${revision}/${locale}/gamedata/${sourceFile.path}`
  const response = await fetchImpl(url, { signal: AbortSignal.timeout(30000) })
  if (!response.ok) throw new Error(`Public game data: HTTP ${response.status}`)
  const bytes = Buffer.from(await response.arrayBuffer())
  if (createHash('sha256').update(bytes).digest('hex') !== sourceFile.sha256) throw new Error('Unexpected Ink Pavilion level SHA-256')

  return JSON.parse(bytes.toString('utf8'))
}

export async function generateInkPavilionRouteOverview({ write = false, fetchImpl = fetch } = {}) {
  const snapshot = buildInkPavilionRouteOverview(await readPinnedInkPavilionLevel(fetchImpl))
  const output = `${JSON.stringify(snapshot, null, 2)}\n`
  let previous
  try {
    previous = await readFile(OUTPUT, 'utf8')
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
  if (previous === undefined && write) await writeFile(OUTPUT, output, { flag: 'wx' })
  else if (previous === undefined) throw new Error('Route overview missing; run with --write to create v1')
  else if (previous.replace(/\r\n/g, '\n') !== output) throw new Error('Published route overview v1 differs; introduce a new version')
  return snapshot
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const snapshot = await generateInkPavilionRouteOverview({ write: process.argv.includes('--write') })
  console.log(`Ink Pavilion route overview v${snapshot.version}: ${snapshot.groups.length} entrances; snapshot verified`)
}
