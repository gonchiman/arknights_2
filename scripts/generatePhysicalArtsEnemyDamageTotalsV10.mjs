import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadSkillRecords } from '../src/lib/arknightsData.ts'
import { getDamageThreeAttributeEntries, getPhysicalArtsStageEntries } from '../src/lib/damageCalculatorThreeAttributeComparison.ts'
import { evaluateDamageThreePairedAttacks } from '../src/lib/damageCalculatorThreeAttributeTables.ts'
import { buildEnemySpawnPopulation } from '../src/lib/damageThreeEnemySpawnAdvantage.ts'
import { getEnemySpawnSkillDataHash } from '../src/lib/damageThreeEnemySpawnInputs.ts'
import { evaluateDamageThreeSkillRankRow } from '../src/lib/damageThreeSkillRankMatrix.ts'
import { createEnemyAggregationClient, getEnemyMainStoryScope } from '../src/lib/enemyAggregationData.ts'
import { LOCAL_GAME_DATA_RUNTIME_FILES } from '../src/lib/localGameDataContract.ts'
import { summarizeEnemyDamageTotals } from '../src/lib/physicalArtsEnemyDamageTotals.ts'
import { currentDefinition } from './archiveSkillStageDefinitions.mjs'
import { getEnemySpawnCalculationHash } from './lib/enemySpawnCalculationHash.mjs'
import { compareDefinitions, definitionDirectory, readDefinition, verifyDefinition } from './lib/skillStageArchive.mjs'
import { readActiveLocalDataSnapshot } from './refreshLocalGameData.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const [checkout = root, ...extra] = process.argv.slice(2)
assert.equal(extra.length, 0, 'Usage: node scripts/generatePhysicalArtsEnemyDamageTotalsV10.mjs [ゲームデータの作業フォルダ]')
const source = 'src/data/physicalArtsEnemyDamageTotalsV9.json'
const sourceArchiveGitBlob = 'e0e35b8aa43a38168488ed38a83d3d1d84b18b8e'
const output = resolve(root, 'src/data/physicalArtsEnemyDamageTotalsV10.json')
const calculationHash = () => getEnemySpawnCalculationHash(root, undefined, [
  'src/lib/arknightsData.ts', 'src/lib/physicalArtsEnemyDamage.ts', 'src/lib/physicalArtsEnemyDamageTotals.ts',
  'src/lib/physicalArtsEnemyDamageOperatorSummary.ts', 'scripts/generatePhysicalArtsEnemyDamageTotalsV10.mjs', source,
])
const calculationSha256 = calculationHash()
const directory = definitionDirectory(root)
const before = readDefinition(directory, 'v5')
const after = readDefinition(directory, 'v6')
const { conditions, changed, added, removed } = compareDefinitions(before, after)
assert.equal(after.previousVersion, before.version)
const originalKey = 'char_4202_haruka:skchr_haruka_2:9:measured'
assert.deepEqual([conditions, changed, removed.map(row => row.key), added.length], [null, [], [originalKey], 4])
assert.ok(added.every(row => row.comparable && row.stageGroupKey === originalKey))
const healingField = row => row.fields.find(field => field.key === 'guard.harukaActualHealing')
assert.equal(healingField(removed[0]).value, 100)

