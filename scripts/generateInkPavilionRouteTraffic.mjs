import { createHash } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { describeConnections, readInkPavilionOrdinaryRouteSpawns, readPinnedInkPavilionLevel } from './generateInkPavilionRouteOverview.mjs'
import { estimateGroundConnections } from './generateInkPavilionRouteEstimate.mjs'
import terrainSnapshot from '../src/data/ink-pavilion/v1.json' with { type: 'json' }
import routeSnapshot from '../src/data/ink-pavilion/route-overview-v1.json' with { type: 'json' }
import estimateSnapshot from '../src/data/ink-pavilion/route-estimate-v1.json' with { type: 'json' }

const OUTPUT = new URL('../src/data/ink-pavilion/route-traffic-v1.json', import.meta.url)
const GROUND_ENTRANCES = ['B', 'D']
const positionKey = ({ row, col }) => `${row}:${col}`
const edgeKey = ({ from, to }) => `${positionKey(from)}>${positionKey(to)}`
const comparePosition = (left, right) => left.row - right.row || left.col - right.col

/** A single spawn cohort contributes at most once to a particular directed edge. */
export function aggregateGroundTraffic(geometry, cohorts) {
  const counts = new Map()
  for (const { count, links } of cohorts) {
    if (!Number.isSafeInteger(count) || count <= 0) throw new Error('Invalid Ink Pavilion route traffic count')
    // The estimator already merges intervals within this cohort and prefers common edges.
    const estimate = estimateGroundConnections(geometry, links)
    if (estimate.unresolvedCount !== 0) throw new Error('Unresolved Ink Pavilion route traffic connection')
    for (const { from, to, alternative } of estimate.links) {
      const key = edgeKey({ from, to })
      const edge = counts.get(key) ?? { from, to, min: 0, max: 0 }
      if (!alternative) edge.min += count
      edge.max += count
      counts.set(key, edge)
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

export function buildInkPavilionRouteTraffic(level) {
  const { geometry } = terrainSnapshot
  const routeGroups = new Map(GROUND_ENTRANCES.map(entrance => {
    const group = routeSnapshot.groups.find(value => value.entrance === entrance)
    if (!group) throw new Error(`Missing Ink Pavilion route group: ${entrance}`)
    return [positionKey(group.position), { group, cohorts: [] }]
  }))

  for (const { route, count } of readInkPavilionOrdinaryRouteSpawns(level)) {
    const { row, col } = route.startPosition
    const entrance = routeGroups.get(positionKey({ row: geometry.grid.length - 1 - row, col }))
    if (!entrance) continue
    if (route.motionMode !== 'WALK' || route.allowDiagonalMove !== true) throw new Error('Unreviewed Ink Pavilion ground motion')
    const { links, transfers } = describeConnections(route, geometry)
    if (transfers.length) throw new Error('Unreviewed transfer in Ink Pavilion ground traffic')
    entrance.cohorts.push({ count, links })
  }

  const groups = Object.fromEntries([...routeGroups.values()].map(({ group, cohorts }) => {
    const { entrance, spawnCount } = group
    if (cohorts.reduce((total, cohort) => total + cohort.count, 0) !== spawnCount) {
      throw new Error(`Ink Pavilion traffic cohorts disagree with route overview: ${entrance}`)
    }
    const edges = aggregateGroundTraffic(geometry, cohorts)
    const reference = estimateSnapshot.groups[entrance]
    if (reference.unresolvedCount || edges.length !== reference.links.length
      || edges.some((edge, index) => edgeKey(edge) !== edgeKey(reference.links[index]))) {
      throw new Error(`Ink Pavilion traffic edges disagree with route estimate: ${entrance}`)
    }
    return [entrance, edges]
  }))

  return {
    schemaVersion: 1,
    version: 1,
    publishedAt: '2026-12-11',
    ruleVersion: 'ink-pavilion-ground-edge-traffic-v1',
    change: { summary: '指標なしの地上ルートについて、出現口ごとに各移動区間を通る敵の推定数を集計。' },
    source: routeSnapshot.source,
    inputs: [
      describeSource('src/data/ink-pavilion/v1.json', terrainSnapshot),
      describeSource('src/data/ink-pavilion/route-overview-v1.json', routeSnapshot),
      describeSource('src/data/ink-pavilion/route-estimate-v1.json', estimateSnapshot),
    ],
    assumptions: {
      criteria: 'none',
      spawnScope: 'unconditional-main-wave-only',
      coordinates: 'screen-top-left',
      routeRule: estimateSnapshot.ruleVersion,
      units: 'enemies',
      countOncePerSpawnAndDirectedEdge: true,
      range: 'all-to-any-shortest-candidates',
    },
    groups,
  }
}

export async function generateInkPavilionRouteTraffic({ write = false, fetchImpl = fetch } = {}) {
  const snapshot = buildInkPavilionRouteTraffic(await readPinnedInkPavilionLevel(fetchImpl))
  const output = `${JSON.stringify(snapshot, null, 2)}\n`
  let previous
  try {
    previous = await readFile(OUTPUT, 'utf8')
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
  if (previous === undefined && write) await writeFile(OUTPUT, output, { flag: 'wx' })
  else if (previous === undefined) throw new Error('Route traffic missing; run with --write to create v1')
  else if (previous.replace(/\r\n/g, '\n') !== output) throw new Error('Published route traffic v1 differs; introduce a new version')
  return snapshot
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const snapshot = await generateInkPavilionRouteTraffic({ write: process.argv.includes('--write') })
  console.log(`Ink Pavilion route traffic v${snapshot.version}: B ${snapshot.groups.B.length} edges / D ${snapshot.groups.D.length} edges; snapshot verified`)
}
