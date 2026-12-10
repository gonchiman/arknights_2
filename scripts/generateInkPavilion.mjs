import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { extractMapGeometry } from './generateMapDatabase.mjs'
import { resolveMainEnemyReference } from './generate-main-enemy-trends.mjs'
import { readEnemySpawnActions } from './lib/enemySpawnActions.mjs'

export const INK_PAVILION_REVISION = 'd2b8f07783b60d920573e1cf5b2cd8f3e36e1891'
const LEVEL_PATH = 'levels/obt/crisis/v2/level_crisis_v2_05-01.json'
const INPUT_PATHS = [LEVEL_PATH, 'levels/enemydata/enemy_database.json', 'excel/enemy_handbook_table.json']
const OUTPUT = new URL('../src/data/ink-pavilion/v1.json', import.meta.url)
const CONDITIONAL = [
  ['enemy_3012_tjgcb', '「財」の印字で出現'],
  ['enemy_10164_tjgxb', '「兵」の印字で出現'],
  ['enemy_10058_cjfrog', '指標で追加'],
]
const LETTERS = { Empty: '字', Fortune: '財', Highland: '山' }
const FIELDS = { hp: 'maxHp', attack: 'atk', defense: 'def', resistance: 'magicResistance' }

/** Keep analytical classifications and initial values only, never the source level or schedules. */
export function buildInkPavilionSnapshot({ level, enemyDatabase, handbook, sourceHashes }) {
  const geometry = extractMapGeometry(level)
  if (geometry.grid.length !== 8 || geometry.grid.some(row => row.length !== 12)) throw new Error('Unexpected Ink Pavilion dimensions')
  const tileMarks = {}
  level.mapData.map.forEach((row, ri) => row.forEach((tileIndex, col) => {
    const tile = level.mapData.tiles[tileIndex]
    if (tile.tileKey !== 'tile_character') return
    const type = tile.blackboard?.find(entry => entry.key === 'zi_tile_type')?.valueStr
    if (!Object.hasOwn(LETTERS, type)) throw new Error(`Unreviewed initial character: ${String(type)}`)
    tileMarks[`${ri}-${col}`] = LETTERS[type]
  }))
  const container = enemyDatabase.enemies ?? enemyDatabase
  const database = Array.isArray(container) ? Object.fromEntries(container.map(entry => [entry.Key, entry.Value])) : container
  const refs = new Map(level.enemyDbRefs.map(ref => [ref.id, ref]))
  const enemy = id => {
    const ref = refs.get(id)
    if (!ref) throw new Error(`Missing enemy reference: ${id}`)
    const resolved = resolveMainEnemyReference(ref, database)
    const name = handbook.enemyData[id]?.name
    if (typeof name !== 'string' || !name) throw new Error(`Missing Japanese enemy name: ${id}`)
    const stats = Object.fromEntries(Object.entries(FIELDS).map(([field, key]) => {
      const value = resolved.attributes?.[key]
      if (!Number.isFinite(value) || value < 0) throw new Error(`Missing staged ${field}: ${id}`)
      return [field, value]
    }))
    return { id, name, ...stats }
  }
  const counts = new Map()
  for (const wave of level.waves) {
    if (wave.advancedWaveTag) throw new Error('Unreviewed wave condition')
    for (const fragment of wave.fragments) {
      const actions = readEnemySpawnActions(fragment.actions)
      if (!actions) throw new Error('Invalid main-wave action collection')
      for (const action of actions) {
        if (action.actionType !== 'SPAWN' || action.hiddenGroup) continue
        if (action.managedByScheduler !== true || action.randomSpawnGroupKey || action.randomSpawnGroupPackKey
          || !Number.isSafeInteger(action.count) || action.count < 0) throw new Error('Unreviewed default spawn')
        if (action.count) counts.set(action.key, (counts.get(action.key) ?? 0) + action.count)
      }
    }
  }
  const defaultEnemies = [...counts].map(([id, count]) => ({ ...enemy(id), count }))
  if (defaultEnemies.length !== 5 || defaultEnemies.reduce((total, row) => total + row.count, 0) !== 39) {
    throw new Error('Default enemy inventory changed; publish a new snapshot version')
  }
  if (CONDITIONAL.some(([id]) => counts.has(id))) throw new Error('A conditional enemy became a default spawn')
  return {
    schemaVersion: 1,
    version: 1,
    publishedAt: '2026-12-10',
    ruleVersion: 'ink-pavilion-initial-v1',
    change: {
      summary: '墨染めの書閣の初期地形・指標なしの基本出現5種類39体・条件付き3種類を初版として保存。',
      added: [...defaultEnemies.map(row => row.id), ...CONDITIONAL.map(([id]) => id)], changed: [], removed: [],
    },
    source: {
      repository: 'ArknightsAssets/ArknightsGamedata', locale: 'jp', revision: INK_PAVILION_REVISION,
      files: INPUT_PATHS.map(path => ({ path, sha256: sourceHashes[path] })),
      reference: 'https://prts.wiki/w/大炎_墨染书阁',
    },
    scope: {
      criteria: 'none', stats: 'database-level-and-stage-override', counts: 'unconditional-main-wave-only',
      dynamicSpawnsIncluded: false, aggregateDataset: false,
    },
    stage: { id: 'crisis_v2_05-01', levelId: 'obt/crisis/v2/level_crisis_v2_05-01', name: '墨染めの書閣',
      life: level.options.maxLifePoint, initialCost: level.options.initialCost, deployLimit: level.options.characterLimit },
    geometry,
    tileMarks,
    defaultEnemies,
    conditionalEnemies: CONDITIONAL.map(([id, condition]) => ({ ...enemy(id), condition })),
  }
}

export async function generateInkPavilionSnapshot({ write = false, fetchImpl = fetch } = {}) {
  const base = `https://raw.githubusercontent.com/ArknightsAssets/ArknightsGamedata/${INK_PAVILION_REVISION}/jp/gamedata/`
  const inputs = await Promise.all(INPUT_PATHS.map(async path => {
    const response = await fetchImpl(`${base}${path}`, { signal: AbortSignal.timeout(30000) })
    if (!response.ok) throw new Error(`Public game data ${path}: HTTP ${response.status}`)
    const bytes = Buffer.from(await response.arrayBuffer())
    return { path, hash: createHash('sha256').update(bytes).digest('hex'), data: JSON.parse(bytes.toString('utf8')) }
  }))
  const snapshot = buildInkPavilionSnapshot({ level: inputs[0].data, enemyDatabase: inputs[1].data, handbook: inputs[2].data,
    sourceHashes: Object.fromEntries(inputs.map(input => [input.path, input.hash])) })
  const output = `${JSON.stringify(snapshot, null, 2)}\n`
  let previous
  try { previous = await readFile(OUTPUT, 'utf8') } catch (error) { if (error.code !== 'ENOENT') throw error }
  if (previous !== undefined && previous.replace(/\r\n/g, '\n') !== output) {
    throw new Error('Published v1 differs; preserve v1 and introduce a new version')
  }
  if (write && previous === undefined) {
    await mkdir(dirname(fileURLToPath(OUTPUT)), { recursive: true })
    await writeFile(OUTPUT, output, { flag: 'wx' })
  } else if (previous === undefined) throw new Error('Snapshot missing; run with --write to create the initial snapshot')
  return snapshot
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const snapshot = await generateInkPavilionSnapshot({ write: process.argv.includes('--write') })
  console.log(`Ink Pavilion v${snapshot.version}: ${snapshot.defaultEnemies.length} default enemies / 39 spawns; snapshot verified`)
}
