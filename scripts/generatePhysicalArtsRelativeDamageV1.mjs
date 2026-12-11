import { randomUUID } from 'node:crypto'
import { constants } from 'node:fs'
import { copyFile, readFile, unlink, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadSkillRecords } from '../src/lib/arknightsData.ts'
import { getOrderedDamageThreeAttributeEntries } from '../src/lib/damageCalculatorThreeAttributeComparison.ts'
import { buildEnemySpawnPopulation, summarizeEnemySpawnAdvantage } from '../src/lib/damageThreeEnemySpawnAdvantage.ts'
import { getEnemySpawnSkillDataHash } from '../src/lib/damageThreeEnemySpawnInputs.ts'
import { evaluateSkillRankStageSample } from '../src/lib/damageThreeSkillRankStatistics.ts'
import { createEnemyAggregationClient, getEnemyMainStoryScope } from '../src/lib/enemyAggregationData.ts'
import { LOCAL_GAME_DATA_RUNTIME_FILES } from '../src/lib/localGameDataContract.ts'
import { RELATIVE_DAMAGE_OUTPUT_KINDS, summarizeRelativeDamageMargins } from '../src/lib/physicalArtsRelativeDamageMargin.ts'
import { getEnemySpawnCalculationHash } from './lib/enemySpawnCalculationHash.mjs'
import { readActiveLocalDataSnapshot } from './refreshLocalGameData.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const output = resolve(root, 'src/data/physicalArtsRelativeDamageV1.json')
const version = 'v1'
const aggregationVersion = 'v12'
const gameDataRevision = '270115d3ef5dc0e97530bedc168eb3ddb3d14bc6'
const comparisonPolicy = 'excludeAttributeEffects'
const hashCalculation = () => getEnemySpawnCalculationHash(root, undefined, [
  'src/lib/physicalArtsRelativeDamageMargin.ts', 'scripts/generatePhysicalArtsRelativeDamageV1.mjs',
])
const calculationSha256 = hashCalculation()

const [sourceCheckout = root, ...extra] = process.argv.slice(2)
if (extra.length) throw new Error('Usage: node scripts/generatePhysicalArtsRelativeDamageV1.mjs [ゲームデータの作業フォルダ]')
const game = await readActiveLocalDataSnapshot(resolve(sourceCheckout))
if (game?.revision !== gameDataRevision || !game.files.includes(LOCAL_GAME_DATA_RUNTIME_FILES.character)) {
  throw new Error(`日本版 ${gameDataRevision} の確認済みローカルデータを持つ作業フォルダを指定してください。`)
}
const skills = await loadSkillRecords({
  readTable: async key => JSON.parse(await readFile(resolve(game.directory, LOCAL_GAME_DATA_RUNTIME_FILES[key]), 'utf8')),
})

const client = createEnemyAggregationClient({
  fetch: async path => new Response(await readFile(resolve(root, 'public', path.slice(1)))),
})
const index = await client.loadIndex()
const enemyVersion = index.versions.find(entry => entry.id === aggregationVersion)
if (!enemyVersion) throw new Error(`集計版 ${aggregationVersion} が見つかりません。`)
const scope = getEnemyMainStoryScope(await client.loadVersion(enemyVersion))
if (!scope.spawnCountsAvailable) throw new Error('メインストーリーの出現回数がありません。')
const population = buildEnemySpawnPopulation(scope.rows, scope.counts)
if (!population.spawnCount) throw new Error('対象の出現敵がありません。')
const entries = getOrderedDamageThreeAttributeEntries(skills)

const results = {}
for (const kind of RELATIVE_DAMAGE_OUTPUT_KINDS) {
  const stages = entries.filter(entry => entry.kind === kind).flatMap(entry => {
    const stage = evaluateSkillRankStageSample(entry, population.pairs, comparisonPolicy)
    return stage ? [stage] : []
  })
  const result = summarizeRelativeDamageMargins(population.pairs, stages)
  const existing = summarizeEnemySpawnAdvantage(population.pairs, stages)
  const votes = existing.rows[0].skill
  const totals = [
    [result.physical.votes, votes.physicalWins], [result.arts.votes, votes.artsWins],
    [result.ties, votes.ties], [result.totalVotes, votes.count],
  ]
  if (!result.totalVotes || result.skillCount !== existing.skillCount || result.stageCount !== existing.stageCount
    || totals.some(([actual, expected]) => Math.abs(actual - expected) > 1e-7)) {
    throw new Error(`${kind} の票数か集計対象数が既存の得票集計と一致しません。`)
  }
  results[kind] = result
  console.log(`${kind} · ${result.skillCount}スキル · ${result.stageCount}段階 · ${result.totalVotes}票`)
}

const snapshot = {
  version,
  summary: 'メインストーリーに出現する敵に対する物理・術の相対ダメージ差を、出力型別に出現回数で重み付けして集計した。',
  scope: 'main',
  comparisonPolicy,
  unit: 'skill',
  aggregationVersion,
  aggregationPayloadSha256: enemyVersion.payloadSha256,
  gameDataRevision,
  skillDataSha256: await getEnemySpawnSkillDataHash(skills),
  calculationSha256,
  spawnCount: population.spawnCount,
  results,
}
if (hashCalculation() !== calculationSha256) throw new Error('計算コードが変更されました。再実行してください。')
const serialized = JSON.stringify(snapshot, null, 2) + '\n'
const existing = await readFile(output, 'utf8').catch(error => {
  if (error.code !== 'ENOENT') throw error
  return null
})
if (existing !== null) {
  if (existing.replaceAll('\r\n', '\n') !== serialized) throw new Error('保存済みの v1 と一致しません。変更は新版として記録してください。')
  console.log('保存済みの v1 と再集計の結果が一致しました。')
} else {
  const temporary = output + '.' + randomUUID() + '.tmp'
  try {
    await writeFile(temporary, serialized, { flag: 'wx' })
    await copyFile(temporary, output, constants.COPYFILE_EXCL)
  } finally {
    await unlink(temporary).catch(error => { if (error.code !== 'ENOENT') throw error })
  }
  console.log(`${version}・${aggregationVersion}・出現 ${population.spawnCount.toLocaleString('ja-JP')} 回の集計を保存しました。`)
}
