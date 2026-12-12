import { randomUUID } from 'node:crypto'
import { constants } from 'node:fs'
import { copyFile, readFile, unlink, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadOperatorAndSkillRecords } from '../src/lib/arknightsData.ts'
import { getOrderedDamageThreeAttributeEntries } from '../src/lib/damageCalculatorThreeAttributeComparison.ts'
import { buildEnemySpawnPopulation } from '../src/lib/damageThreeEnemySpawnAdvantage.ts'
import { getEnemySpawnSkillDataHash } from '../src/lib/damageThreeEnemySpawnInputs.ts'
import { evaluateDamageThreeSkillRankRow } from '../src/lib/damageThreeSkillRankMatrix.ts'
import { createEnemyAggregationClient, getEnemyMainStoryScope } from '../src/lib/enemyAggregationData.ts'
import { LOCAL_GAME_DATA_RUNTIME_FILES } from '../src/lib/localGameDataContract.ts'
import { getPhysicalArtsEnemyDamageStageLabel, getPhysicalArtsEnemyDamageUnitLabel } from '../src/lib/physicalArtsEnemyDamage.ts'
import { groupEnemyDamageOperators } from '../src/lib/physicalArtsEnemyDamageSelection.ts'
import { summarizeEnemyDamageTotals } from '../src/lib/physicalArtsEnemyDamageTotals.ts'
import { getEnemySpawnCalculationHash } from './lib/enemySpawnCalculationHash.mjs'
import { readActiveLocalDataSnapshot } from './refreshLocalGameData.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const output = resolve(root, 'src/data/physicalArtsEnemyDamageTotalsV1.json')
const referencePath = 'src/data/physicalArtsRelativeDamageV4.json'
const calculationHash = () => getEnemySpawnCalculationHash(root, undefined, [
  'src/lib/arknightsData.ts', 'src/lib/physicalArtsEnemyDamage.ts', 'src/lib/physicalArtsEnemyDamageSelection.ts',
  'src/lib/physicalArtsEnemyDamageTotals.ts', 'scripts/generatePhysicalArtsEnemyDamageTotalsV1.mjs', referencePath,
])
const calculationSha256 = calculationHash()
const [sourceCheckout = root, ...extra] = process.argv.slice(2)
if (extra.length) throw new Error('Usage: node scripts/generatePhysicalArtsEnemyDamageTotalsV1.mjs [ゲームデータの作業フォルダ]')

const reference = JSON.parse(await readFile(resolve(root, referencePath), 'utf8'))
const { scope, comparisonPolicy, aggregationVersion, aggregationPayloadSha256, gameDataRevision, skillDataSha256, spawnCount } = reference
if (reference.version !== 'v4' || scope !== 'main' || comparisonPolicy !== 'excludeAttributeEffects' || aggregationVersion !== 'v12') {
  throw new Error('参照する相対ダメージ差 v4 の集計条件が一致しません。')
}
const game = await readActiveLocalDataSnapshot(resolve(sourceCheckout))
if (game?.revision !== gameDataRevision || !game.files.includes(LOCAL_GAME_DATA_RUNTIME_FILES.character)) {
  throw new Error(`日本版 ${gameDataRevision} の確認済みローカルデータを持つ作業フォルダを指定してください。`)
}
const { rows, operatorAppellations } = await loadOperatorAndSkillRecords({
  readTable: async key => JSON.parse(await readFile(resolve(game.directory, LOCAL_GAME_DATA_RUNTIME_FILES[key]), 'utf8')),
})
if (await getEnemySpawnSkillDataHash(rows) !== skillDataSha256) {
  throw new Error('スキルデータが相対ダメージ差 v4 と一致しません。')
}

const client = createEnemyAggregationClient({
  fetch: async path => new Response(await readFile(resolve(root, 'public', path.slice(1)))),
})
const index = await client.loadIndex()
const enemyVersion = index.versions.find(entry => entry.id === aggregationVersion)
if (enemyVersion?.payloadSha256 !== aggregationPayloadSha256) {
  throw new Error(`敵集計版 ${aggregationVersion} のデータが相対ダメージ差 v4 と一致しません。`)
}
const mainStory = getEnemyMainStoryScope(await client.loadVersion(enemyVersion))
if (!mainStory.spawnCountsAvailable) throw new Error('メインストーリーの出現回数がありません。')
const population = buildEnemySpawnPopulation(mainStory.rows, mainStory.counts)
if (population.spawnCount !== spawnCount) throw new Error('出現回数が相対ダメージ差 v4 と一致しません。')

