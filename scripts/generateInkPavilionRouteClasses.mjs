import { createHash } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import {
  describeConnections, readInkPavilionOrdinaryRouteSpawns, readPinnedInkPavilionLevel,
} from './generateInkPavilionRouteOverview.mjs'
import { aggregateGroundTraffic } from './generateInkPavilionRouteTraffic.mjs'
import { aggregateConnectionTraffic } from './generateInkPavilionConnectionTraffic.mjs'
import terrain from '../src/data/ink-pavilion/v1.json' with { type: 'json' }
import sections from '../src/data/ink-pavilion/route-sections-v1.json' with { type: 'json' }
import groundTraffic from '../src/data/ink-pavilion/route-traffic-v1.json' with { type: 'json' }
import connectionTraffic from '../src/data/ink-pavilion/route-traffic-v2.json' with { type: 'json' }
import enemyClasses from '../src/data/ink-pavilion/enemy-classes-v1.json' with { type: 'json' }
import { getInkPavilionEnemyClass } from '../src/lib/inkPavilionEnemyClasses.ts'
import { getInkPavilionRouteEdgeKey } from '../src/lib/inkPavilionRouteTraffic.ts'
import { ENEMY_LEVEL_TYPES } from '../src/types/enemy.ts'

const OUTPUT = new URL('../src/data/ink-pavilion/route-classes-v1.json', import.meta.url)
const { geometry } = terrain
const { groups: ground } = groundTraffic
const { groups: connections } = connectionTraffic
const entrances = ['B', 'C', 'D']
const groundEntrances = ['B', 'D']

/** Keep stripe counts only where both the enemy class and traffic are known. */
export function aggregateInkPavilionRouteClassTraffic(cohorts, aggregateTraffic, reference) {
  const byClass = Object.fromEntries(ENEMY_LEVEL_TYPES.map(level => [level, []]))
  for (const cohort of cohorts) {
    if (!Object.hasOwn(byClass, cohort.level)) throw new Error('Unexpected Ink Pavilion enemy class')
    byClass[cohort.level].push(cohort)
  }

  const expected = new Map(reference.map(edge => [getInkPavilionRouteEdgeKey(edge), edge]))
  const breakdown = Object.fromEntries(ENEMY_LEVEL_TYPES.map(level => [
    level, new Map(aggregateTraffic(byClass[level]).map(edge => [getInkPavilionRouteEdgeKey(edge), edge])),
  ]))
  if (Object.values(breakdown).some(edges => [...edges.keys()].some(key => !expected.has(key)))) {
    throw new Error('Ink Pavilion route class edge is absent from published traffic')
  }

  const composition = {}
  for (const [key, edge] of expected) {
    const min = ENEMY_LEVEL_TYPES.reduce((sum, level) => sum + (breakdown[level].get(key)?.min ?? 0), 0)
    const max = ENEMY_LEVEL_TYPES.reduce((sum, level) => sum + (breakdown[level].get(key)?.max ?? 0), 0)
    if (min !== edge.min || max !== edge.max) {
      throw new Error('Ink Pavilion route class counts disagree with published traffic at ' + key)
    }
    if (min === max && max > 0 && !breakdown.UNKNOWN.has(key)) {
      composition[key] = {
        normal: breakdown.NORMAL.get(key)?.max ?? 0,
        elite: breakdown.ELITE.get(key)?.max ?? 0,
        boss: breakdown.BOSS.get(key)?.max ?? 0,
      }
    }
  }
  return composition
}

function sectionCohorts(level, entranceByPosition) {
  const cohorts = { B: [], C: [], D: [] }
  for (const { route, count, enemyId } of readInkPavilionOrdinaryRouteSpawns(level)) {
    const { row, col } = route.startPosition
    const entrance = entranceByPosition.get((geometry.grid.length - 1 - row) + ':' + col)
    if (!Object.hasOwn(cohorts, entrance)) throw new Error('Unreviewed Ink Pavilion route class entrance')
    const { links, transfers } = describeConnections(route, geometry)
    if (entrance !== 'C' && (route.motionMode !== 'WALK' || route.allowDiagonalMove !== true || transfers.length)) {
      throw new Error('Unreviewed Ink Pavilion route class ground motion')
    }
    cohorts[entrance].push({ count, links, level: getInkPavilionEnemyClass(enemyId) })
  }
  return cohorts
}

function describeClassTraffic(cohorts, groundReference, connectionReference) {
  return {
    groundTraffic: Object.fromEntries(groundEntrances.map(entrance => [
      entrance, aggregateInkPavilionRouteClassTraffic(
        cohorts[entrance], group => aggregateGroundTraffic(geometry, group), groundReference[entrance],
      ),
    ])),
    connectionTraffic: Object.fromEntries(entrances.map(entrance => [
      entrance, aggregateInkPavilionRouteClassTraffic(
        cohorts[entrance], aggregateConnectionTraffic, connectionReference[entrance],
      ),
    ])),
  }
}

const describeInput = (file, data) => ({
  path: 'src/data/ink-pavilion/' + file,
  version: data.version,
  canonicalJsonSha256: createHash('sha256').update(JSON.stringify(data)).digest('hex'),
})

export function buildInkPavilionRouteClasses(level) {
  const entranceByPosition = new Map(sections.sections.flatMap(section => section.groups.map(({ position, entrance }) =>
    [position.row + ':' + position.col, entrance],
  )))
  const wholeStage = sectionCohorts(level, entranceByPosition)
  const routeSections = Object.fromEntries(sections.sections.map(section => {
    const wave = level.waves[section.waveNumber - 1]
    const fragment = wave.fragments[section.fragmentNumber - 1]
    const cohorts = sectionCohorts({ ...level, waves: [{ ...wave, fragments: [fragment] }] }, entranceByPosition)
    return [section.fragmentNumber, describeClassTraffic(cohorts, section.groundTraffic, section.connectionTraffic)]
  }))

  return {
    schemaVersion: 1,
    version: 1,
    publishedAt: '2026-12-12',
    ruleVersion: 'ink-pavilion-route-class-composition-v1',
    change: { summary: '指標なしで確定する移動区間の通過数を通常・エリート・ボスに分けて保存。' },
    source: sections.source,
    inputs: [
      describeInput('route-sections-v1.json', sections),
      describeInput('route-traffic-v1.json', groundTraffic),
      describeInput('route-traffic-v2.json', connectionTraffic),
      describeInput('enemy-classes-v1.json', enemyClasses),
    ],
    sections: { ...routeSections, all: describeClassTraffic(wholeStage, ground, connections) },
  }
}

export async function generateInkPavilionRouteClasses({ write = false, fetchImpl = fetch } = {}) {
  const snapshot = buildInkPavilionRouteClasses(await readPinnedInkPavilionLevel(fetchImpl))
  const output = JSON.stringify(snapshot, null, 2) + '\n'
  let previous
  try {
    previous = await readFile(OUTPUT, 'utf8')
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
  if (previous === undefined && write) await writeFile(OUTPUT, output, { flag: 'wx' })
  else if (previous === undefined) throw new Error('Route classes missing; run with --write to create v1')
  else if (previous.replace(/\r\n/g, '\n') !== output) throw new Error('Published route classes v1 differs; introduce a new version')
  return snapshot
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const snapshot = await generateInkPavilionRouteClasses({ write: process.argv.includes('--write') })
  console.log('Ink Pavilion route classes v' + snapshot.version + ': snapshot verified')
}
