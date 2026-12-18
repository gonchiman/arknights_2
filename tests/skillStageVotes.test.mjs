import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { definitionDirectory, readDefinition } from '../scripts/lib/skillStageArchive.mjs'
import { appendStageVotes } from '../scripts/lib/skillStageVotes.mjs'

const folder = definitionDirectory(fileURLToPath(new URL('../', import.meta.url)))
const [history, current] = await Promise.all(['skillStageVotes', 'damageThreeEnemySpawnDefault'].map(async name =>
  JSON.parse(await readFile(new URL('../src/data/' + name + '.json', import.meta.url), 'utf8'))))
const latest = history.entries.at(-1)
const definition = readDefinition(folder, latest.version)
const snapshot = {
  aggregationVersion: history.aggregationVersion, aggregationPayloadSha256: history.aggregationPayloadSha256,
  gameDataRevision: history.gameDataRevision, skillDataSha256: history.skillDataSha256,
  stageDefinitionVersion: latest.version, stageDefinitionSha256: latest.definitionSha256,
  calculationSha256: latest.calculationSha256, statistics: {
    skillCount: history.skillCount, rows: [{ label: '全体', spawnCount: history.spawnCount, skill: latest.votes }],
  },
}

test('得票履歴の各版は段階定義と計算コードに対応し、同じ母数で集計されている', () => {
  assert.deepEqual([history.aggregationVersion, history.spawnCount, history.skillCount], ['v12', 11409, 752])
  for (const [i, entry] of history.entries.entries()) {
    const archived = readDefinition(folder, 'v' + (i + 1))
    assert.equal(entry.version, archived.version)
    assert.equal(entry.definitionSha256, archived.definitionSha256)
    assert.equal(entry.calculationSha256, archived.calculationSha256)
    assert.equal(archived.skillDataSha256, history.skillDataSha256)
    assert.equal(archived.gameDataRevision, history.gameDataRevision)
    assert.equal(archived.conditions.comparisonPolicy, 'excludeAttributeEffects')
    const { physicalWins, ties, artsWins, count } = entry.votes
    assert.equal(count, history.spawnCount * history.skillCount)
    assert.ok(Math.abs(physicalWins + ties + artsWins - count) < 1e-6)
  }
  // The archived default vote files at 427b5a1e, 60af52af, e90239bb, be72ede9, a7d11ca5, e6a1f4ab and 88a4395f.
  assert.deepEqual(history.entries.slice(0, 7).map(({ votes }) => [votes.physicalWins, votes.ties, votes.artsWins]), [
    [4618303.5, 710455.5, 3250808.9999999995],
    [4627926.25, 710455.5, 3241186.2499999995],
    [4623426.583333332, 710455.5, 3245685.916666666],
    [4619540.666666665, 725690, 3234337.3333333326],
    [4630261.666666665, 710567.5, 3238738.8333333326],
    [4633344.166666665, 710076.5, 3236147.3333333326],
    [4634394.699999999, 710076.5, 3235096.7999999993],
  ])
  // The default dataset may later switch to different enemies or game data.
  if (current.aggregationPayloadSha256 === history.aggregationPayloadSha256 &&
      current.skillDataSha256 === history.skillDataSha256 && current.gameDataRevision === history.gameDataRevision &&
      current.calculationSha256 === latest.calculationSha256) {
    assert.equal(appendStageVotes(history, current, definition), history)
  }
})

test('全体のスキル票だけを一度追加し、同じ版を再生成しても保存値を変更しない', () => {
  const previous = { ...history, entries: history.entries.slice(0, -1) }
  const updated = appendStageVotes(previous, snapshot, definition)
  assert.deepEqual(updated, history)
  assert.equal(updated.entries.at(-1).votes, snapshot.statistics.rows[0].skill)
  assert.equal(previous.entries.length, history.entries.length - 1)
  assert.equal(appendStageVotes(updated, snapshot, definition), updated)
  const changed = structuredClone(snapshot)
  changed.statistics.rows[0].skill.physicalWins++
  changed.statistics.rows[0].skill.artsWins--
  assert.throws(() => appendStageVotes(history, changed, definition), /上書き/)
})

test('集計条件や段階定義が異なる票、欠番、不正な総票数は履歴に追加しない', () => {
  const previous = { ...history, entries: history.entries.slice(0, -1) }
  for (const key of ['aggregationVersion', 'aggregationPayloadSha256', 'gameDataRevision',
    'skillDataSha256', 'stageDefinitionSha256', 'calculationSha256']) {
    assert.throws(() => appendStageVotes(previous, { ...snapshot, [key]: '変更' }, definition), /条件/)
  }
  assert.throws(() => appendStageVotes({ ...history, entries: history.entries.slice(0, -2) }, snapshot, definition), /前版/)
  const invalid = structuredClone(snapshot)
  invalid.statistics.rows[0].skill.ties++
  assert.throws(() => appendStageVotes(previous, invalid, definition), /得票数/)
})
