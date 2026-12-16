import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { summarizeEnemyDamageTotalsSkills } from '../src/lib/physicalArtsEnemyDamageOperatorSummary.ts'
import type { EnemyDamageTotalsArchive } from '../src/lib/physicalArtsEnemyDamageTotals.ts'

const readTotals = (version: number): EnemyDamageTotalsArchive => JSON.parse(readFileSync(
  new URL(`../src/data/physicalArtsEnemyDamageTotalsV${version}.json`, import.meta.url), 'utf8',
))
const previous = readTotals(6)
const current = readTotals(7)
const skills = summarizeEnemyDamageTotalsSkills(current, 'ALL')
const liberators = skills.filter(row => row.operator.subProfessionId === 'librator')

test('合計ダメージv7は解放者の11段階を29段階に分け、最大蓄積でv6のダメージと票数を再現する', () => {
  assert.deepEqual([current.version, current.operators.length, skills.length, current.stageCount], ['v7', 345, 752, 874])
  const others = (data: EnemyDamageTotalsArchive) => data.operators.filter(op => op.subProfessionId !== 'librator')
  assert.deepEqual(others(current), others(previous))
  const original = previous.operators.filter(op => op.subProfessionId === 'librator')
    .flatMap(op => op.skills.flatMap(skill => skill.stages))
  const stages = liberators.flatMap(row => row.skill.stages)
  assert.deepEqual([liberators.length, original.length, stages.length], [10, 11, 29])
  for (const stage of original) {
    const variants = stages.filter(row => row.stageGroupKey === stage.key)
    assert.ok(variants.length === 2 || variants.length === 3)
    assert.equal(new Set(variants.map(row => row.label)).size, variants.length)
    assert.equal(new Set(variants.map(row => row.physical)).size, variants.length)
    assert.ok(variants.every(row => row.votes.count === current.spawnCount))
    const capped = variants.find(row => row.key === stage.key + ':charge-100')!
    assert.deepEqual([capped.physical, capped.arts, capped.votes], [stage.physical, stage.arts, stage.votes])
  }
})

test('ウィンドスクートS1の3段階は各1/3、ムリナールS3の2段階は各1/2で平均する', () => {
  const wind = liberators.find(row => row.operator.operatorName === 'ウィンドスクート' && row.skill.index === 1)!
  assert.deepEqual(wind.skill.stages.map(stage => stage.votes.physicalWins), [2846, 4110, 5753])
  assert.equal(wind.physicalTotal.toFixed(2), '5647312.87')
  assert.equal(wind.artsTotal.toFixed(2), '6009192.00')
  assert.equal((wind.relativeDifference! * 100).toFixed(2), '-6.41')
  const mlynar = liberators.find(row => row.operator.operatorName === 'ムリナール' && row.skill.index === 3)!
  const [first, capped] = mlynar.skill.stages
  assert.equal(mlynar.skill.stages.length, 2)
  assert.equal(mlynar.physicalTotal, (first.physical + capped.physical) / 2)
  assert.equal(mlynar.artsTotal, (first.arts + capped.arts) / 2)
  assert.equal((mlynar.relativeDifference! * 100).toFixed(2), '18.14')
})

test('司霆レイズS3は通常攻撃と電流の各3段階を出力型ごとに平均し、全体では両者を等分する', () => {
  const leizi = liberators.find(row => row.operator.operatorName === '司霆レイズ' && row.skill.index === 3)!
  const data = { operators: [{ ...leizi.operator, skills: [leizi.skill] }] }
  const [normal] = summarizeEnemyDamageTotalsSkills(data, 'NORMAL')
  const [currentHit] = summarizeEnemyDamageTotalsSkills(data, 'SKILL_ACTION')
  assert.equal(leizi.skill.stages.length, 6)
  for (const key of ['physicalTotal', 'artsTotal'] as const) {
    assert.ok(Math.abs(leizi[key] - (normal[key] + currentHit[key]) / 2) < 1e-7)
  }
  assert.equal((leizi.relativeDifference! * 100).toFixed(2), '13.91')
})
