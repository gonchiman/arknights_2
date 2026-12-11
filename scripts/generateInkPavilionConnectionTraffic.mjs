import { createHash } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import {
  describeConnections, readInkPavilionOrdinaryRouteSpawns, readPinnedInkPavilionLevel,
} from './generateInkPavilionRouteOverview.mjs'
import terrainSnapshot from '../src/data/ink-pavilion/v1.json' with { type: 'json' }
import routeSnapshot from '../src/data/ink-pavilion/route-overview-v1.json' with { type: 'json' }
import groundTrafficSnapshot from '../src/data/ink-pavilion/route-traffic-v1.json' with { type: 'json' }

const OUTPUT = new URL('../src/data/ink-pavilion/route-traffic-v2.json', import.meta.url)
const positionKey = ({ row, col }) => `${row}:${col}`
const edgeKey = ({ from, to }) => `${positionKey(from)}>${positionKey(to)}`
const comparePosition = (left, right) => left.row - right.row || left.col - right.col

/** Count a spawn cohort once for each different directed registered connection it uses. */
export function aggregateConnectionTraffic(cohorts) {
  const counts = new Map()
  for (const { count, links } of cohorts) {
    if (!Number.isSafeInteger(count) || count <= 0) throw new Error('Invalid Ink Pavilion connection traffic count')
    const used = new Map(links.map(link => [edgeKey(link), link]))
    for (const [key, { from, to }] of used) {
      const previous = counts.get(key)?.min ?? 0
      counts.set(key, { from, to, min: previous + count, max: previous + count })
    }
  }
  return [...counts.values()].sort((left, right) =>
    comparePosition(left.from, right.from) || comparePosition(left.to, right.to),
  )
}

function describeSource(path, snapshot) {
  return {
    path,
    version: snapshot.version,
    canonicalJsonSha256: createHash('sha256').update(JSON.stringify(snapshot)).digest('hex'),
  }
}

export function buildInkPavilionConnectionTraffic(level) {
  const { geometry } = terrainSnapshot
  const routeGroups = new Map(routeSnapshot.groups.map(group => [positionKey(group.position), { group, cohorts: [] }]))
  for (const { route, count } of readInkPavilionOrdinaryRouteSpawns(level)) {
    const { row, col } = route.startPosition
    const entrance = routeGroups.get(positionKey({ row: geometry.grid.length - 1 - row, col }))
    if (!entrance) throw new Error('Ink Pavilion connection cohort missing a known entrance')
    const { links } = describeConnections(route, geometry)
    entrance.cohorts.push({ count, links })
  }

  const groups = Object.fromEntries([...routeGroups.values()].map(({ group, cohorts }) => {
    const { entrance, spawnCount, links } = group
    if (cohorts.reduce((total, cohort) => total + cohort.count, 0) !== spawnCount) {
      throw new Error(`Ink Pavilion connection cohorts disagree with route overview: ${entrance}`)
    }
    const counts = aggregateConnectionTraffic(cohorts)
    if (counts.length !== links.length || counts.some((edge, index) => edgeKey(edge) !== edgeKey(links[index]))) {
      throw new Error(`Ink Pavilion connection edges disagree with route overview: ${entrance}`)
    }
    return [entrance, counts]
  }))

  return {
    schemaVersion: 1,
    version: 2,
    publishedAt: '2026-12-11',
    ruleVersion: 'ink-pavilion-waypoint-connection-traffic-v1',
    change: { summary: '通過数の集計対象に出現口B・C・Dの登録経由地点間の接続を追加。' },
    source: routeSnapshot.source,
    inputs: [
      describeSource('src/data/ink-pavilion/v1.json', terrainSnapshot),
      describeSource('src/data/ink-pavilion/route-overview-v1.json', routeSnapshot),
      describeSource('src/data/ink-pavilion/route-traffic-v1.json', groundTrafficSnapshot),
    ],
    assumptions: {
      criteria: 'none',
      spawnScope: 'unconditional-main-wave-only',
      coordinates: 'screen-top-left',
      connectionBasis: 'registered-waypoints',
      transfersIncluded: false,
      units: 'enemies',
      countOncePerSpawnAndDirectedEdge: true,
    },
    groups,
  }
}

export async function generateInkPavilionConnectionTraffic({ write = false, fetchImpl = fetch } = {}) {
  const snapshot = buildInkPavilionConnectionTraffic(await readPinnedInkPavilionLevel(fetchImpl))
  const output = `${JSON.stringify(snapshot, null, 2)}\n`
  let previous
  try {
    previous = await readFile(OUTPUT, 'utf8')
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
  if (previous === undefined && write) await writeFile(OUTPUT, output, { flag: 'wx' })
  else if (previous === undefined) throw new Error('Connection traffic missing; run with --write to create v2')
  else if (previous.replace(/\r\n/g, '\n') !== output) throw new Error('Published route traffic v2 differs; introduce a new version')
  return snapshot
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const snapshot = await generateInkPavilionConnectionTraffic({ write: process.argv.includes('--write') })
  const counts = Object.entries(snapshot.groups).map(([entrance, links]) => `${entrance} ${links.length}`).join(' / ')
  console.log(`Ink Pavilion connection traffic v${snapshot.version}: ${counts}; snapshot verified`)
}
