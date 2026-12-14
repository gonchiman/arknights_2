import assert from 'node:assert/strict'
import test from 'node:test'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { publishDefinition } from '../scripts/archiveSkillStageDefinitions.mjs'
import {
  compareDefinitions, definitionDirectory, latestDefinitionVersion, readDefinition, verifyDefinition,
} from '../scripts/lib/skillStageArchive.mjs'
import { TOTALS_STAGE_DEFINITION_VERSION } from '../src/lib/skillStageDefinitionVersions.ts'

const folder = definitionDirectory(fileURLToPath(new URL('../', import.meta.url)))
const baseline = readDefinition(folder, 'v1')
const readData = async name => JSON.parse(await readFile(new URL('../src/data/' + name, import.meta.url), 'utf8'))

test('段階定義v1は合計ダメージの全段階と一致し、採用した代表値と対象外の理由を再現する', async () => {
  const totals = await readData('physicalArtsEnemyDamageTotalsV1.json')
  assert.equal(TOTALS_STAGE_DEFINITION_VERSION, 'v1')
  assert.equal(baseline.previousVersion, null)
  assert.equal(baseline.definitionSha256, 'ea2a592f0a4e58afd99ea831d49e22e5ee6aca09583417e00b924463145dd1df')
  assert.equal(baseline.gameDataRevision, totals.gameDataRevision)
  assert.equal(baseline.skillDataSha256, totals.skillDataSha256)
  assert.equal(baseline.conditions.comparisonPolicy, totals.comparisonPolicy)
  assert.deepEqual(baseline.counts, { candidates: 1086, operators: 345, skills: 752, stages: 847 })
  const applied = baseline.rows.filter(row => row.comparable)
  const fixed = totals.operators.flatMap(o => o.skills.flatMap(s => s.stages))
  const metadata = rows => new Map(rows.map(row => [row.key, [row.kind, row.isExpectedValue]]))
  assert.deepEqual(metadata(applied), metadata(fixed))
  const skills = Map.groupBy(applied, row => row.operatorId + ':' + row.skillIndex)
  assert.deepEqual([1, 2, 3].map(n => [...skills.values()].filter(group => group.length === n).length), [665, 79, 8])
  const field = (name, index, key) => applied.find(row => row.operatorName === name && row.skillIndex === index)
    .fields.find(item => item.key === key).value
  assert.equal(field('ゴールデングロー', 3, 'guard.droneState'), 'FIRST')
  assert.equal(field('ハルカ', 2, 'guard.harukaActualHealing'), 100)
  assert.equal(field('ロゴス', 2, 'guard.logosLockStacks'), 0)
  assert.ok(baseline.rows.every(row => row.comparable ? row.reason === null : row.reason?.length > 0))
})

test('得票の事前集計は公開中の段階定義と同じ段階キーを使用する', async () => {
  const votes = await readData('damageThreeEnemySpawnDefault.json')
  const snapshot = readDefinition(folder, latestDefinitionVersion(folder))
  assert.equal(votes.stageDefinitionVersion, snapshot.version)
  assert.equal(votes.stageDefinitionSha256, snapshot.definitionSha256)
  const keys = snapshot.rows.filter(row => row.comparable).map(row => row.key)
  assert.deepEqual(votes.statistics.attackQuartileStages.map(row => row.key).sort(), keys.sort())
})

test('段階数が変わらなくても既定値、集計条件、段階の入れ替えを区別する', () => {
  const rows = baseline.rows.filter(row => row.operatorName === 'ゴールデングロー' && row.skillIndex === 3)
  const original = { conditions: baseline.conditions, rows }
  const next = structuredClone(original)
  next.conditions.stageWeight = 'fixed'
  const active = next.rows.find(row => row.comparable)
  active.fields.find(input => input.key === 'guard.droneState').value = 'CAPPED'
  const other = next.rows.find(row => !row.comparable)
  const removed = other.key
  other.key = 'other'
  const diff = compareDefinitions(original, next)
  assert.equal(diff.conditions.previous.stageWeight, 'equal-among-comparable-stages')
  assert.deepEqual(diff.changed.map(row => [row.key, row.fields]), [[active.key, ['fields']]])
  assert.deepEqual(diff.added.map(row => row.key), ['other'])
  assert.deepEqual(diff.removed.map(row => row.key), [removed])
  assert.throws(() => verifyDefinition(baseline, next), /段階定義 v1 と一致しません/)
})

test('既存版、変更のない版、欠番や重複キーを公開せず、新版と旧版を別々に読み戻せる', async t => {
  const path = await mkdtemp(resolve(tmpdir(), 'skill-stages-'))
  t.after(() => rm(path, { recursive: true, force: true }))
  const { conditions, gameDataRevision, codeRevision, calculationSha256, skillDataSha256 } = baseline
  const data = { conditions, gameDataRevision, codeRevision, calculationSha256, skillDataSha256,
    rows: baseline.rows.filter(row => row.comparable).slice(0, 2) }
  const first = await publishDefinition(path, 'v1', '初版', data)
  await assert.rejects(publishDefinition(path, 'v1', '上書き', data), /連番/)
  await assert.rejects(publishDefinition(path, 'v3', '欠番', data), /連番/)
  await assert.rejects(publishDefinition(path, 'v2', '  ', data), /更新概要/)
  await assert.rejects(publishDefinition(path, 'v2', '再生成', { ...data, rows: data.rows.toReversed() }), /前版と/)
  await assert.rejects(publishDefinition(path, 'v2', '重複', { ...data, rows: [data.rows[0], data.rows[0]] }), /重複/)
  data.rows[0].label = '変更後'
  const second = await publishDefinition(path, 'v2', '最初の段階名を変更。', data)
  assert.equal(latestDefinitionVersion(path), 'v2')
  assert.equal(second.previousVersion, first.version)
  assert.deepEqual(readDefinition(path, 'v1'), first)
  assert.deepEqual(verifyDefinition(second, data), { stageDefinitionVersion: 'v2', stageDefinitionSha256: second.definitionSha256 })
})
