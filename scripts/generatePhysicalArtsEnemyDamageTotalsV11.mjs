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
assert.equal(extra.length, 0, 'Usage: node scripts/generatePhysicalArtsEnemyDamageTotalsV11.mjs [ゲームデータの作業フォルダ]')
const source = 'src/data/physicalArtsEnemyDamageTotalsV10.json'
const sourceArchiveGitBlob = '314466aea8e10382f94230027ab867d188478170'
const output = resolve(root, 'src/data/physicalArtsEnemyDamageTotalsV11.json')
const calculationHash = () => getEnemySpawnCalculationHash(root, undefined, [
  'src/lib/arknightsData.ts', 'src/lib/physicalArtsEnemyDamage.ts', 'src/lib/physicalArtsEnemyDamageTotals.ts',
  'src/lib/physicalArtsEnemyDamageOperatorSummary.ts', 'scripts/generatePhysicalArtsEnemyDamageTotalsV11.mjs', source,
])
const calculationSha256 = calculationHash()
const directory = definitionDirectory(root)
const before = readDefinition(directory, 'v6')
const after = readDefinition(directory, 'v7')
const { conditions, changed, added, removed } = compareDefinitions(before, after)
assert.equal(after.previousVersion, before.version)
const originalKey = 'char_250_phatom:skchr_phatom_2:9:active'
const stageKey = remaining => originalKey + ':remaining-' + remaining
assert.deepEqual([conditions, changed, removed.map(row => row.key)], [null, [], [stageKey(0)]])
assert.deepEqual(added.map(row => row.key).sort(), [2, 3, 4, 5, 6, 7, 8, 9].map(stageKey))

assert.equal(execFileSync('git', ['hash-object', source], { cwd: root, encoding: 'utf8' }).trim(), sourceArchiveGitBlob)
const client = createEnemyAggregationClient({
  fetch: async path => new Response(await readFile(resolve(root, 'public', path.slice(1)))),
})
const [raw, game, index] = await Promise.all([
  readFile(resolve(root, source), 'utf8'), readActiveLocalDataSnapshot(resolve(checkout)), client.loadIndex(),
])
const archive = JSON.parse(raw)
assert.equal(archive.version, 'v10')
assert.equal(archive.stageDefinitionVersion, before.version)
assert.equal(archive.stageDefinitionSha256, before.definitionSha256)
assert.equal(archive.gameDataRevision, after.gameDataRevision)
assert.equal(archive.skillDataSha256, after.skillDataSha256)
assert.equal(archive.comparisonPolicy, after.conditions.comparisonPolicy)
assert.equal(game?.revision, after.gameDataRevision, '段階定義v7と同じ日本版ゲームデータを指定してください。')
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

// Check every attack against DC3's original, editable remaining-stack input.
const affected = skills.filter(skill => skill.skillId === removed[0].skillId)
const native = getDamageThreeAttributeEntries(affected).find(entry => entry.key === originalKey)
assert.ok(native)
function replay(remaining) {
  const { cells, errors } = evaluateDamageThreePairedAttacks({
    entry: native, enemyCount: 1, overrides: { 'guard.remainingStacks': remaining }, excludeAttributeEffects: true,
  }, population.pairs)
  assert.deepEqual(errors, [])
  return cells
}

const skill = archive.operators.find(op => op.operatorId === removed[0].operatorId)
  .skills.find(row => row.index === removed[0].skillIndex)
assert.deepEqual(skill.stages.map(stage => stage.key), [10, 1, 0].map(stageKey))
const [first, last, expired] = skill.stages
assert.deepEqual(summarizeEnemyDamageTotals(population.pairs, replay(0)),
  { physical: expired.physical, arts: expired.arts, votes: expired.votes })

// Keep the attack order 10, 9, …, 1. The previous endpoints must be unchanged.
const variants = getPhysicalArtsStageEntries(affected).filter(entry => entry.stageGroupKey === originalKey)
assert.equal(variants.length, 10)
skill.stages = variants.map((entry, index) => {
  const { key, kind, stageGroupKey } = entry
  const remaining = 10 - index
  assert.equal(key, stageKey(remaining))
  const row = after.rows.find(item => item.key === key)
  assert.ok(row?.comparable && row.kind === kind && row.stageGroupKey === originalKey, key)
  const stacks = row.fields.find(field => field.key === 'guard.remainingStacks')
  assert.ok(stacks.locked && stacks.value === remaining, key)
  const result = evaluateDamageThreeSkillRankRow(entry, population.pairs, 'virtual', archive.comparisonPolicy)
  assert.deepEqual(result.errors, [], key)
  assert.deepEqual(result.cells, replay(remaining), key)
  const totals = summarizeEnemyDamageTotals(population.pairs, result.cells)
  assert.equal(totals?.votes.count, population.spawnCount, key)
  return { key, kind, unitLabel: first.unitLabel, isExpectedValue: result.isExpectedValue,
    ...totals, label: row.label, stageGroupKey }
})
assert.deepEqual(skill.stages[0], first)
assert.deepEqual(skill.stages.at(-1), last)
const keys = archive.operators.flatMap(op => op.skills.flatMap(skill => skill.stages.map(stage => stage.key)))
assert.deepEqual(keys.sort(), after.rows.filter(row => row.comparable).map(row => row.key).sort())
const result = {
  ...archive, version: 'v11', previousVersion: archive.version, sourceArchiveGitBlob,
  summary: 'ファントムS2の強化残数10回から1回までを各10%で集計し、強化終了後を除外した。',
  ...definition, calculationSha256, stageCount: keys.length,
}
assert.equal(calculationHash(), calculationSha256, '集計中に計算コードか参照データが変更されました。')
try {
  await writeFile(output, JSON.stringify(result, null, 2) + '\n', { flag: 'wx' })
  console.log('合計ダメージv11を保存しました。', after.counts)
} catch (error) {
  if (error.code !== 'EEXIST') throw error
  assert.deepEqual(JSON.parse(await readFile(output, 'utf8')), result, '保存済みの合計ダメージv11と一致しません。')
  console.log('合計ダメージv11と一致しました。')
}
