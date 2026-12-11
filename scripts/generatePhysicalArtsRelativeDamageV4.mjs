import { randomUUID } from 'node:crypto'
import { constants } from 'node:fs'
import { copyFile, readFile, unlink, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadSkillRecords } from '../src/lib/arknightsData.ts'
import { getOrderedDamageThreeAttributeEntries } from '../src/lib/damageCalculatorThreeAttributeComparison.ts'
import { buildEnemySpawnPopulation } from '../src/lib/damageThreeEnemySpawnAdvantage.ts'
import { getEnemySpawnSkillDataHash } from '../src/lib/damageThreeEnemySpawnInputs.ts'
import { evaluateSkillRankStageSample } from '../src/lib/damageThreeSkillRankStatistics.ts'
import { createEnemyAggregationClient, getEnemyMainStoryScope } from '../src/lib/enemyAggregationData.ts'
import { LOCAL_GAME_DATA_RUNTIME_FILES } from '../src/lib/localGameDataContract.ts'
import { RELATIVE_DAMAGE_OUTPUT_KINDS, summarizeRelativeDamageMargins } from '../src/lib/physicalArtsRelativeDamageMargin.ts'
import { createSkillJsonSelectionKey } from '../src/lib/skillJsonAnalysis.ts'
import { getEnemySpawnCalculationHash } from './lib/enemySpawnCalculationHash.mjs'
import { readActiveLocalDataSnapshot } from './refreshLocalGameData.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const previousArchive = 'src/data/physicalArtsRelativeDamageV3.json'
const output = resolve(root, 'src/data/physicalArtsRelativeDamageV4.json')
const core = 'src/lib/physicalArtsRelativeDamageMargin.ts'
const hashCalculation = () => getEnemySpawnCalculationHash(root, undefined, [
  core, 'src/lib/arknightsData.ts', 'scripts/generatePhysicalArtsRelativeDamageV4.mjs', previousArchive,
])
const calculationSha256 = hashCalculation()
const outputKinds = ['ALL', ...RELATIVE_DAMAGE_OUTPUT_KINDS]

const [sourceCheckout = root, ...extra] = process.argv.slice(2)
if (extra.length) throw new Error('Usage: node scripts/generatePhysicalArtsRelativeDamageV4.mjs [ゲームデータの作業フォルダ]')
const previous = JSON.parse(await readFile(resolve(root, previousArchive), 'utf8'))
const reference = JSON.parse(await readFile(resolve(root, 'src/data/damageThreeEnemySpawnDefault.json'), 'utf8'))
const previousCalculation = getEnemySpawnCalculationHash(root, undefined, [
  core, 'src/lib/arknightsData.ts', 'scripts/generatePhysicalArtsRelativeDamageV3.mjs', 'src/data/physicalArtsRelativeDamageV2.json',
])
const { scope, comparisonPolicy, unit, aggregationVersion, aggregationPayloadSha256, gameDataRevision, skillDataSha256, spawnCount } = previous
if (previousCalculation !== previous.calculationSha256 || [
  'aggregationVersion', 'aggregationPayloadSha256', 'gameDataRevision', 'skillDataSha256',
].some(key => reference[key] !== previous[key])) {
  throw new Error('v3 の計算コードや既存の得票集計の元データが保存時と一致しません。')
}

const game = await readActiveLocalDataSnapshot(resolve(sourceCheckout))
if (game?.revision !== gameDataRevision || !game.files.includes(LOCAL_GAME_DATA_RUNTIME_FILES.character)) {
  throw new Error(`日本版 ${gameDataRevision} の確認済みローカルデータを持つ作業フォルダを指定してください。`)
}
const skills = await loadSkillRecords({
  readTable: async key => JSON.parse(await readFile(resolve(game.directory, LOCAL_GAME_DATA_RUNTIME_FILES[key]), 'utf8')),
})
if (await getEnemySpawnSkillDataHash(skills) !== skillDataSha256) {
  throw new Error('スキルデータが v3 と一致しません。')
}

const client = createEnemyAggregationClient({
  fetch: async path => new Response(await readFile(resolve(root, 'public', path.slice(1)))),
})
const index = await client.loadIndex()
const enemyVersion = index.versions.find(entry => entry.id === aggregationVersion)
if (enemyVersion?.payloadSha256 !== aggregationPayloadSha256) {
  throw new Error(`敵集計版 ${aggregationVersion} のデータが v3 と一致しません。`)
}
const mainStory = getEnemyMainStoryScope(await client.loadVersion(enemyVersion))
if (!mainStory.spawnCountsAvailable) throw new Error('メインストーリーの出現回数がありません。')
const population = buildEnemySpawnPopulation(mainStory.rows, mainStory.counts)
if (population.spawnCount !== spawnCount) throw new Error('出現回数が v3 と一致しません。')

