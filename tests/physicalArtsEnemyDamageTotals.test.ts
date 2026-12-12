import assert from 'node:assert/strict'
import test from 'node:test'
import { summarizeEnemyDamageTotals } from '../src/lib/physicalArtsEnemyDamageTotals.ts'

function pairsFor(...weights: number[]) {
  return weights.map((spawnCount, index) => ({ defense: index * 100, resistance: 0, spawnCount }))
}

test('優勢な出現回数と合計ダメージで上回る属性が異なっていても、それぞれを集計する', () => {
  assert.deepEqual(summarizeEnemyDamageTotals(pairsFor(8, 2), [
    { physical: 100, arts: 90 },
    { physical: 100, arts: 200 },
  ]), {
    physical: 1000,
    arts: 1120,
    votes: { physicalWins: 8, artsWins: 2, ties: 0, count: 10 },
  })
})

test('一方が欠損した敵の出現を両属性から除き、両方の値が比較できる0ダメージを含める', () => {
  assert.deepEqual(summarizeEnemyDamageTotals(pairsFor(3, 5, 2, 0), [
    { physical: null, arts: 20 },
    { physical: 0, arts: 0 },
    { physical: 0, arts: 10 },
    { physical: 100, arts: 0 },
  ]), {
    physical: 0,
    arts: 20,
    votes: { physicalWins: 0, artsWins: 2, ties: 5, count: 7 },
  })
  assert.equal(summarizeEnemyDamageTotals(pairsFor(3), [{ physical: 10, arts: null }]), null)
})
