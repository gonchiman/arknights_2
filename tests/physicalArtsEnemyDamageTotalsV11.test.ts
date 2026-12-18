import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { summarizeEnemyDamageTotalsSkills } from '../src/lib/physicalArtsEnemyDamageOperatorSummary.ts'
import type { EnemyDamageTotalsArchive } from '../src/lib/physicalArtsEnemyDamageTotals.ts'
import { getStageWeightDenominators } from '../src/lib/skillStageWeights.ts'

const readTotals = (version: number): EnemyDamageTotalsArchive => JSON.parse(readFileSync(
  new URL(`../src/data/physicalArtsEnemyDamageTotalsV${version}.json`, import.meta.url), 'utf8',
))
const previous = readTotals(10)
const current = readTotals(11)
const originalKey = 'char_250_phatom:skchr_phatom_2:9:active'
const skills = summarizeEnemyDamageTotalsSkills(current, 'ALL')
const phantom = skills.find(row => row.operator.operatorId === 'char_250_phatom' && row.skill.index === 2)!

test('合計ダメージv11はファントムS2の強化中の10段階を採用し、ほかの751スキルを維持する', () => {
  assert.deepEqual([current.version, current.operators.length, skills.length, current.stageCount, current.spawnCount],
    ['v11', 345, 752, 932, 11409])
  const originals = new Map(previous.operators.flatMap(op => op.skills.map(skill => [skill.key, skill] as const)))
  const [first, last, expired] = originals.get(phantom.skill.key)!.stages
  assert.equal(expired.key, originalKey + ':remaining-0')
  assert.deepEqual(phantom.skill.stages[0], first)
  assert.deepEqual(phantom.skill.stages.at(-1), last)
  for (const { skill } of skills) {
    if (skill.key !== phantom.skill.key) assert.deepEqual(skill, originals.get(skill.key), skill.key)
    assert.ok(originals.delete(skill.key))
  }
  assert.equal(originals.size, 0)
})

test('ファントムS2は強化残数10回から1回までの各攻撃を全出力型と通常攻撃型で等分する', () => {
  const normal = summarizeEnemyDamageTotalsSkills(current, 'NORMAL').find(row => row.skill.key === phantom.skill.key)
  assert.deepEqual(normal, phantom)
  const { stages } = phantom.skill
  assert.deepEqual(getStageWeightDenominators(stages), Array(10).fill(10))
  for (const [i, stage] of stages.entries()) {
    assert.equal(stage.key, originalKey + ':remaining-' + (10 - i))
    assert.equal(stage.stageGroupKey, originalKey)
    assert.equal(stage.votes.count, 11409)
    if (i > 0) {
      assert.ok(stages[i - 1].physical > stage.physical)
      assert.ok(stages[i - 1].arts > stage.arts)
    }
  }
  const physical = stages.reduce((sum, stage) => sum + stage.physical, 0) / 10
  const arts = stages.reduce((sum, stage) => sum + stage.arts, 0) / 10
  assert.ok(Math.abs(phantom.physicalTotal - physical) < 1e-7)
  assert.ok(Math.abs(phantom.artsTotal - arts) < 1e-7)
  assert.equal((phantom.relativeDifference! * 100).toFixed(2), '8.06')
  const physicalWins = stages.reduce((sum, stage) => sum + stage.votes.physicalWins, 0) / 10
  assert.equal((physicalWins / current.spawnCount * 100).toFixed(2), '57.36')
})
