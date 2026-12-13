import assert from 'node:assert/strict'
import { test } from 'node:test'
import { summarizeSkillDamageRateHistogram } from '../src/lib/skillDamageRateHistogram.ts'

test('差率の分布は境界を下限側に含め、同値・範囲外・算出対象外を別に数える', () => {
  const result = summarizeSkillDamageRateHistogram([
    -0.600001, -0.6, -0.55, -0.050001, -0.05, -Number.EPSILON,
    -0, 0, Number.EPSILON, 0.05, 0.299999, 0.3, 0.300001, null, NaN, Infinity,
  ])

  assert.equal(result.skillCount, 16)
  assert.equal(result.bins.length, 18)
  assert.deepEqual(result.bins.filter(bin => bin.count > 0), [
    { lower: -60, upper: -55, count: 1 },
    { lower: -55, upper: -50, count: 1 },
    { lower: -10, upper: -5, count: 1 },
    { lower: -5, upper: 0, count: 2 },
    { lower: 0, upper: 5, count: 1 },
    { lower: 5, upper: 10, count: 1 },
    { lower: 25, upper: 30, count: 1 },
  ])
  assert.deepEqual([result.ties, result.below, result.above, result.unavailable], [2, 1, 2, 3])
  assert.equal(result.bins.reduce((sum, bin) => sum + bin.count, 0)
    + result.ties + result.below + result.above + result.unavailable, result.skillCount)
})
