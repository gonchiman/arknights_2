import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { summarizeEnemyDamageTotalsSkills } from '../src/lib/physicalArtsEnemyDamageOperatorSummary.ts'
import type { EnemyDamageTotalsArchive } from '../src/lib/physicalArtsEnemyDamageTotals.ts'

const readTotals = (version: number): EnemyDamageTotalsArchive => JSON.parse(readFileSync(
  new URL(`../src/data/physicalArtsEnemyDamageTotalsV${version}.json`, import.meta.url), 'utf8',
))
const previous = readTotals(8)
const current = readTotals(9)
const skills = summarizeEnemyDamageTotalsSkills(current, 'ALL')

test('合計ダメージv9はサガS2・ジューS1/S2だけを各1段階に戻し、他の919段階を維持する', () => {
  assert.deepEqual([current.version, current.operators.length, skills.length, current.stageCount, current.spawnCount],
    ['v9', 345, 752, 922, 11409])
  const originals = new Map(previous.operators.flatMap(op => op.skills.map(skill => [skill.key, skill] as const)))
  const changed: string[] = []
  let inherited = 0
  for (const { operator, skill, physicalTotal, artsTotal } of skills) {
    const original = originals.get(skill.key)!
    if (!original.stages.some(stage => stage.key.endsWith(':target-hp-10000'))) {
      assert.deepEqual(skill, original)
      inherited += skill.stages.length
      continue
    }
    changed.push(operator.operatorName + ' S' + skill.index)
    const [stage] = skill.stages
    const [high, low] = original.stages
    assert.equal(skill.stages.length, 1)
    assert.equal(stage.stageGroupKey, undefined)
    assert.deepEqual(original.stages.map(row => row.key), [stage.key + ':target-hp-10000', stage.key + ':target-hp-1000'])
    assert.equal(high.stageGroupKey, stage.key)
    assert.equal(high.label, stage.label + '・敵の残りHP10000')
    assert.deepEqual([stage.kind, stage.unitLabel, stage.isExpectedValue], [high.kind, high.unitLabel, high.isExpectedValue])
    assert.deepEqual([physicalTotal, artsTotal, stage.votes], [high.physical, high.arts, high.votes])
    assert.ok(physicalTotal > low.physical && artsTotal > low.arts)
  }
  assert.equal(inherited, 919)
  assert.deepEqual(changed, ['サガ S2', 'ジュー S1', 'ジュー S2'])
})

test('HPを1残す上限を外した3段階の合計ダメージと得票を11,409回の出現で確認する', () => {
  const expected = [
    ['char_362_saga:skchr_saga_2:9:impact', 25477827, 21997935, 7229, 3279],
    ['char_4221_ju:skchr_ju_1:9:active', 27625187.5, 23696962.5, 7348, 3160],
    ['char_4221_ju:skchr_ju_2:9:normal', 21635589, 18957570, 7204, 3304],
  ] as const
  const stages = new Map(skills.flatMap(({ skill }) => skill.stages.map(stage => [stage.key, stage] as const)))
  for (const [key, physical, arts, physicalWins, artsWins] of expected) {
    const stage = stages.get(key)!
    assert.deepEqual([stage.physical, stage.arts], [physical, arts], key)
    assert.deepEqual(stage.votes, { physicalWins, artsWins, ties: 901, count: current.spawnCount }, key)
  }
})