const referenceSkills = Object.values(reference.skillsByOperator).flat()
const referenceByKey = new Map(referenceSkills.map(skill => [skill.key, skill]))
const stageKeys = new Set()
const operators = []
let skillCount = 0
for (const { operator, skills } of groupEnemyDamageOperators(getOrderedDamageThreeAttributeEntries(rows))) {
  const selectedSkills = []
  for (const { key, index, name, stages } of skills) {
    const selectedStages = []
    for (const entry of stages) {
      if (!entry.capability.supported) continue
      const { cells, isExpectedValue } = evaluateDamageThreeSkillRankRow(entry, population.pairs, 'virtual', comparisonPolicy)
      const totals = summarizeEnemyDamageTotals(population.pairs, cells)
      if (!totals) continue
      if (stageKeys.has(entry.key)) throw new Error(`段階キーが重複しています。 ${entry.key}`)
      stageKeys.add(entry.key)
      selectedStages.push({
        stageId: entry.stageId, key: entry.key, label: getPhysicalArtsEnemyDamageStageLabel(entry), kind: entry.kind,
        unitLabel: getPhysicalArtsEnemyDamageUnitLabel(entry.kind), isExpectedValue, ...totals,
      })
    }
    if (!selectedStages.length) continue
    const saved = referenceByKey.get(key)
    if (!saved || saved.index !== index || saved.name !== name || saved.results.ALL.stageCount !== selectedStages.length) {
      throw new Error(`${operator.operatorName} S${index} ${name} の比較対象が相対ダメージ差 v4 と一致しません。`)
    }
    if (selectedStages.length === 1) {
      const actual = selectedStages[0].votes
      const expected = saved.results.ALL
      if (actual.count !== expected.totalVotes || actual.physicalWins !== expected.physical.votes
        || actual.artsWins !== expected.arts.votes || actual.ties !== expected.ties) {
        throw new Error(`${operator.operatorName} S${index} ${name} の票数が相対ダメージ差 v4 と一致しません。`)
      }
    }
    const distinctStages = selectedStages.map(({ stageId, label, ...stage }, stageIndex) => {
      if (selectedStages.filter(candidate => candidate.label === label).length > 1) {
        if (stageId === 'main') label = '主対象'
        else if (stageId === 'splash') label = '周囲'
        else label = `${label}（${stageIndex + 1}）`
      }
      return { ...stage, label }
    })
    selectedSkills.push({ key, index, name, stages: distinctStages })
    skillCount++
  }
  if (!selectedSkills.length) continue
  const { operatorId, operatorName, profession, professionLabel, rarity, nameInitial, subProfessionId, subProfessionName } = operator
  operators.push({
    operatorId, operatorName, profession, professionLabel, rarity, nameInitial, subProfessionId, subProfessionName,
    appellation: operatorAppellations.get(operatorId), skills: selectedSkills,
  })
}
if (operators.length !== Object.keys(reference.skillsByOperator).length || skillCount !== referenceSkills.length
  || stageKeys.size !== referenceSkills.reduce((sum, skill) => sum + skill.results.ALL.stageCount, 0)) {
  throw new Error('オペレーター数、スキル数、段階数が相対ダメージ差 v4 と一致しません。')
}

const snapshot = {
  version: 'v1',
  summary: 'メインストーリーの出現敵に対し、選択したスキル段階の物理・術の合計ダメージと優勢率を集計した。',
  scope, comparisonPolicy, aggregationVersion, aggregationPayloadSha256, gameDataRevision, skillDataSha256, calculationSha256,
  spawnCount, missingSpawnCount: population.missingSpawnCount,
  operatorCount: operators.length, skillCount, stageCount: stageKeys.size, operators,
}
if (calculationHash() !== calculationSha256) throw new Error('集計中に計算コードか参照データが変更されました。')
const serialized = JSON.stringify(snapshot, null, 2) + '\n'
const saved = await readFile(output, 'utf8').catch(error => {
  if (error.code !== 'ENOENT') throw error
  return null
})
if (saved !== null) {
  if (saved.replaceAll('\r\n', '\n') !== serialized) throw new Error('保存済みの v1 と一致しません。変更は新版として記録してください。')
  console.log('保存済みの v1 と再集計の結果が一致しました。')
} else {
  const temporary = output + '.' + randomUUID() + '.tmp'
  try {
    await writeFile(temporary, serialized, { flag: 'wx' })
    await copyFile(temporary, output, constants.COPYFILE_EXCL)
  } finally {
    await unlink(temporary).catch(error => { if (error.code !== 'ENOENT') throw error })
  }
  console.log(`${operators.length}人、${skillCount}スキル、${stageKeys.size}段階の集計を v1 に保存しました。`)
}
