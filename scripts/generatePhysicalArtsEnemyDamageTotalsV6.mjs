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
import { getPhysicalArtsEnemyDamageStageLabel } from '../src/lib/physicalArtsEnemyDamage.ts'
import { summarizeEnemyDamageTotals } from '../src/lib/physicalArtsEnemyDamageTotals.ts'
import { PHYSICAL_ARTS_ENEMY_DAMAGE_TOTALS_V5 as previous } from '../src/lib/physicalArtsEnemyDamageTotalsV5.ts'
import { currentDefinition } from './archiveSkillStageDefinitions.mjs'
import { getEnemySpawnCalculationHash } from './lib/enemySpawnCalculationHash.mjs'
import { compareDefinitions, definitionDirectory, readDefinition, verifyDefinition } from './lib/skillStageArchive.mjs'
import { readActiveLocalDataSnapshot } from './refreshLocalGameData.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const source = 'src/data/physicalArtsEnemyDamageTotalsV1.json'
const output = resolve(root, 'src/data/physicalArtsEnemyDamageTotalsV6.json')
const directory = definitionDirectory(root)
const v1 = readDefinition(directory, 'v1')
const v2 = readDefinition(directory, 'v2')
const calculationHash = () => getEnemySpawnCalculationHash(root, undefined, [
  'src/lib/arknightsData.ts', 'src/lib/physicalArtsEnemyDamage.ts', 'src/lib/physicalArtsEnemyDamageTotals.ts',
  'src/lib/physicalArtsEnemyDamageOperatorSummary.ts', 'scripts/generatePhysicalArtsEnemyDamageTotalsV6.mjs', source,
])
const calculationSha256 = calculationHash()
const [checkout = root, ...extra] = process.argv.slice(2)
assert.equal(extra.length, 0, 'Usage: node scripts/generatePhysicalArtsEnemyDamageTotalsV6.mjs [ゲームデータの作業フォルダ]')

// v2 only splits nine existing stages. Keep the verified v1 results for every unchanged stage.
assert.equal(execFileSync('git', ['hash-object', source], { cwd: root, encoding: 'utf8' }).trim(), previous.sourceArchiveGitBlob)
const archive = JSON.parse(await readFile(resolve(root, source), 'utf8'))
const { changed, added, removed } = compareDefinitions(v1, v2)
assert.deepEqual([changed.length, added.length, removed.length], [0, 18, 9])
assert.equal(archive.version, previous.sourceVersion)
assert.equal(archive.gameDataRevision, v2.gameDataRevision)
assert.equal(archive.skillDataSha256, v2.skillDataSha256)
assert.equal(archive.comparisonPolicy, v2.conditions.comparisonPolicy)
const game = await readActiveLocalDataSnapshot(resolve(checkout))
assert.equal(game?.revision, archive.gameDataRevision, '段階定義v2と同じ日本版ゲームデータを指定してください。')
const skills = await loadSkillRecords({
  readTable: async key => JSON.parse(await readFile(resolve(game.directory, LOCAL_GAME_DATA_RUNTIME_FILES[key]), 'utf8')),
})
assert.equal(await getEnemySpawnSkillDataHash(skills), archive.skillDataSha256)
const definition = verifyDefinition(v2, currentDefinition(skills))
const client = createEnemyAggregationClient({
  fetch: async path => new Response(await readFile(resolve(root, 'public', path.slice(1)))),
})
const index = await client.loadIndex()
const version = index.versions.find(entry => entry.id === archive.aggregationVersion)
assert.equal(version?.payloadSha256, archive.aggregationPayloadSha256)
const main = getEnemyMainStoryScope(await client.loadVersion(version))
const population = buildEnemySpawnPopulation(main.rows, main.counts)
assert.equal(population.spawnCount, archive.spawnCount)

const variants = new Map(removed.map(row => [row.key, []]))
for (const entry of getPhysicalArtsStageEntries(skills)) {
  if (!entry.stageGroupKey) continue
  const { cells, errors, isExpectedValue } = evaluateDamageThreeSkillRankRow(
    entry, population.pairs, 'virtual', archive.comparisonPolicy,
  )
  assert.deepEqual(errors, [], entry.key)
  const totals = summarizeEnemyDamageTotals(population.pairs, cells)
  assert.equal(totals?.votes.count, population.spawnCount, entry.key)
  variants.get(entry.stageGroupKey).push({
    key: entry.key, stageGroupKey: entry.stageGroupKey, label: getPhysicalArtsEnemyDamageStageLabel(entry),
    isExpectedValue, ...totals,
  })
}
for (const operator of archive.operators) {
  for (const skill of operator.skills) {
    skill.stages = skill.stages.flatMap(stage => {
      const split = variants.get(stage.key)
      if (!split) return [stage]
      assert.deepEqual(split.map(row => row.key), [stage.key + ':first', stage.key + ':capped'])
      // The first hit must reproduce v1 exactly, including its unrounded damage and votes.
      const { physical, arts, votes } = split[0]
      assert.deepEqual({ physical, arts, votes }, { physical: stage.physical, arts: stage.arts, votes: stage.votes })
      return split.map(row => ({ ...stage, ...row }))
    })
  }
}
const keys = archive.operators.flatMap(op => op.skills.flatMap(skill => skill.stages.map(stage => stage.key)))
assert.deepEqual(keys.sort(), v2.rows.filter(row => row.comparable).map(row => row.key).sort())
const result = {
  ...archive, version: 'v6', previousVersion: previous.version, sourceArchiveGitBlob: previous.sourceArchiveGitBlob,
  summary: '操機術師の8スキルで浮遊ユニットの初撃と上限到達を分け、従来の各段階の重みを両者に等分した。',
  ...definition, calculationSha256, stageCount: keys.length,
}
assert.equal(calculationHash(), calculationSha256, '集計中に計算コードか参照データが変更されました。')
try {
  await writeFile(output, JSON.stringify(result, null, 2) + '\n', { flag: 'wx' })
  console.log('合計ダメージv6を保存しました。', v2.counts)
} catch (error) {
  if (error.code !== 'EEXIST') throw error
  assert.deepEqual(JSON.parse(await readFile(output, 'utf8')), result, '保存済みの合計ダメージv6と一致しません。')
  console.log('合計ダメージv6と一致しました。')
}
