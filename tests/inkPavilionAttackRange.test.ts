import assert from 'node:assert/strict'
import test from 'node:test'
import { getInkPavilionAttackCoverage } from '../src/lib/inkPavilionAttackRange.ts'
import type { RawSkillLevel } from '../src/types/skill.ts'

function operator(...rangeIds: string[]) {
  return { operatorProfile: { phases: rangeIds.map(rangeId => ({ rangeId })) } }
}

const operators = new Map([
  ['exusiai', operator('3-1', '3-3', '3-3')],
  ['surtr', operator('1-1')],
  ['ashlock', operator('4-5', '4-5', '4-6')],
  ['unknown', operator('3-3', 'future')],
])
const exusiai = { operatorId: 'exusiai', row: 3, col: 9, direction: 'down' } as const
const surtr = { operatorId: 'surtr', row: 6, col: 9, direction: 'left' } as const
const plan = [exusiai, surtr]

test('選択中は最高昇進時の通常攻撃範囲だけを表示し、全員では重複マスを加算する', () => {
  const selected = getInkPavilionAttackCoverage(plan, operators, 'selected', 'exusiai')
  assert.equal(selected.unavailable, 0)
  assert.equal(selected.counts.flat().filter(Boolean).length, 12)
  for (const row of [3, 4, 5, 6]) assert.deepEqual(selected.counts[row].slice(8, 11), [1, 1, 1])

  const all = getInkPavilionAttackCoverage(plan, operators, 'all', null)
  assert.equal(all.counts.flat().filter(n => n === 2).length, 2)
  assert.deepEqual(all.counts[6].slice(8, 11), [2, 2, 1])
  assert.ok(!getInkPavilionAttackCoverage(plan, operators, 'none', 'surtr').counts.flat().some(Boolean))
  assert.ok(!getInkPavilionAttackCoverage(plan, operators, 'selected', null).counts.flat().some(Boolean))
})

test('スルトの範囲は向きに合わせて自身と正面の2マスに回転する', () => {
  for (const [direction, row, col] of [
    ['up', 5, 9], ['right', 6, 10], ['down', 7, 9], ['left', 6, 8],
  ] as const) {
    const { counts } = getInkPavilionAttackCoverage([{ ...surtr, direction }], operators, 'all', null)
    assert.equal(counts.flat().filter(Boolean).length, 2)
    assert.equal(counts[surtr.row][surtr.col], 1)
    assert.equal(counts[row][col], 1)
  }
})

test('右端の出現口Bも範囲に含め、盤外のマスは隣の行に回り込ませない', () => {
  const { counts } = getInkPavilionAttackCoverage([{ ...exusiai, direction: 'right' }], operators, 'all', null)
  assert.equal(counts.flat().length, 8 * 12)
  assert.equal(counts.flat().filter(Boolean).length, 9)
  for (const row of [2, 3, 4]) assert.deepEqual(counts[row].slice(9), [1, 1, 1])
})

test('アッシュロックは手前の死角を維持し、未対応の範囲は下位の昇進で代用しない', () => {
  const ashlock = { operatorId: 'ashlock', row: 3, col: 4, direction: 'right' } as const
  const mixed = [ashlock, { ...surtr, operatorId: 'unknown' }]
  const { counts, unavailable } = getInkPavilionAttackCoverage(mixed, operators, 'all', null)
  assert.equal(unavailable, 1)
  assert.equal(counts.flat().filter(Boolean).length, 7)
  assert.deepEqual(counts[3].slice(4, 10), [0, 0, 0, 1, 1, 1])
  assert.equal(getInkPavilionAttackCoverage(mixed, operators, 'selected', 'ashlock').unavailable, 0)
})

function skill(skillId: string, rangeId: string | null = null, extension?: number) {
  const raw: RawSkillLevel = { rangeId }
  if (extension !== undefined) raw.blackboard = [{ key: 'ability_range_forward_extend', value: extension }]
  return { skillId, raw }
}

