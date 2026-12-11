import { randomUUID } from 'node:crypto'
import { constants } from 'node:fs'
import { copyFile, readFile, unlink, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadOperatorAndSkillRecords } from '../src/lib/arknightsData.ts'
import { getOrderedDamageThreeAttributeEntries } from '../src/lib/damageCalculatorThreeAttributeComparison.ts'
import { buildEnemySpawnPopulation } from '../src/lib/damageThreeEnemySpawnAdvantage.ts'
import { getEnemySpawnSkillDataHash } from '../src/lib/damageThreeEnemySpawnInputs.ts'
import { evaluateSkillRankStageSample } from '../src/lib/damageThreeSkillRankStatistics.ts'
import { createEnemyAggregationClient, getEnemyMainStoryScope } from '../src/lib/enemyAggregationData.ts'
import { LOCAL_GAME_DATA_RUNTIME_FILES } from '../src/lib/localGameDataContract.ts'
import { RELATIVE_DAMAGE_OUTPUT_KINDS, summarizeRelativeDamageMargins } from '../src/lib/physicalArtsRelativeDamageMargin.ts'
import { getEnemySpawnCalculationHash } from './lib/enemySpawnCalculationHash.mjs'
import { readActiveLocalDataSnapshot } from './refreshLocalGameData.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const previousArchive = 'src/data/physicalArtsRelativeDamageV2.json'
const output = resolve(root, 'src/data/physicalArtsRelativeDamageV3.json')
const core = 'src/lib/physicalArtsRelativeDamageMargin.ts'
const hashCalculation = () => getEnemySpawnCalculationHash(root, undefined, [
  core, 'src/lib/arknightsData.ts', 'scripts/generatePhysicalArtsRelativeDamageV3.mjs', previousArchive,
])
const calculationSha256 = hashCalculation()
const outputKinds = ['ALL', ...RELATIVE_DAMAGE_OUTPUT_KINDS]

const [sourceCheckout = root, ...extra] = process.argv.slice(2)
if (extra.length) throw new Error('Usage: node scripts/generatePhysicalArtsRelativeDamageV3.mjs [ゲームデータの作業フォルダ]')
const previous = JSON.parse(await readFile(resolve(root, previousArchive), 'utf8'))
const reference = JSON.parse(await readFile(resolve(root, 'src/data/damageThreeEnemySpawnDefault.json'), 'utf8'))
const previousCalculation = getEnemySpawnCalculationHash(root, undefined, [
  core, 'scripts/generatePhysicalArtsRelativeDamageV2.mjs', 'src/data/physicalArtsRelativeDamageV1.json',
])
if (previousCalculation !== previous.calculationSha256 || [
  'aggregationVersion', 'aggregationPayloadSha256', 'gameDataRevision', 'skillDataSha256',
].some(key => reference[key] !== previous[key])) {
  throw new Error('v2 の計算コードや既存の得票集計の元データが保存時と一致しません。')
}

const game = await readActiveLocalDataSnapshot(resolve(sourceCheckout))
if (game?.revision !== previous.gameDataRevision || !game.files.includes(LOCAL_GAME_DATA_RUNTIME_FILES.character)) {
  throw new Error(`日本版 ${previous.gameDataRevision} の確認済みローカルデータを持つ作業フォルダを指定してください。`)
}
const { rows: skills, operatorAppellations } = await loadOperatorAndSkillRecords({
  readTable: async key => JSON.parse(await readFile(resolve(game.directory, LOCAL_GAME_DATA_RUNTIME_FILES[key]), 'utf8')),
})
if (await getEnemySpawnSkillDataHash(skills) !== previous.skillDataSha256) {
  throw new Error('スキルデータが v2 と一致しません。')
}

const client = createEnemyAggregationClient({
  fetch: async path => new Response(await readFile(resolve(root, 'public', path.slice(1)))),
})
const index = await client.loadIndex()
const enemyVersion = index.versions.find(entry => entry.id === previous.aggregationVersion)
if (enemyVersion?.payloadSha256 !== previous.aggregationPayloadSha256) {
  throw new Error(`敵集計版 ${previous.aggregationVersion} のデータが v2 と一致しません。`)
}
const scope = getEnemyMainStoryScope(await client.loadVersion(enemyVersion))
if (!scope.spawnCountsAvailable) throw new Error('メインストーリーの出現回数がありません。')
const population = buildEnemySpawnPopulation(scope.rows, scope.counts)
if (population.spawnCount !== previous.spawnCount) throw new Error('出現回数が v2 と一致しません。')

