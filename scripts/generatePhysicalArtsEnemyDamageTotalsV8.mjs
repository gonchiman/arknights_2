import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadSkillRecords } from '../src/lib/arknightsData.ts'
import { getPhysicalArtsStageEntries } from '../src/lib/damageCalculatorThreeAttributeComparison.ts'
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
assert.equal(extra.length, 0, 'Usage: node scripts/generatePhysicalArtsEnemyDamageTotalsV8.mjs [ゲームデータの作業フォルダ]')
const source = 'src/data/physicalArtsEnemyDamageTotalsV7.json'
const sourceArchiveGitBlob = '8734f793b499adf4e223cb84dbf993da859453d2'
const output = resolve(root, 'src/data/physicalArtsEnemyDamageTotalsV8.json')
const calculationHash = () => getEnemySpawnCalculationHash(root, undefined, [
  'src/lib/arknightsData.ts', 'src/lib/physicalArtsEnemyDamage.ts', 'src/lib/physicalArtsEnemyDamageTotals.ts',
  'src/lib/physicalArtsEnemyDamageOperatorSummary.ts', 'scripts/generatePhysicalArtsEnemyDamageTotalsV8.mjs', source,
])
const calculationSha256 = calculationHash()
const directory = definitionDirectory(root)
const before = readDefinition(directory, 'v3')
const after = readDefinition(directory, 'v4')
const { conditions, changed, added, removed } = compareDefinitions(before, after)
assert.equal(after.previousVersion, before.version)
assert.deepEqual([conditions, changed, removed.length, added.length], [null, [], 49, 100])
assert.ok(removed.every(row => row.comparable && !row.stageGroupKey))
assert.ok(added.every(row => row.comparable && row.stageGroupKey))
assert.equal(new Set(removed.map(row => row.operatorId + ':' + row.skillIndex)).size, 45)

assert.equal(execFileSync('git', ['hash-object', source], { cwd: root, encoding: 'utf8' }).trim(), sourceArchiveGitBlob)
const client = createEnemyAggregationClient({
  fetch: async path => new Response(await readFile(resolve(root, 'public', path.slice(1)))),
})
const [raw, game, index] = await Promise.all([
  readFile(resolve(root, source), 'utf8'), readActiveLocalDataSnapshot(resolve(checkout)), client.loadIndex(),
])
const archive = JSON.parse(raw)
assert.equal(archive.version, 'v7')
assert.equal(archive.stageDefinitionSha256, before.definitionSha256)
assert.equal(archive.gameDataRevision, after.gameDataRevision)
assert.equal(archive.skillDataSha256, after.skillDataSha256)
assert.equal(archive.comparisonPolicy, after.conditions.comparisonPolicy)
assert.equal(game?.revision, after.gameDataRevision, '段階定義v4と同じ日本版ゲームデータを指定してください。')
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

// Keep DC3's condition order (default first) when reading the sorted archive.
// Only newly split stages enter this map. Drone and Liberator groups stay intact.
const originals = new Map(removed.map(row => [row.key, row]))
const additions = new Map(added.map(row => [row.key, row]))
const variants = Map.groupBy(getPhysicalArtsStageEntries(skills).filter(entry => additions.has(entry.key)),
  entry => entry.stageGroupKey)
assert.deepEqual(new Set(variants.keys()), new Set(originals.keys()))
const inputs = row => row.fields.map(({ key, value }) => [key, value])
function splitStage(stage) {
  const group = variants.get(stage.key)
  if (!group) return [stage]
  const original = originals.get(stage.key)
  assert.ok(group.length >= 2, stage.key)
  assert.deepEqual(inputs(additions.get(group[0].key)), inputs(original), stage.key)
  return group.map((entry, index) => {
    const { key, stageGroupKey, kind, stageId } = entry
    assert.deepEqual([kind, stageId], [stage.kind, original.stageId], key)
    const { cells, errors, isExpectedValue } = evaluateDamageThreeSkillRankRow(
      entry, population.pairs, 'virtual', archive.comparisonPolicy,
    )
    assert.deepEqual(errors, [], key)
    const totals = summarizeEnemyDamageTotals(population.pairs, cells)
    assert.equal(totals?.votes.count, population.spawnCount, key)
    if (index === 0) {
      const { physical, arts, votes } = stage
      assert.deepEqual(totals, { physical, arts, votes }, key)
    }
    return { ...stage, key, stageGroupKey, label: additions.get(key).label, isExpectedValue, ...totals }
  })
}
for (const { skills } of archive.operators) {
  for (const skill of skills) {
    skill.stages = skill.stages.flatMap(splitStage)
    assert.equal(new Set(skill.stages.map(row => row.label)).size, skill.stages.length, skill.key)
  }
}
const keys = archive.operators.flatMap(op => op.skills.flatMap(skill => skill.stages.map(stage => stage.key)))
assert.deepEqual(keys.sort(), after.rows.filter(row => row.comparable).map(row => row.key).sort())
const result = {
  ...archive, version: 'v8', previousVersion: archive.version, sourceArchiveGitBlob,
  summary: '45スキルで強化の累積や発動回数、敵や味方の状態などを分け、元の主攻撃ごとに各条件の合計ダメージを等しく平均した。',
  ...definition, calculationSha256, stageCount: keys.length,
}
assert.equal(calculationHash(), calculationSha256, '集計中に計算コードか参照データが変更されました。')
try {
  await writeFile(output, JSON.stringify(result, null, 2) + '\n', { flag: 'wx' })
  console.log('合計ダメージv8を保存しました。', after.counts)
} catch (error) {
  if (error.code !== 'EEXIST') throw error
  assert.deepEqual(JSON.parse(await readFile(output, 'utf8')), result, '保存済みの合計ダメージv8と一致しません。')
  console.log('合計ダメージv8と一致しました。')
}
