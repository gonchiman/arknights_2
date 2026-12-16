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
assert.equal(extra.length, 0, 'Usage: node scripts/generatePhysicalArtsEnemyDamageTotalsV7.mjs [ゲームデータの作業フォルダ]')
const source = 'src/data/physicalArtsEnemyDamageTotalsV6.json'
const sourceArchiveGitBlob = '131035a4f5bfddc2ff8c3596f640800aed83127a'
const output = resolve(root, 'src/data/physicalArtsEnemyDamageTotalsV7.json')
const calculationHash = () => getEnemySpawnCalculationHash(root, undefined, [
  'src/lib/arknightsData.ts', 'src/lib/physicalArtsEnemyDamage.ts', 'src/lib/physicalArtsEnemyDamageTotals.ts',
  'src/lib/physicalArtsEnemyDamageOperatorSummary.ts', 'scripts/generatePhysicalArtsEnemyDamageTotalsV7.mjs', source,
])
const calculationSha256 = calculationHash()
const directory = definitionDirectory(root)
const before = readDefinition(directory, 'v2')
const after = readDefinition(directory, 'v3')
const { conditions, changed, added, removed } = compareDefinitions(before, after)
assert.deepEqual([conditions, changed.length, added.length, removed.length], [null, 0, 29, 11])

// Only the new Liberator variants need evaluation. Keep v6's other 845 rows, including split drone attacks.
assert.equal(execFileSync('git', ['hash-object', source], { cwd: root, encoding: 'utf8' }).trim(), sourceArchiveGitBlob)
const archive = JSON.parse(await readFile(resolve(root, source), 'utf8'))
assert.equal(archive.version, 'v6')
assert.equal(archive.stageDefinitionSha256, before.definitionSha256)
assert.equal(archive.gameDataRevision, after.gameDataRevision)
assert.equal(archive.skillDataSha256, after.skillDataSha256)
assert.equal(archive.comparisonPolicy, after.conditions.comparisonPolicy)
const game = await readActiveLocalDataSnapshot(resolve(checkout))
assert.equal(game?.revision, archive.gameDataRevision, '段階定義v3と同じ日本版ゲームデータを指定してください。')
const skills = await loadSkillRecords({
  readTable: async key => JSON.parse(await readFile(resolve(game.directory, LOCAL_GAME_DATA_RUNTIME_FILES[key]), 'utf8')),
})
assert.equal(await getEnemySpawnSkillDataHash(skills), archive.skillDataSha256)
const definition = verifyDefinition(after, currentDefinition(skills))
const client = createEnemyAggregationClient({
  fetch: async path => new Response(await readFile(resolve(root, 'public', path.slice(1)))),
})
const index = await client.loadIndex()
const version = index.versions.find(entry => entry.id === archive.aggregationVersion)
assert.equal(version?.payloadSha256, archive.aggregationPayloadSha256)
const scope = getEnemyMainStoryScope(await client.loadVersion(version))
const population = buildEnemySpawnPopulation(scope.rows, scope.counts)
assert.equal(population.spawnCount, archive.spawnCount)

const labels = new Map(added.map(row => [row.key, row.label]))
const variants = Map.groupBy(getPhysicalArtsStageEntries(skills).filter(entry => entry.liberatorCharge),
  entry => entry.stageGroupKey)
assert.deepEqual(new Set(variants.keys()), new Set(removed.map(row => row.key)))
for (const operator of archive.operators) {
  for (const skill of operator.skills) {
    skill.stages = skill.stages.flatMap(stage => {
      const group = variants.get(stage.key)
      if (!group) return [stage]
      assert.equal(operator.subProfessionId, 'librator')
      return group.map(entry => {
        const { key, stageGroupKey, liberatorCharge } = entry
        const label = labels.get(key)
        assert.ok(label, key)
        const { cells, errors, isExpectedValue } = evaluateDamageThreeSkillRankRow(
          entry, population.pairs, 'virtual', archive.comparisonPolicy,
        )
        assert.deepEqual(errors, [], key)
        const totals = summarizeEnemyDamageTotals(population.pairs, cells)
        assert.equal(totals?.votes.count, population.spawnCount, key)
        if (liberatorCharge.percent === 100) {
          const { physical, arts, votes } = stage
          assert.deepEqual(totals, { physical, arts, votes }, key)
        }
        return { ...stage, key, stageGroupKey, label, isExpectedValue, ...totals }
      })
    })
  }
}
const keys = archive.operators.flatMap(op => op.skills.flatMap(skill => skill.stages.map(stage => stage.key)))
assert.deepEqual(keys.sort(), after.rows.filter(row => row.comparable).map(row => row.key).sort())
const result = {
  ...archive, version: 'v7', previousVersion: archive.version, sourceArchiveGitBlob,
  summary: '解放者の10スキルで初回最速・再発動最速・最大蓄積のうち同じ攻撃性能の条件をまとめ、元の段階ごとに重みを等分した。',
  ...definition, calculationSha256, stageCount: keys.length,
}
assert.equal(calculationHash(), calculationSha256, '集計中に計算コードか参照データが変更されました。')
try {
  await writeFile(output, JSON.stringify(result, null, 2) + '\n', { flag: 'wx' })
  console.log('合計ダメージv7を保存しました。', after.counts)
} catch (error) {
  if (error.code !== 'EEXIST') throw error
  assert.deepEqual(JSON.parse(await readFile(output, 'utf8')), result, '保存済みの合計ダメージv7と一致しません。')
  console.log('合計ダメージv7と一致しました。')
}