const stagesByOperator = new Map()
for (const entry of getOrderedDamageThreeAttributeEntries(skills)) {
  const stage = evaluateSkillRankStageSample(entry, population.pairs, previous.comparisonPolicy)
  if (!stage) continue
  const { operatorId } = stage.skill
  const stages = stagesByOperator.get(operatorId) ?? []
  stages.push({ kind: entry.kind, stage })
  stagesByOperator.set(operatorId, stages)
}

const voteValues = result => [result.physical.votes, result.arts.votes, result.ties, result.totalVotes]
const matchTotals = (actual, expected) => actual.length === expected.length
  && actual.every((value, index) => Math.abs(value - expected[index]) <= 1e-7)
const referenceByOperator = new Map(reference.statistics.operatorVotes.map(operator => [operator.operatorId, operator]))
const operators = []
for (const [operatorId, entries] of stagesByOperator) {
  const results = {}
  for (const kind of outputKinds) {
    const stages = entries.filter(entry => kind === 'ALL' || entry.kind === kind).map(entry => entry.stage)
    if (!stages.length) continue
    const result = summarizeRelativeDamageMargins(population.pairs, stages)
    if (result.totalVotes) results[kind] = result
  }
  if (!results.ALL) continue

  const existing = referenceByOperator.get(operatorId)
  const { operatorName, profession, professionLabel, rarity, nameInitial, subProfessionId, subProfessionName } = entries[0].stage.skill
  const votes = existing?.votes
  if (!votes || existing.operatorName !== operatorName || existing.skills.length !== results.ALL.skillCount
    || !matchTotals(voteValues(results.ALL), [votes.physicalWins, votes.artsWins, votes.ties, votes.count])) {
    throw new Error(`${operatorName} の全出力型が既存の得票集計と一致しません。`)
  }
  operators.push({
    operatorId, operatorName, profession, professionLabel, rarity, nameInitial, subProfessionId, subProfessionName,
    appellation: operatorAppellations.get(operatorId), results,
  })
}
if (operators.length !== referenceByOperator.size) {
  throw new Error('オペレーター数が既存の得票集計と一致しません。')
}

function additiveValues(result) {
  return [...voteValues(result), result.skillCount, result.stageCount, ...result.bins.map(bin => bin.votes)]
}
for (const kind of outputKinds) {
  const expected = additiveValues(previous.results[kind])
  const totals = expected.map(() => 0)
  for (const { results } of operators) {
    if (results[kind]) additiveValues(results[kind]).forEach((value, index) => { totals[index] += value })
  }
  if (!matchTotals(totals, expected)) throw new Error(`${kind} の集計の合計が v2 と一致しません。`)
}

const snapshot = {
  ...previous,
  version: 'v3',
  summary: '選択したオペレーター1人のスキルを対象にした、出力型別の相対ダメージ差を追加した。',
  calculationSha256,
  operators,
}
if (hashCalculation() !== calculationSha256) throw new Error('計算コードか v2 が変更されました。再実行してください。')
const serialized = JSON.stringify(snapshot, null, 2) + '\n'
const saved = await readFile(output, 'utf8').catch(error => {
  if (error.code !== 'ENOENT') throw error
  return null
})
if (saved !== null) {
  if (saved.replaceAll('\r\n', '\n') !== serialized) throw new Error('保存済みの v3 と一致しません。変更は新版として記録してください。')
  console.log('保存済みの v3 と再集計の結果が一致しました。')
} else {
  const temporary = output + '.' + randomUUID() + '.tmp'
  try {
    await writeFile(temporary, serialized, { flag: 'wx' })
    await copyFile(temporary, output, constants.COPYFILE_EXCL)
  } finally {
    await unlink(temporary).catch(error => { if (error.code !== 'ENOENT') throw error })
  }
  console.log(`オペレーター ${operators.length}人の集計を v3 に保存しました。`)
}