const silver = { operatorId: 'silver', row: 4, col: 6, direction: 'up' } as const
const skillOperators = new Map([...operators, ['silver', operator('3-12')], ['gg', operator('3-1')]])
const skills = new Map([
  ['silver', [skill('skchr_svrash_1'), skill('skchr_svrash_2', '1-2'), skill('skchr_svrash_3', '3-7')]],
  ['surtr', [skill('skchr_surtr_1'), skill('skchr_surtr_2', null, 1), skill('skchr_surtr_3', null, 2)]],
  ['exusiai', [skill('skchr_angel_3'), skill('unknown-template', 'unknown')]],
  ['gg', [skill('skchr_gdglow_2', '3-18'), skill('skchr_gdglow_3')]],
])

test('シルバーアッシュは通常とS1が8マス、S2が4マス、S3が16マス。比較には盤内だけを使う', () => {
  for (const [skillId, count] of [[undefined, 8], ['skchr_svrash_1', 8], ['skchr_svrash_2', 4], ['skchr_svrash_3', 16]] as const) {
    const result = getInkPavilionAttackCoverage([{ ...silver, skillId }], skillOperators, 'selected', 'silver', skills)
    assert.deepEqual(result.selectedRange, { normalCount: 8, count, sameAsNormal: count === 8 })
    assert.equal(result.counts.flat().filter(Boolean).length, count)
  }
  const edge = { ...silver, row: 1, skillId: 'skchr_svrash_3' }
  const clipped = getInkPavilionAttackCoverage([edge], skillOperators, 'selected', 'silver', skills)
  assert.deepEqual(clipped.selectedRange, { normalCount: 6, count: 12, sameAsNormal: false })
})

test('スルトのスキルを個別に延長し、全員と選択中で同じ向きを反映する', () => {
  const target = { ...surtr, col: 8, direction: 'up' } as const
  for (const n of [1, 2, 3]) {
    const entry = { ...target, skillId: `skchr_surtr_${n}` }
    const { counts, selectedRange } = getInkPavilionAttackCoverage([entry, exusiai], skillOperators, 'selected', 'surtr', skills)
    assert.equal(selectedRange?.count, n + 1)
    assert.equal(counts[6 - n][8], 1)
    assert.equal(counts[5 - n][8], 0)
  }
  const mixed = [{ ...target, skillId: 'skchr_surtr_3' }, { ...silver, skillId: 'skchr_svrash_3' },
    { ...exusiai, skillId: 'skchr_angel_3' }]
  const all = getInkPavilionAttackCoverage(mixed, skillOperators, 'all', 'exusiai', skills)
  assert.equal(all.counts.flat().filter(n => n === 3).length, 2)
  assert.deepEqual(all.selectedRange, { normalCount: 12, count: 12, sameAsNormal: true })
  const hidden = getInkPavilionAttackCoverage(mixed, skillOperators, 'none', 'exusiai', skills)
  assert.equal(hidden.selectedRange, null)
  assert.ok(!hidden.counts.flat().some(Boolean))
})

test('全域指定は向きに依存せず全96マスを1回ずつ数える', () => {
  const gg = { ...exusiai, operatorId: 'gg', skillId: 'skchr_gdglow_3' }
  for (const direction of ['left', 'up', 'right', 'down'] as const) {
    const { counts, selectedRange } = getInkPavilionAttackCoverage([{ ...gg, direction }], skillOperators, 'all', 'gg', skills)
    assert.equal(selectedRange?.count, 96)
    assert.ok(counts.flat().every(count => count === 1))
  }
})

