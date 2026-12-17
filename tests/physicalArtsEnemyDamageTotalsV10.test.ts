import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { summarizeEnemyDamageTotalsSkills } from '../src/lib/physicalArtsEnemyDamageOperatorSummary.ts'
import type { EnemyDamageTotalsArchive } from '../src/lib/physicalArtsEnemyDamageTotals.ts'
import { getStageWeightDenominators } from '../src/lib/skillStageWeights.ts'

const readTotals = (version: number): EnemyDamageTotalsArchive => JSON.parse(readFileSync(
  new URL(`../src/data/physicalArtsEnemyDamageTotalsV${version}.json`, import.meta.url), 'utf8',
))
const previous = readTotals(9)
const current = readTotals(10)
const originalKey = 'char_4202_haruka:skchr_haruka_2:9:measured'
const skills = summarizeEnemyDamageTotalsSkills(current, 'ALL')
const haruka = skills.find(row => row.operator.operatorId === 'char_4202_haruka' && row.skill.index === 2)!

test('合計ダメージv10はハルカS2の実回復量100を4条件に置き換え、他の921段階を維持する', () => {
  assert.deepEqual([current.version, current.operators.length, skills.length, current.stageCount, current.spawnCount],
    ['v10', 345, 752, 925, 11409])
  const originals = new Map(previous.operators.flatMap(op => op.skills.map(skill => [skill.key, skill] as const)))
  assert.deepEqual(originals.get(haruka.skill.key)!.stages.map(stage => stage.key), [originalKey])
  let inherited = 0
  for (const { skill } of skills) {
    if (skill.key === haruka.skill.key) continue
    assert.deepEqual(skill, originals.get(skill.key), skill.key)
    inherited += skill.stages.length
  }
  assert.equal(inherited, 921)
})

test('初回と2回目以降の通常治療・シャボン玉は各11,409回の出現に対し1回の治療で比較する', () => {
  const expected = [
    ['first-heal', 7006706.125, 7176155.625, 5648, 4860],
    ['first-bubble', 1497604.375, 2392051.875, 1862, 8646],
    ['repeat-heal', 10504937.575, 10046617.875, 6425, 4083],
    ['repeat-bubble', 2537814.725, 3348872.625, 2207, 8301],
  ] as const
  const { stages } = haruka.skill
  assert.equal(stages.length, expected.length)
  assert.equal(new Set(stages.map(stage => stage.label)).size, expected.length)
  for (const [i, stage] of stages.entries()) {
    const [suffix, physical, arts, physicalWins, artsWins] = expected[i]
    assert.equal(stage.key, originalKey + ':' + suffix)
    assert.equal(stage.stageGroupKey, originalKey)
    assert.equal(stage.kind, 'SKILL_ACTION')
    assert.equal(stage.unitLabel, '治療1回分のダメージ')
    assert.ok(Math.abs(stage.physical - physical) < 1e-7, stage.key)
    assert.ok(Math.abs(stage.arts - arts) < 1e-7, stage.key)
    assert.deepEqual(stage.votes, { physicalWins, artsWins, ties: 901, count: 11409 })
  }
})

test('ハルカS2は全出力型・スキル動作型で4条件を等分してから合計ダメージ差率を求める', () => {
  const action = summarizeEnemyDamageTotalsSkills(current, 'SKILL_ACTION').find(row => row.skill.key === haruka.skill.key)
  assert.deepEqual(action, haruka)
  assert.deepEqual(getStageWeightDenominators(haruka.skill.stages), [4, 4, 4, 4])
  assert.ok(Math.abs(haruka.physicalTotal - 5386765.7) < 1e-7)
  assert.equal(haruka.artsTotal, 5740924.5)
  assert.equal(haruka.relativeDifference, (haruka.physicalTotal - haruka.artsTotal) / haruka.physicalTotal)
})
