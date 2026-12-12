import { createHash } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { aggregateConnectionTraffic } from './generateInkPavilionConnectionTraffic.mjs'
import { estimateGroundConnections } from './generateInkPavilionRouteEstimate.mjs'
import {
  buildInkPavilionRouteOverview, describeConnections, readInkPavilionOrdinaryRouteSpawns, readPinnedInkPavilionLevel,
} from './generateInkPavilionRouteOverview.mjs'
import { aggregateGroundTraffic } from './generateInkPavilionRouteTraffic.mjs'
import { buildInkPavilionWaveCounts } from './generateInkPavilionWaveCounts.mjs'
import terrainSnapshot from '../src/data/ink-pavilion/v1.json' with { type: 'json' }
import waveCounts from '../src/data/ink-pavilion/wave-counts-v1.json' with { type: 'json' }
import routeOverview from '../src/data/ink-pavilion/route-overview-v1.json' with { type: 'json' }
import routeEstimate from '../src/data/ink-pavilion/route-estimate-v1.json' with { type: 'json' }
import groundTraffic from '../src/data/ink-pavilion/route-traffic-v1.json' with { type: 'json' }
import connectionTraffic from '../src/data/ink-pavilion/route-traffic-v2.json' with { type: 'json' }

const OUTPUT = new URL('../src/data/ink-pavilion/route-sections-v1.json', import.meta.url)
const { geometry } = terrainSnapshot
const groundEntrances = ['B', 'D']
const positionKey = ({ row, col }) => row + ':' + col
const edgeKey = ({ from, to }) => positionKey(from) + '>' + positionKey(to)

function buildSection(level, waveNumber, fragmentNumber, expectedCount) {
  const { groups } = buildInkPavilionRouteOverview(level)
  const groupsByPosition = new Map(groups.map(group => [positionKey(group.position), group]))
  const cohorts = { B: [], C: [], D: [] }
  for (const { route, count } of readInkPavilionOrdinaryRouteSpawns(level)) {
    const { row, col } = route.startPosition
    const group = groupsByPosition.get(positionKey({ row: geometry.grid.length - 1 - row, col }))
    if (!Object.hasOwn(cohorts, group?.entrance)) throw new Error('Unreviewed Ink Pavilion section entrance')
    const { links, transfers } = describeConnections(route, geometry)
    if (group.entrance !== 'C'
      && (route.motionMode !== 'WALK' || route.allowDiagonalMove !== true || transfers.length)) {
      throw new Error('Unreviewed Ink Pavilion section ground motion')
    }
    cohorts[group.entrance].push({ count, links })
  }

  if (groups.reduce((total, group) => total + group.spawnCount, 0) !== expectedCount) {
    throw new Error('Ink Pavilion route section count disagrees with published wave counts')
  }

  return {
    waveNumber,
    fragmentNumber,
    groups,
    groundEstimates: Object.fromEntries(groundEntrances.map(entrance => [
      entrance, estimateGroundConnections(geometry, groups.find(group => group.entrance === entrance)?.links ?? []),
    ])),
    groundTraffic: Object.fromEntries(groundEntrances.map(entrance => [
      entrance, aggregateGroundTraffic(geometry, cohorts[entrance]),
    ])),
    connectionTraffic: Object.fromEntries(Object.entries(cohorts).map(([entrance, spawns]) => [
      entrance, aggregateConnectionTraffic(spawns),
    ])),
  }
}

function verifyTrafficTotals(sections, field, publishedGroups) {
  for (const [entrance, published] of Object.entries(publishedGroups)) {
    const totals = new Map()
    for (const section of sections) {
      for (const edge of section[field][entrance]) {
        const key = edgeKey(edge)
        const total = totals.get(key) ?? { min: 0, max: 0 }
        total.min += edge.min
        total.max += edge.max
        totals.set(key, total)
      }
    }
    if (totals.size !== published.length || published.some(edge => {
      const total = totals.get(edgeKey(edge))
      return total?.min !== edge.min || total?.max !== edge.max
    })) {
      throw new Error('Ink Pavilion section traffic disagrees with published ' + field + ' at entrance ' + entrance)
    }
  }
}

const describeInput = (path, snapshot) => ({
  path: 'src/data/ink-pavilion/' + path,
  version: snapshot.version,
  canonicalJsonSha256: createHash('sha256').update(JSON.stringify(snapshot)).digest('hex'),
})

export function buildInkPavilionRouteSections(level) {
  const observed = buildInkPavilionWaveCounts(level)
  if (observed.waveCount !== waveCounts.waveCount
    || JSON.stringify(observed.fragments) !== JSON.stringify(waveCounts.fragments)) {
    throw new Error('Ink Pavilion level disagrees with published wave counts')
  }

  const sections = waveCounts.fragments.map(({ waveNumber, fragmentNumber, spawnCount }) => {
    const wave = level.waves[waveNumber - 1]
    const fragment = wave.fragments[fragmentNumber - 1]
    return buildSection({ ...level, waves: [{ ...wave, fragments: [fragment] }] }, waveNumber, fragmentNumber, spawnCount)
  })
  verifyTrafficTotals(sections, 'groundTraffic', groundTraffic.groups)
  verifyTrafficTotals(sections, 'connectionTraffic', connectionTraffic.groups)

  return {
    schemaVersion: 1,
    version: 1,
    publishedAt: '2026-12-12',
    ruleVersion: 'ink-pavilion-spawn-fragment-routes-v1',
    change: { summary: '指標なしの通常出現を登録されたウェーブ内の区間ごとに集計。' },
    source: routeOverview.source,
    inputs: [
      describeInput('v1.json', terrainSnapshot),
      describeInput('wave-counts-v1.json', waveCounts),
      describeInput('route-overview-v1.json', routeOverview),
      describeInput('route-estimate-v1.json', routeEstimate),
      describeInput('route-traffic-v1.json', groundTraffic),
      describeInput('route-traffic-v2.json', connectionTraffic),
    ],
    scope: {
      ...routeOverview.scope,
      grouping: 'spawn-action-wave-and-fragment',
      groundEstimateRule: routeEstimate.ruleVersion,
    },
    sections,
  }
}

export async function generateInkPavilionRouteSections({ write = false, fetchImpl = fetch } = {}) {
  const snapshot = buildInkPavilionRouteSections(await readPinnedInkPavilionLevel(fetchImpl))
  const output = JSON.stringify(snapshot, null, 2) + '\n'
  let previous
  try {
    previous = await readFile(OUTPUT, 'utf8')
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
  if (previous === undefined && write) await writeFile(OUTPUT, output, { flag: 'wx' })
  else if (previous === undefined) throw new Error('Route sections missing; run with --write to create v1')
  else if (previous.replace(/\r\n/g, '\n') !== output) throw new Error('Published route sections v1 differs; introduce a new version')
  return snapshot
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const snapshot = await generateInkPavilionRouteSections({ write: process.argv.includes('--write') })
  console.log('Ink Pavilion route sections v' + snapshot.version + ': ' + snapshot.sections.length + ' sections; snapshot verified')
}
