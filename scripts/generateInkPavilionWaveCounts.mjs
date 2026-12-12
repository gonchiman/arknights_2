import { readFile, writeFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { readPinnedInkPavilionLevel } from './generateInkPavilionRouteOverview.mjs'
import { readEnemySpawnActions } from './lib/enemySpawnActions.mjs'
import terrainSnapshot from '../src/data/ink-pavilion/v1.json' with { type: 'json' }

const OUTPUT = new URL('../src/data/ink-pavilion/wave-counts-v1.json', import.meta.url)
const { defaultEnemies } = terrainSnapshot
const expectedIds = new Set(defaultEnemies.map(enemy => enemy.id))

function countFragment(fragment) {
  const actions = readEnemySpawnActions(fragment.actions)
  if (!actions) throw new Error('Invalid Ink Pavilion fragment actions')
  const counts = new Map()
  for (const action of actions) {
    if (action.actionType !== 'SPAWN' || action.hiddenGroup) continue
    if (action.managedByScheduler !== true || action.randomSpawnGroupKey || action.randomSpawnGroupPackKey
      || !Number.isSafeInteger(action.count) || action.count < 0) throw new Error('Unreviewed Ink Pavilion spawn')
    if (!action.count) continue
    if (!expectedIds.has(action.key)) throw new Error('Unknown Ink Pavilion default enemy')
    counts.set(action.key, (counts.get(action.key) ?? 0) + action.count)
  }
  return defaultEnemies.flatMap(({ id }) => counts.has(id) ? [{ id, count: counts.get(id) }] : [])
}

export function buildInkPavilionWaveCounts(level) {
  const fragments = level.waves.flatMap((wave, waveIndex) => {
    if (wave.advancedWaveTag) throw new Error('Unreviewed Ink Pavilion wave condition')
    return wave.fragments.map((fragment, fragmentIndex) => {
      const enemies = countFragment(fragment)
      return {
        waveNumber: waveIndex + 1,
        fragmentNumber: fragmentIndex + 1,
        spawnCount: enemies.reduce((total, enemy) => total + enemy.count, 0),
        enemies,
      }
    })
  })

  const total = new Map()
  for (const { enemies } of fragments) {
    for (const { id, count } of enemies) total.set(id, (total.get(id) ?? 0) + count)
  }
  if (defaultEnemies.some(({ id, count }) => total.get(id) !== count)) {
    throw new Error('Ink Pavilion wave counts disagree with the default enemy inventory')
  }

  const { repository, locale, revision, files } = terrainSnapshot.source
  return {
    schemaVersion: 1,
    version: 1,
    publishedAt: '2026-12-11',
    ruleVersion: 'ink-pavilion-ordinary-wave-counts-v1',
    change: { summary: '指標なしの通常出現数をウェーブ内の区間別・敵別に集計。' },
    source: { repository, locale, revision, file: files[0], terrainDataVersion: terrainSnapshot.version },
    scope: { criteria: 'none', spawnScope: 'unconditional-main-wave-only' },
    waveCount: level.waves.length,
    fragments,
  }
}

export async function generateInkPavilionWaveCounts({ write = false, fetchImpl = fetch } = {}) {
  const snapshot = buildInkPavilionWaveCounts(await readPinnedInkPavilionLevel(fetchImpl))
  const output = `${JSON.stringify(snapshot, null, 2)}\n`
  let previous
  try {
    previous = await readFile(OUTPUT, 'utf8')
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
  if (previous === undefined && write) await writeFile(OUTPUT, output, { flag: 'wx' })
  else if (previous === undefined) throw new Error('Wave counts missing; run with --write to create v1')
  else if (previous.replace(/\r\n/g, '\n') !== output) throw new Error('Published wave counts v1 differ; introduce a new version')
  return snapshot
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const snapshot = await generateInkPavilionWaveCounts({ write: process.argv.includes('--write') })
  const counts = snapshot.fragments.map(fragment => fragment.spawnCount).join(' / ')
  console.log(`Ink Pavilion wave counts v${snapshot.version}: ${snapshot.waveCount} wave, ${counts} spawns; snapshot verified`)
}