const stagesBySkill = new Map()
for (const entry of getOrderedDamageThreeAttributeEntries(skills)) {
  const stage = evaluateSkillRankStageSample(entry, population.pairs, comparisonPolicy)
  if (!stage) continue
  const key = createSkillJsonSelectionKey(stage.skill)
  const stages = stagesBySkill.get(key) ?? []
  stages.push({ kind: entry.kind, stage })
  stagesBySkill.set(key, stages)
}

const voteValues = result => [result.physical.votes, result.arts.votes, result.ties, result.totalVotes]
const matchTotals = (actual, expected) => actual.length === expected.length
  && actual.every((value, index) => Math.abs(value - expected[index]) <= 1e-7)
const referenceBySkill = new Map(reference.statistics.operatorVotes.flatMap(operator => operator.skills.map(skill => [skill.key, skill])))
const skillsByOperator = Object.create(null)
let skillCount = 0
for (const [key, entries] of stagesBySkill) {
  const results = {}
  for (const kind of outputKinds) {
    const stages = entries.filter(entry => kind === 'ALL' || entry.kind === kind).map(entry => entry.stage)
    if (!stages.length) continue
    const result = summarizeRelativeDamageMargins(population.pairs, stages)
    if (result.totalVotes) results[kind] = { ...result, bins: result.bins.map(bin => bin.votes) }
  }
  if (!results.ALL) continue

  const { operatorId, operatorName, skillName: name, skillIndex: index } = entries[0].stage.skill
  const existing = referenceBySkill.get(key)
  const votes = existing?.votes
  if (!votes || existing.skillName !== name || existing.skillIndex !== index || results.ALL.skillCount !== 1
    || !matchTotals(voteValues(results.ALL), [votes.physicalWins, votes.artsWins, votes.ties, votes.count])) {
    throw new Error(`${operatorName} S${index} ${name} の全出力型が既存の得票集計と一致しません。`)
  }
  const operatorSkills = skillsByOperator[operatorId] ??= []
  operatorSkills.push({ key, name, index, results })
  skillCount++
}
if (skillCount !== referenceBySkill.size || Object.keys(skillsByOperator).length !== previous.operators.length) {
  throw new Error('集計したスキル数またはオペレーター数が保存済みの集計と一致しません。')
}

function additiveValues(result, bins) {
  return [...voteValues(result), result.skillCount, result.stageCount, ...bins]
}
for (const operator of previous.operators) {
  const operatorSkills = skillsByOperator[operator.operatorId]
  if (!operatorSkills) throw new Error(`${operator.operatorName} のスキルが保存済みの集計にありません。`)
  for (const kind of outputKinds) {
    const saved = operator.results[kind]
    const results = operatorSkills.map(skill => skill.results[kind]).filter(Boolean)
    if (!saved && !results.length) continue
    const expected = saved ? additiveValues(saved, saved.bins.map(bin => bin.votes)) : []
    const totals = expected.map(() => 0)
    for (const result of results) {
      additiveValues(result, result.bins).forEach((value, index) => { totals[index] += value })
    }
    if (!saved || !matchTotals(totals, expected)) {
      throw new Error(`${operator.operatorName} の ${kind} の集計の合計が v3 と一致しません。`)
    }
  }
}

const snapshot = {
  version: 'v4',
  summary: '選択したオペレーターのスキル1つを対象にした、出力型別の相対ダメージ差を追加した。',
  scope, comparisonPolicy, unit, aggregationVersion, aggregationPayloadSha256, gameDataRevision, skillDataSha256,
  calculationSha256, spawnCount, skillsByOperator,
}
if (hashCalculation() !== calculationSha256) throw new Error('計算コードか v3 が変更されました。再実行してください。')
const serialized = JSON.stringify(snapshot, null, 2) + '\n'
const saved = await readFile(output, 'utf8').catch(error => {
  if (error.code !== 'ENOENT') throw error
  return null
})
if (saved !== null) {
  if (saved.replaceAll('\r\n', '\n') !== serialized) throw new Error('保存済みの v4 と一致しません。変更は新版として記録してください。')
  console.log('保存済みの v4 と再集計の結果が一致しました。')
} else {
  const temporary = output + '.' + randomUUID() + '.tmp'
  try {
    await writeFile(temporary, serialized, { flag: 'wx' })
    await copyFile(temporary, output, constants.COPYFILE_EXCL)
  } finally {
    await unlink(temporary).catch(error => { if (error.code !== 'ENOENT') throw error })
  }
  console.log(`${skillCount}スキルの集計を v4 に保存しました。`)
}
