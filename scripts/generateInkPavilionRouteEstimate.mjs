import { createHash } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import terrainSnapshot from '../src/data/ink-pavilion/v1.json' with { type: 'json' }
import routeSnapshot from '../src/data/ink-pavilion/route-overview-v1.json' with { type: 'json' }

const OUTPUT = new URL('../src/data/ink-pavilion/route-estimate-v1.json', import.meta.url)
const GROUND_ENTRANCES = ['B', 'D']
const STEPS = [[-1, 0], [0, -1], [0, 1], [1, 0], [-1, -1], [-1, 1], [1, -1], [1, 1]]
const sameDistance = (left, right) => Math.abs(left - right) < 1e-9
const comparePosition = (left, right) => left.row - right.row || left.col - right.col
const compareLink = (left, right) => comparePosition(left.from, right.from) || comparePosition(left.to, right.to)

function buildGridGraph(walkable) {
  const columns = walkable[0]?.length ?? 0
  if (columns < 1 || walkable.some(row => row.length !== columns)) throw new Error('Invalid ground walkability grid')
  const open = (row, col) => walkable[row]?.[col] === true
  const id = (row, col) => row * columns + col
  const position = vertex => ({ row: Math.floor(vertex / columns), col: vertex % columns })
  const neighbors = walkable.flatMap((cells, row) => cells.map((canWalk, col) => {
    if (!canWalk) return []
    return STEPS.flatMap(([dr, dc]) => {
      if (!open(row + dr, col + dc)) return []
      const diagonal = dr !== 0 && dc !== 0
      if (diagonal && (!open(row + dr, col) || !open(row, col + dc))) return []
      return [{ to: id(row + dr, col + dc), distance: diagonal ? Math.SQRT2 : 1 }]
    })
  }))
  return { open, id, position, neighbors }
}

function shortestDistances(neighbors, start, goal) {
  const distance = Array(neighbors.length).fill(Infinity)
  const settled = new Set()
  distance[start] = 0
  // The analysis grid is small. A linear scan avoids a separate priority queue.
  while (true) {
    let at = -1
    let best = Infinity
    for (let index = 0; index < distance.length; index++) {
      if (distance[index] < best && !settled.has(index)) {
        at = index
        best = distance[index]
      }
    }
    if (at === -1) return null
    settled.add(at)
    if (at === goal) return { distance, order: [...settled] }
    for (const edge of neighbors[at]) distance[edge.to] = Math.min(distance[edge.to], best + edge.distance)
  }
}

/** Classify grid edges by whether they occur on every shortest path between the two cells. */
export function findShortestGroundLinks(walkable, from, to) {
  const graph = buildGridGraph(walkable)
  if (!graph.open(from.row, from.col) || !graph.open(to.row, to.col)) return null
  const start = graph.id(from.row, from.col)
  const goal = graph.id(to.row, to.col)
  const result = shortestDistances(graph.neighbors, start, goal)
  if (!result) return null
  const { distance, order } = result

  // Retain only distance-increasing edges that can reach the goal at its shortest distance.
  // Count suffixes and prefixes in the acyclic graph without listing complete paths.
  const outgoing = new Map()
  const suffixes = new Map([[goal, 1n]])
  for (const vertex of [...order].reverse()) {
    if (vertex === goal) continue
    const next = graph.neighbors[vertex].filter(edge =>
      suffixes.has(edge.to) && sameDistance(distance[vertex] + edge.distance, distance[edge.to]),
    )
    if (!next.length) continue
    outgoing.set(vertex, next)
    suffixes.set(vertex, next.reduce((sum, edge) => sum + suffixes.get(edge.to), 0n))
  }

  const prefixes = new Map([[start, 1n]])
  const links = []
  for (const vertex of order) {
    const count = prefixes.get(vertex) ?? 0n
    for (const edge of outgoing.get(vertex) ?? []) {
      links.push({
        from: graph.position(vertex),
        to: graph.position(edge.to),
        alternative: count * suffixes.get(edge.to) !== suffixes.get(start),
      })
      prefixes.set(edge.to, (prefixes.get(edge.to) ?? 0n) + count)
    }
  }
  return links.sort(compareLink)
}

function groundCells({ grid, tiles }) {
  return grid.map(row => row.map(index => {
    const tile = tiles[index]
    return tile.heightType === 'LOWLAND' && tile.tileKey !== 'tile_hole'
      && (tile.passableMask === 'ALL' || tile.passableMask === 'WALK_ONLY')
  }))
}

export function estimateGroundConnections(geometry, connections) {
  const walkable = groundCells(geometry)
  const found = new Map()
  let unresolvedCount = 0
  for (const { from, to } of connections) {
    const candidates = findShortestGroundLinks(walkable, from, to)
    if (candidates === null) {
      unresolvedCount++
      continue
    }
    for (const link of candidates) {
      const key = `${link.from.row}:${link.from.col}>${link.to.row}:${link.to.col}`
      const previous = found.get(key)
      if (!previous || !link.alternative) found.set(key, link)
    }
  }
  return { links: [...found.values()].sort(compareLink), unresolvedCount }
}

const describeSource = (path, snapshot) => ({
  path, version: snapshot.version, canonicalJsonSha256: createHash('sha256').update(JSON.stringify(snapshot)).digest('hex'),
})

export function buildInkPavilionRouteEstimate() {
  const groups = GROUND_ENTRANCES.map(entrance => {
    const group = routeSnapshot.groups.find(value => value.entrance === entrance)
    if (!group || group.transfers.length) throw new Error(`Expected ground waypoint connections for entrance ${entrance}`)
    return [entrance, group]
  })
  return {
    schemaVersion: 1,
    version: 1,
    publishedAt: '2026-12-11',
    ruleVersion: 'ink-pavilion-ground-shortest-candidates-v1',
    change: { summary: '出現口B・Dの登録経由点間について、地上を通る最短経路の候補を集計。' },
    sources: [
      describeSource('src/data/ink-pavilion/v1.json', terrainSnapshot),
      describeSource('src/data/ink-pavilion/route-overview-v1.json', routeSnapshot),
    ],
    assumptions: {
      coordinates: 'screen-top-left',
      allowedHeight: 'LOWLAND',
      passableMasks: ['ALL', 'WALK_ONLY'],
      holesAllowed: false,
      orthogonalDistance: 1,
      diagonalDistance: 'sqrt(2)',
      diagonalSideCellsMustBeWalkable: true,
      keepAllShortestCandidates: true,
    },
    segmentCounts: Object.fromEntries(groups.map(([entrance, group]) => [entrance, group.links.length])),
    groups: Object.fromEntries(groups.map(([entrance, group]) => [
      entrance, estimateGroundConnections(terrainSnapshot.geometry, group.links),
    ])),
  }
}

async function verifyOrWriteSnapshot(write) {
  const snapshot = buildInkPavilionRouteEstimate()
  const output = `${JSON.stringify(snapshot, null, 2)}\n`
  let previous
  try {
    previous = await readFile(OUTPUT, 'utf8')
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
  if (previous === undefined && write) await writeFile(OUTPUT, output, { flag: 'wx' })
  else if (previous === undefined) throw new Error('Route estimate missing; run with --write to create v1')
  else if (previous.replace(/\r\n/g, '\n') !== output) throw new Error('Published route estimate v1 differs; introduce a new version')
  console.log(`Ink Pavilion route estimate v${snapshot.version}: ${Object.values(snapshot.segmentCounts).reduce((total, count) => total + count, 0)} ground connections; snapshot verified`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await verifyOrWriteSnapshot(process.argv.includes('--write'))
}