assert.equal(execFileSync('git', ['hash-object', source], { cwd: root, encoding: 'utf8' }).trim(), sourceArchiveGitBlob)
const client = createEnemyAggregationClient({
  fetch: async path => new Response(await readFile(resolve(root, 'public', path.slice(1)))),
})
const [raw, game, index] = await Promise.all([
  readFile(resolve(root, source), 'utf8'), readActiveLocalDataSnapshot(resolve(checkout)), client.loadIndex(),
])
const archive = JSON.parse(raw)
assert.equal(archive.version, 'v9')
assert.equal(archive.stageDefinitionVersion, before.version)
assert.equal(archive.stageDefinitionSha256, before.definitionSha256)
assert.equal(archive.gameDataRevision, after.gameDataRevision)
assert.equal(archive.skillDataSha256, after.skillDataSha256)
assert.equal(archive.comparisonPolicy, after.conditions.comparisonPolicy)
assert.equal(game?.revision, after.gameDataRevision, '段階定義v6と同じ日本版ゲームデータを指定してください。')
const version = index.versions.find(entry => entry.id === archive.aggregationVersion)
assert.equal(version?.payloadSha256, archive.aggregationPayloadSha256)
const [skills, payload] = await Promise.all([
  loadSkillRecords({
    readTable: async key => JSON.parse(await readFile(resolve(game.directory, LOCAL_GAME_DATA_RUNTIME_FILES[key]), 'utf8')),
  }),
  client.loadVersion(version),
])
assert.equal(await getEnemySpawnSkillDataHash(skills), archive.skillDataSha256)
const definition = verifyDefinition(after, currentDefinition(skills))
const scope = getEnemyMainStoryScope(payload)
const population = buildEnemySpawnPopulation(scope.rows, scope.counts)
assert.equal(population.spawnCount, archive.spawnCount)
assert.equal(population.missingSpawnCount, archive.missingSpawnCount)

assert.equal(population.pairs.length, 136)

// Replay the previous 100 HP and each new amount through DC3's manual input.
const affected = skills.filter(skill => skill.skillId === removed[0].skillId)
const native = getDamageThreeAttributeEntries(affected).find(entry => entry.key === originalKey)
assert.ok(native)
function replayHealing(amount) {
  const { cells, errors } = evaluateDamageThreePairedAttacks({
    entry: native, enemyCount: 1, overrides: { 'guard.harukaActualHealing': amount }, excludeAttributeEffects: true,
  }, population.pairs)
  assert.deepEqual(errors, [])
  return cells
}

const skill = archive.operators.find(op => op.operatorId === removed[0].operatorId)
  .skills.find(row => row.index === removed[0].skillIndex)
assert.deepEqual(skill.stages.map(stage => stage.key), [originalKey])
const [{ physical, arts, votes }] = skill.stages
assert.deepEqual(summarizeEnemyDamageTotals(population.pairs, replayHealing(100)), { physical, arts, votes })

// Preserve the display order of the live definitions, not the sorted archive keys.
const variants = getPhysicalArtsStageEntries(affected).filter(entry => entry.stageGroupKey === originalKey)
assert.equal(variants.length, added.length)
skill.stages = variants.map(entry => {
  const { key, kind, stageGroupKey } = entry
  const row = added.find(item => item.key === key)
  assert.ok(row && row.kind === kind, key)
  const healing = healingField(row)
  assert.ok(healing.locked && healing.value > 0, key)
  const result = evaluateDamageThreeSkillRankRow(entry, population.pairs, 'virtual', archive.comparisonPolicy)
  assert.deepEqual(result.errors, [], key)
  assert.deepEqual(result.cells, replayHealing(healing.value), key)
  const totals = summarizeEnemyDamageTotals(population.pairs, result.cells)
  assert.equal(totals?.votes.count, population.spawnCount, key)
  return { key, kind, stageGroupKey, label: row.label, unitLabel: '治療1回分のダメージ',
    isExpectedValue: result.isExpectedValue, ...totals }
})
const keys = archive.operators.flatMap(op => op.skills.flatMap(skill => skill.stages.map(stage => stage.key)))
assert.deepEqual(keys.sort(), after.rows.filter(row => row.comparable).map(row => row.key).sort())
const result = {
  ...archive, version: 'v10', previousVersion: archive.version, sourceArchiveGitBlob,
  summary: 'ハルカS2を初回と2回目以降の通常治療・シャボン玉の4条件に分け、各条件に1/4ずつ配分した。',
  ...definition, calculationSha256, stageCount: keys.length,
}
assert.equal(calculationHash(), calculationSha256, '集計中に計算コードか参照データが変更されました。')
try {
  await writeFile(output, JSON.stringify(result, null, 2) + '\n', { flag: 'wx' })
  console.log('合計ダメージv10を保存しました。', after.counts)
} catch (error) {
  if (error.code !== 'EEXIST') throw error
  assert.deepEqual(JSON.parse(await readFile(output, 'utf8')), result, '保存済みの合計ダメージv10と一致しません。')
  console.log('合計ダメージv10と一致しました。')
}
