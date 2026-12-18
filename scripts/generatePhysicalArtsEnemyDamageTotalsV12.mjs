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
assert.equal(extra.length, 0, 'Usage: node scripts/generatePhysicalArtsEnemyDamageTotalsV12.mjs [ゲームデータの作業フォルダ]')
const source = 'src/data/physicalArtsEnemyDamageTotalsV11.json'
const sourceArchiveGitBlob = '91b0730eac8d8a93dea70f01ef31524db5b5de85'
const output = resolve(root, 'src/data/physicalArtsEnemyDamageTotalsV12.json')
const calculationHash = () => getEnemySpawnCalculationHash(root, undefined, [
  'src/lib/arknightsData.ts', 'src/lib/physicalArtsEnemyDamage.ts', 'src/lib/physicalArtsEnemyDamageTotals.ts',
  'src/lib/physicalArtsEnemyDamageOperatorSummary.ts', 'scripts/generatePhysicalArtsEnemyDamageTotalsV12.mjs', source,
])
const calculationSha256 = calculationHash()
const directory = definitionDirectory(root)
const before = readDefinition(directory, 'v7')
const after = readDefinition(directory, 'v8')
const { conditions, changed, added, removed } = compareDefinitions(before, after)
assert.equal(after.previousVersion, before.version)
const originalKey = 'char_017_huang:skchr_huang_3:9:normal'
const burstKey = 'char_017_huang:skchr_huang_3:9:end'
const hitKeys = Array.from({ length: 8 }, (_, index) => originalKey + ':hit-' + (index + 1))
assert.deepEqual([conditions, changed, removed.map(row => row.key)], [null, [], [originalKey]])
assert.deepEqual(added.map(row => row.key).sort(), hitKeys)

assert.equal(execFileSync('git', ['hash-object', source], { cwd: root, encoding: 'utf8' }).trim(), sourceArchiveGitBlob)
const client = createEnemyAggregationClient({
  fetch: async path => new Response(await readFile(resolve(root, 'public', path.slice(1)))),
})
const [raw, game, index] = await Promise.all([
  readFile(resolve(root, source), 'utf8'), readActiveLocalDataSnapshot(resolve(checkout)), client.loadIndex(),
])
const archive = JSON.parse(raw)
assert.equal(archive.version, 'v11')
assert.equal(archive.stageDefinitionVersion, before.version)
assert.equal(archive.stageDefinitionSha256, before.definitionSha256)
assert.equal(archive.gameDataRevision, after.gameDataRevision)
assert.equal(archive.skillDataSha256, after.skillDataSha256)
assert.equal(archive.comparisonPolicy, after.conditions.comparisonPolicy)
assert.equal(game?.revision, after.gameDataRevision, '段階定義v8と同じ日本版ゲームデータを指定してください。')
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

// Replay the two original attacks and all eight estimates with ordinary DC3 inputs.
const affected = skills.filter(skill => skill.skillId === removed[0].skillId)
const native = getDamageThreeAttributeEntries(affected)
const cut = native.find(entry => entry.key === originalKey)
const burst = native.find(entry => entry.key === burstKey)
assert.ok(cut && burst)
function replay(entry, overrides = {}) {
  const { cells, errors } = evaluateDamageThreePairedAttacks({
    entry, enemyCount: 1, overrides, excludeAttributeEffects: true,
  }, population.pairs)
  assert.deepEqual(errors, [])
  return cells
}

const skill = archive.operators.find(op => op.operatorId === removed[0].operatorId)
  .skills.find(row => row.index === removed[0].skillIndex)
assert.deepEqual(skill.stages.map(stage => stage.key), [originalKey, burstKey])
const [oldCut, explosion] = skill.stages
for (const [entry, stage] of [[cut, oldCut], [burst, explosion]]) {
  assert.deepEqual(summarizeEnemyDamageTotals(population.pairs, replay(entry)),
    { physical: stage.physical, arts: stage.arts, votes: stage.votes })
}

const variants = getPhysicalArtsStageEntries(affected).filter(entry => entry.stageGroupKey === originalKey)
assert.deepEqual(variants.map(entry => entry.key), hitKeys)
const hits = variants.map((entry, index) => {
  const { key, kind, stageGroupKey } = entry
  const row = added.find(item => item.key === key)
  assert.ok(row?.comparable && row.kind === kind && kind === oldCut.kind && row.stageGroupKey === originalKey, key)
  const bonus = row.fields.find(field => field.key === 'guard.currentAtkBonus')
  const expected = 0.8 * (index + 1) / 9
  assert.ok(bonus.locked && bonus.value === expected, key)
  const result = evaluateDamageThreeSkillRankRow(entry, population.pairs, 'virtual', archive.comparisonPolicy)
  assert.deepEqual(result.errors, [], key)
  assert.deepEqual(result.cells, replay(cut, { 'guard.currentAtkBonus': expected }), key)
  const totals = summarizeEnemyDamageTotals(population.pairs, result.cells)
  assert.equal(totals?.votes.count, population.spawnCount, key)
  return { key, kind, unitLabel: oldCut.unitLabel, isExpectedValue: result.isExpectedValue,
    ...totals, label: row.label, stageGroupKey }
})
skill.stages = [...hits, explosion]
const keys = archive.operators.flatMap(op => op.skills.flatMap(skill => skill.stages.map(stage => stage.key)))
assert.deepEqual(keys.sort(), after.rows.filter(row => row.comparable).map(row => row.key).sort())
const result = {
  ...archive, version: 'v12', previousVersion: archive.version, sourceArchiveGitBlob,
  summary: 'ブレイズS3の打撃を攻撃力の推移に沿って8段階に分け、全出力型では打撃全体と終了時の爆発を各50%で集計した。',
  ...definition, calculationSha256, stageCount: keys.length,
}
assert.equal(calculationHash(), calculationSha256, '集計中に計算コードか参照データが変更されました。')
try {
  await writeFile(output, JSON.stringify(result, null, 2) + '\n', { flag: 'wx' })
  console.log('合計ダメージv12を保存しました。', after.counts)
} catch (error) {
  if (error.code !== 'EEXIST') throw error
  assert.deepEqual(JSON.parse(await readFile(output, 'utf8')), result, '保存済みの合計ダメージv12と一致しません。')
  console.log('合計ダメージv12と一致しました。')
}
