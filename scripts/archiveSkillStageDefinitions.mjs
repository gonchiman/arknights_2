import { execFileSync } from 'node:child_process'
import { constants } from 'node:fs'
import { copyFile, mkdir, readFile, unlink, writeFile } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { loadSkillRecords } from '../src/lib/arknightsData.ts'
import { getEnemySpawnSkillDataHash } from '../src/lib/damageThreeEnemySpawnInputs.ts'
import { LOCAL_GAME_DATA_RUNTIME_FILES } from '../src/lib/localGameDataContract.ts'
import { collectSkillStageDefinitions } from '../src/lib/skillStageDefinitions.ts'
import { PHYSICAL_ARTS_ENEMY_DAMAGE_EFFECT_POLICY } from '../src/lib/physicalArtsEnemyDamage.ts'
import { readActiveLocalDataSnapshot } from './refreshLocalGameData.mjs'
import { getEnemySpawnCalculationHash } from './lib/enemySpawnCalculationHash.mjs'
import {
  compareDefinitions, definitionDirectory, definitionHash, definitionPath, latestDefinitionVersion,
  readDefinition, stageCounts, verifyDefinition, versionNumber,
} from './lib/skillStageArchive.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const directory = definitionDirectory(root)

export function currentDefinition(skills) {
  const conditions = {
    comparisonPolicy: PHYSICAL_ARTS_ENEMY_DAMAGE_EFFECT_POLICY,
    operatorLevel: 'max', skillRank: 'max', trust: 100, enemyCount: 1,
    referenceDefense: 0, referenceResistance: 0,
    stageWeight: 'equal-among-comparable-stage-groups-then-variants',
  }
  return { conditions, rows: collectSkillStageDefinitions(skills) }
}

async function capture(sourceCheckout) {
  const game = await readActiveLocalDataSnapshot(resolve(sourceCheckout ?? root))
  if (!game?.files.includes(LOCAL_GAME_DATA_RUNTIME_FILES.character)) {
    throw new Error('確認済みの日本版データがある作業フォルダを指定してください。')
  }
  const skills = await loadSkillRecords({
    readTable: async key => JSON.parse(await readFile(resolve(game.directory, LOCAL_GAME_DATA_RUNTIME_FILES[key]), 'utf8')),
  })
  return {
    gameDataRevision: game.revision, skillDataSha256: await getEnemySpawnSkillDataHash(skills),
    calculationSha256: getEnemySpawnCalculationHash(root), ...currentDefinition(skills),
  }
}

export async function publishDefinition(folder, version, summary, definition) {
  const n = versionNumber(version)
  if (!summary?.trim() || /[\r\n]/.test(summary)) throw new Error('更新概要を一文で指定してください。')
  await mkdir(folder, { recursive: true })
  const previousVersion = latestDefinitionVersion(folder)
  if (n !== (previousVersion ? versionNumber(previousVersion) + 1 : 1)) {
    throw new Error('段階定義は既存版を上書きせず、次の連番で保存してください。')
  }
  const previous = previousVersion && readDefinition(folder, previousVersion)
  const counts = stageCounts(definition.rows)
  if (!counts.stages || new Set(definition.rows.map(row => row.key)).size !== counts.candidates) {
    throw new Error('比較可能な段階がないか、段階キーが重複しています。')
  }
  const definitionSha256 = definitionHash(definition)
  if (previous) {
    const { conditions, added, changed, removed } = compareDefinitions(previous, definition)
    if (!conditions && !added.length && !changed.length && !removed.length) {
      throw new Error('前版と段階定義が同じです。既存版を使用してください。')
    }
  }
  const snapshot = { version, previousVersion, summary: summary.trim(), counts, definitionSha256, ...definition }
  // Keep one line per stage so future changes can be reviewed by key.
  const { rows, ...header } = snapshot
  const content = JSON.stringify(header, null, 2).slice(0, -2) + ',\n  "rows": [\n'
    + rows.map(row => '    ' + JSON.stringify(row)).join(',\n') + '\n  ]\n}\n'
  const target = definitionPath(folder, version)
  const temporary = target + '.' + randomUUID() + '.tmp'
  try {
    await writeFile(temporary, content, { flag: 'wx' })
    await copyFile(temporary, target, constants.COPYFILE_EXCL)
  } finally {
    await unlink(temporary).catch(error => { if (error.code !== 'ENOENT') throw error })
  }
  return readDefinition(folder, version)
}

async function main([command, arg, source, ...extra]) {
  if (!command || extra.length) throw new Error('npm run archive:skill-stages -- v1 "更新概要" [ゲームデータの作業フォルダ]')
  if (command === '--diff') {
    const current = readDefinition(directory, source ?? latestDefinitionVersion(directory))
    const from = arg ?? current.previousVersion
    const previous = from ? readDefinition(directory, from) : { rows: [], conditions: null }
    console.log(JSON.stringify({ from, to: current.version, summary: current.summary,
      ...compareDefinitions(previous, current) }, null, 2))
    return
  }
  if (command === '--check') {
    if (source) throw new Error('npm run check:skill-stages -- [ゲームデータの作業フォルダ]')
    const latest = readDefinition(directory, latestDefinitionVersion(directory))
    verifyDefinition(latest, await capture(arg))
    console.log(latest.version, latest.counts)
    return
  }
  versionNumber(command)
  const codeRevision = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim()
  const snapshot = await publishDefinition(directory, command, arg, { codeRevision, ...await capture(source) })
  console.log(snapshot.version, snapshot.counts, snapshot.definitionSha256)
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  await main(process.argv.slice(2))
}
