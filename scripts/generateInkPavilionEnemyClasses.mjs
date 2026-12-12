import { createHash } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import enemySnapshot from '../src/data/ink-pavilion/v1.json' with { type: 'json' }
import { ENEMY_LEVEL_TYPES } from '../src/types/enemy.ts'

const { repository, locale, revision, files } = enemySnapshot.source
const sourceFile = files.find(({ path }) => path === 'excel/enemy_handbook_table.json')
const OUTPUT = new URL('../src/data/ink-pavilion/enemy-classes-v1.json', import.meta.url)

export function buildInkPavilionEnemyClasses(handbook) {
  const enemies = [...enemySnapshot.defaultEnemies, ...enemySnapshot.conditionalEnemies]
  const levels = Object.fromEntries(enemies.map(({ id }) => {
    const level = handbook.enemyData?.[id]?.enemyLevel
    if (!ENEMY_LEVEL_TYPES.includes(level)) throw new Error(`Unrecognized Ink Pavilion enemy class: ${id}`)
    return [id, level]
  }))

  return {
    schemaVersion: 1,
    version: 1,
    publishedAt: '2026-12-12',
    ruleVersion: 'ink-pavilion-enemy-classes-v1',
    change: { summary: '基本出現と条件付き出現の敵8種について、敵図鑑での区分を保存。' },
    enemySnapshotVersion: enemySnapshot.version,
    source: { repository, locale, revision, file: sourceFile },
    levels,
  }
}

export async function generateInkPavilionEnemyClasses({ write = false, fetchImpl = fetch } = {}) {
  const url = `https://raw.githubusercontent.com/${repository}/${revision}/${locale}/gamedata/${sourceFile.path}`
  const response = await fetchImpl(url, { signal: AbortSignal.timeout(30000) })
  if (!response.ok) throw new Error(`Public enemy handbook: HTTP ${response.status}`)
  const bytes = Buffer.from(await response.arrayBuffer())
  if (createHash('sha256').update(bytes).digest('hex') !== sourceFile.sha256) {
    throw new Error('Unexpected Ink Pavilion enemy handbook SHA-256')
  }

  const snapshot = buildInkPavilionEnemyClasses(JSON.parse(bytes.toString('utf8')))
  const output = `${JSON.stringify(snapshot, null, 2)}\n`
  let previous
  try {
    previous = await readFile(OUTPUT, 'utf8')
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
  if (previous === undefined && write) await writeFile(OUTPUT, output, { flag: 'wx' })
  else if (previous === undefined) throw new Error('Enemy classes missing; run with --write to create v1')
  else if (previous.replace(/\r\n/g, '\n') !== output) throw new Error('Published enemy classes v1 differs; introduce a new version')
  return snapshot
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const snapshot = await generateInkPavilionEnemyClasses({ write: process.argv.includes('--write') })
  console.log(`Ink Pavilion enemy classes v${snapshot.version}: ${Object.keys(snapshot.levels).length} enemies; snapshot verified`)
}