test('ウィシャデルはS1〜S3とも通常の19マスを引き継ぎ、向きと盤端を反映する', () => {
  const operatorId = 'char_1035_wisdel'
  const roster = new Map([[operatorId, operator('3-9')]])
  const choices = [1, 2, 3].map(n => skill(`skchr_wisdel_${n}`))
  const byOperator = new Map([[operatorId, choices]])
  for (const [col, direction] of [[3, 'right'], [3, 'up'], [9, 'right']] as const) {
    const placement = { operatorId, row: 3, col, direction }
    const normal = getInkPavilionAttackCoverage([placement], roster, 'selected', operatorId)
    if (col === 3 && direction === 'right') assert.equal(normal.selectedRange?.count, 19)
    if (col === 9) assert.ok(normal.selectedRange && normal.selectedRange.count < 19)
    for (const { skillId } of choices) {
      for (const view of ['selected', 'all'] as const) {
        const result = getInkPavilionAttackCoverage([{ ...placement, skillId }], roster, view, operatorId, byOperator)
        assert.deepEqual(result, normal)
      }
    }
  }
})

test('範囲指定がない新規スキルは通常範囲を継承し、通常範囲も不明なら表示しない', () => {
  const entry = { skillId: 'new-skill', raw: {} }
  for (const operatorId of ['exusiai', 'unknown']) {
    const placement = { ...exusiai, operatorId, skillId: entry.skillId }
    const result = getInkPavilionAttackCoverage([placement], operators, 'selected', operatorId,
      new Map([[operatorId, [entry]]]))
    assert.deepEqual(result, getInkPavilionAttackCoverage([{ ...exusiai, operatorId }], operators, 'selected', operatorId))
  }
})

test('未所持・他オペレーターのスキル・不明な定義は通常範囲で補わない', () => {
  for (const skillId of ['unknown', 'unknown-template', 'skchr_surtr_3']) {
    const mixed = [{ ...exusiai, skillId }, surtr]
    const { counts, selectedRange, unavailable } = getInkPavilionAttackCoverage(mixed, skillOperators, 'all', 'exusiai', skills)
    assert.equal(unavailable, 1)
    assert.equal(selectedRange, null)
    assert.equal(counts.flat().reduce((sum, n) => sum + n, 0), 2)
    assert.equal(getInkPavilionAttackCoverage(mixed, skillOperators, 'selected', 'surtr', skills).unavailable, 0)
  }
})

test('不正な延長量・別起点・攻撃停止・可変射程は通常範囲で代用しない', () => {
  for (const entry of [
    skill('skchr_otter_2', 'x-4'), skill('negative', null, -1), skill('fraction', null, 0.25),
    skill('skchr_closur_3'), skill('skcom_assist_cost[2]'), skill('skchr_chyue_3'), skill('skchr_marcil_2'),
  ]) {
    const result = getInkPavilionAttackCoverage([{ ...surtr, skillId: entry.skillId }], operators, 'all', null,
      new Map([['surtr', [entry]]]))
    assert.equal(result.unavailable, 1, entry.skillId)
  }
})

test('複数列の前方延長と前方無限の直線は、盤端で切り取る前に向きを反映する', () => {
  const entries = new Map([['medic', operator('3-3')], ['sniper', operator('3-9')]])
  const choices = new Map([['medic', [skill('skcom_range_extend', null, 2)]],
    ['sniper', [skill('skchr_fartth_3')]]])
  const medic = { operatorId: 'medic', skillId: 'skcom_range_extend', direction: 'left', row: 3, col: 9 } as const
  const sniper = { operatorId: 'sniper', skillId: 'skchr_fartth_3', direction: 'up', row: 5, col: 3 } as const
  const result = getInkPavilionAttackCoverage([medic, sniper], entries, 'all', 'medic', choices)
  assert.deepEqual(result.selectedRange, { normalCount: 12, count: 18, sameAsNormal: false })
  for (const row of [2, 3, 4]) assert.deepEqual(result.counts[row].slice(4, 10), [1, 1, 1, 1, 1, 1])
  assert.deepEqual(result.counts.map(row => row[3]), [1, 1, 1, 1, 1, 1, 0, 0])
})
