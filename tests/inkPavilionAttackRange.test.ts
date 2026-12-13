import assert from 'node:assert/strict'
import test from 'node:test'
import { getInkPavilionAttackCoverage } from '../src/lib/inkPavilionAttackRange.ts'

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
