import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadSkillRecords } from '../src/lib/arknightsData.ts'
import { getPhysicalArtsStageEntries } from '../src/lib/damageCalculatorThreeAttributeComparison.ts'
import { evaluateDamageThreeComparisonEntry } from '../src/lib/damageCalculatorThreeComparison.ts'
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
assert.equal(extra.length, 0, 'Usage: node scripts/generatePhysicalArtsEnemyDamageTotalsV9.mjs [ゲームデータの作業フォルダ]')
const source = 'src/data/physicalArtsEnemyDamageTotalsV8.json'
const sourceArchiveGitBlob = 'c64bebfc05435bb404f88e8a6de6b52610fac942'
const output = resolve(root, 'src/data/physicalArtsEnemyDamageTotalsV9.json')
const calculationHash = () => getEnemySpawnCalculationHash(root, undefined, [
  'src/lib/arknightsData.ts', 'src/lib/physicalArtsEnemyDamage.ts', 'src/lib/physicalArtsEnemyDamageTotals.ts',
  'src/lib/physicalArtsEnemyDamageOperatorSummary.ts', 'scripts/generatePhysicalArtsEnemyDamageTotalsV9.mjs', source,
])
const calculationSha256 = calculationHash()
const directory = definitionDirectory(root)
const before = readDefinition(directory, 'v4')
const after = readDefinition(directory, 'v5')
const { conditions, changed, added, removed } = compareDefinitions(before, after)
assert.equal(after.previousVersion, before.version)
assert.deepEqual([conditions, changed, removed.length, added.length], [null, [], 6, 3])
assert.deepEqual(added.map(row => row.key).sort(), [
  'char_362_saga:skchr_saga_2:9:impact', 'char_4221_ju:skchr_ju_1:9:active', 'char_4221_ju:skchr_ju_2:9:normal',
])
for (const row of added) {
  assert.ok(row.comparable && !row.stageGroupKey && row.ignoreNonlethalCap === true, row.key)
  assert.ok(!row.fields.some(field => field.key === 'guard.targetCurrentHp'), row.key)
  const variants = removed.filter(old => old.stageGroupKey === row.key)
  assert.deepEqual(variants.map(old => old.key).sort(), [row.key + ':target-hp-1000', row.key + ':target-hp-10000'])
}

assert.equal(execFileSync('git', ['hash-object', source], { cwd: root, encoding: 'utf8' }).trim(), sourceArchiveGitBlob)
const client = createEnemyAggregationClient({
  fetch: async path => new Response(await readFile(resolve(root, 'public', path.slice(1)))),
})
const [raw, game, index] = await Promise.all([
  readFile(resolve(root, source), 'utf8'), readActiveLocalDataSnapshot(resolve(checkout)), client.loadIndex(),
])
const archive = JSON.parse(raw)
assert.equal(archive.version, 'v8')
assert.equal(archive.stageDefinitionVersion, before.version)
assert.equal(archive.stageDefinitionSha256, before.definitionSha256)
assert.equal(archive.gameDataRevision, after.gameDataRevision)
assert.equal(archive.skillDataSha256, after.skillDataSha256)
assert.equal(archive.comparisonPolicy, after.conditions.comparisonPolicy)
assert.equal(game?.revision, after.gameDataRevision, '段階定義v5と同じ日本版ゲームデータを指定してください。')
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
// Replay v8 through DC3's individual inputs, which still apply the HP cap.
// Each of the three attacks is a single hit against one target.
function replayCappedHits(entry, hp) {
  return population.pairs.map(({ defense, resistance }) => {
    function hit(virtualMainAttackType) {
      const result = evaluateDamageThreeComparisonEntry(entry, { defense, resistance, enemyCount: 1 },
        { 'guard.targetCurrentHp': hp }, { virtualMainAttackType, excludeAttributeEffects: true })
      assert.deepEqual(result.errors, [], entry.key)
      return result.perAttack
    }
    return { physical: hit('PHYSICAL'), arts: hit('ARTS') }
  })
}
const affected = skills.filter(skill => added.some(row => row.skillId === skill.skillId))
const entries = getPhysicalArtsStageEntries(affected)
for (const skill of archive.operators.flatMap(operator => operator.skills)) {
  const [high, low] = skill.stages
  const row = added.find(item => item.key === high.stageGroupKey)
  if (!row) continue
  const { key, kind, label } = row
  assert.deepEqual(skill.stages.map(stage => stage.key), [key + ':target-hp-10000', key + ':target-hp-1000'])
  const entry = entries.find(item => item.key === key)
  const result = evaluateDamageThreeSkillRankRow(entry, population.pairs, 'virtual', archive.comparisonPolicy)
  assert.deepEqual(result.errors, [], key)
  assert.deepEqual(result.cells, replayCappedHits(entry, 10000), key)
  assert.deepEqual(summarizeEnemyDamageTotals(population.pairs, replayCappedHits(entry, 1000)),
    { physical: low.physical, arts: low.arts, votes: low.votes }, key)
  const totals = summarizeEnemyDamageTotals(population.pairs, result.cells)
  const { physical, arts, votes, unitLabel } = high
  assert.equal(totals?.votes.count, population.spawnCount, key)
  assert.deepEqual(totals, { physical, arts, votes }, key)
  skill.stages = [{ key, kind, label, unitLabel, isExpectedValue: result.isExpectedValue, ...totals }]
}
const keys = archive.operators.flatMap(op => op.skills.flatMap(skill => skill.stages.map(stage => stage.key)))
assert.deepEqual(keys.sort(), after.rows.filter(row => row.comparable).map(row => row.key).sort())
const result = {
  ...archive, version: 'v9', previousVersion: archive.version, sourceArchiveGitBlob,
  summary: 'サガS2とジューS1・S2は敵の残りHPによる段階分けをやめ、HPを1残す上限を適用せずに主攻撃のダメージを集計した。',
  ...definition, calculationSha256, stageCount: keys.length,
}
assert.equal(calculationHash(), calculationSha256, '集計中に計算コードか参照データが変更されました。')
try {
  await writeFile(output, JSON.stringify(result, null, 2) + '\n', { flag: 'wx' })
  console.log('合計ダメージv9を保存しました。', after.counts)
} catch (error) {
  if (error.code !== 'EEXIST') throw error
  assert.deepEqual(JSON.parse(await readFile(output, 'utf8')), result, '保存済みの合計ダメージv9と一致しません。')
  console.log('合計ダメージv9と一致しました。')
}
