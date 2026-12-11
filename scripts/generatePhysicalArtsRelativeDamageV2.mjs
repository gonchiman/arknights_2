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
import { summarizeRelativeDamageMargins } from '../src/lib/physicalArtsRelativeDamageMargin.ts'
import { getEnemySpawnCalculationHash } from './lib/enemySpawnCalculationHash.mjs'
import { readActiveLocalDataSnapshot } from './refreshLocalGameData.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const previousArchive = 'src/data/physicalArtsRelativeDamageV1.json'
const output = resolve(root, 'src/data/physicalArtsRelativeDamageV2.json')
const core = 'src/lib/physicalArtsRelativeDamageMargin.ts'
const hashCalculation = () => getEnemySpawnCalculationHash(root, undefined, [
  core, 'scripts/generatePhysicalArtsRelativeDamageV2.mjs', previousArchive,
])
const calculationSha256 = hashCalculation()

const [sourceCheckout = root, ...extra] = process.argv.slice(2)
if (extra.length) throw new Error('Usage: node scripts/generatePhysicalArtsRelativeDamageV2.mjs [ゲームデータの作業フォルダ]')
const previous = JSON.parse(await readFile(resolve(root, previousArchive), 'utf8'))
const reference = JSON.parse(await readFile(resolve(root, 'src/data/damageThreeEnemySpawnDefault.json'), 'utf8'))
const previousCalculation = getEnemySpawnCalculationHash(root, undefined, [
  core, 'scripts/generatePhysicalArtsRelativeDamageV1.mjs',
])
if (previousCalculation !== previous.calculationSha256 || [
  'aggregationVersion', 'aggregationPayloadSha256', 'gameDataRevision', 'skillDataSha256',
].some(key => reference[key] !== previous[key])) {
  throw new Error('v1 の計算コードや既存の得票集計の元データが保存時と一致しません。')
}

const game = await readActiveLocalDataSnapshot(resolve(sourceCheckout))
if (game?.revision !== previous.gameDataRevision || !game.files.includes(LOCAL_GAME_DATA_RUNTIME_FILES.character)) {
  throw new Error(`日本版 ${previous.gameDataRevision} の確認済みローカルデータを持つ作業フォルダを指定してください。`)
}
const skills = await loadSkillRecords({
  readTable: async key => JSON.parse(await readFile(resolve(game.directory, LOCAL_GAME_DATA_RUNTIME_FILES[key]), 'utf8')),
})
if (await getEnemySpawnSkillDataHash(skills) !== previous.skillDataSha256) {
  throw new Error('スキルデータが v1 と一致しません。')
}

const client = createEnemyAggregationClient({
  fetch: async path => new Response(await readFile(resolve(root, 'public', path.slice(1)))),
})
const index = await client.loadIndex()
const enemyVersion = index.versions.find(entry => entry.id === previous.aggregationVersion)
if (enemyVersion?.payloadSha256 !== previous.aggregationPayloadSha256) {
  throw new Error(`敵集計版 ${previous.aggregationVersion} のデータが v1 と一致しません。`)
}
const scope = getEnemyMainStoryScope(await client.loadVersion(enemyVersion))
if (!scope.spawnCountsAvailable) throw new Error('メインストーリーの出現回数がありません。')
const population = buildEnemySpawnPopulation(scope.rows, scope.counts)
if (population.spawnCount !== previous.spawnCount) throw new Error('出現回数が v1 と一致しません。')

const stages = getOrderedDamageThreeAttributeEntries(skills).flatMap(entry => {
  const stage = evaluateSkillRankStageSample(entry, population.pairs, previous.comparisonPolicy)
  return stage ? [stage] : []
})
const result = summarizeRelativeDamageMargins(population.pairs, stages)
const existing = summarizeEnemySpawnAdvantage(population.pairs, stages)
for (const { rows, skillCount, stageCount } of [existing, reference.statistics]) {
  const { physicalWins, artsWins, ties, count } = rows[0].skill
  const differences = [result.physical.votes - physicalWins, result.arts.votes - artsWins, result.ties - ties, result.totalVotes - count]
  if (!result.totalVotes || skillCount !== result.skillCount || stageCount !== result.stageCount
    || differences.some(difference => Math.abs(difference) > 1e-7)) {
    throw new Error('全出力型の票数か集計対象数が既存の得票集計と一致しません。')
  }
}

const snapshot = {
  ...previous,
  version: 'v2',
  summary: '複数の出力型にまたがる段階をスキルごとにまとめた「全出力型」の集計を追加した。',
  calculationSha256,
  results: { ALL: result, ...previous.results },
}
if (hashCalculation() !== calculationSha256) throw new Error('計算コードか v1 が変更されました。再実行してください。')
const serialized = JSON.stringify(snapshot, null, 2) + '\n'
const saved = await readFile(output, 'utf8').catch(error => {
  if (error.code !== 'ENOENT') throw error
  return null
})
if (saved !== null) {
  if (saved.replaceAll('\r\n', '\n') !== serialized) throw new Error('保存済みの v2 と一致しません。変更は新版として記録してください。')
  console.log('保存済みの v2 と再集計の結果が一致しました。')
} else {
  const temporary = output + '.' + randomUUID() + '.tmp'
  try {
    await writeFile(temporary, serialized, { flag: 'wx' })
    await copyFile(temporary, output, constants.COPYFILE_EXCL)
  } finally {
    await unlink(temporary).catch(error => { if (error.code !== 'ENOENT') throw error })
  }
  console.log(`全出力型 · ${result.skillCount}スキル · ${result.stageCount}段階 · ${result.totalVotes}票を保存しました。`)
}
