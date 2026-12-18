import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { createEnemyAggregationClient, getEnemyMainStoryScope } from '../src/lib/enemyAggregationData.ts'
import type { EnemyHistogramCounts } from '../src/lib/enemyHistogramCounts.ts'
import {
  BUBBLES_VERSION, bubbleMaxDefense, bubbleRadius, buildBubbleData, isBubbleData, isBubbleSelection, type BubbleData,
} from '../src/lib/normalEliteBubbles.ts'
import { getConversion } from '../src/lib/normalEliteConversion.ts'
import { NORMAL_ELITE_AGGREGATION_VERSION } from '../src/lib/normalEliteStats.ts'
import type { EnemyRecord } from '../src/types/enemy.ts'

test('v2 adds bosses to the v12 main story without changing v1 counts or the all-enemy reference', async () => {
  assert.equal(BUBBLES_VERSION, 'v2')
  assert.equal(NORMAL_ELITE_AGGREGATION_VERSION, 'v12')
  const folder = new URL('../public/data/enemy-aggregation/', import.meta.url)
  const client = createEnemyAggregationClient({ fetch: async input =>
    new Response(await readFile(new URL(String(input).split('/').at(-1)!, folder))) })
  const { versions } = await client.loadIndex()
  const version = versions.find(({ id }) => id === NORMAL_ELITE_AGGREGATION_VERSION)
  assert.ok(version)
  const main = getEnemyMainStoryScope(await client.loadVersion(version))
  assert.ok(main.spawnCountsAvailable)
  const data = buildBubbleData(main.rows, main.counts)
  assert.ok(data)
  assert.equal(data.reference.count, 11409)
  assert.equal(getConversion(data.reference, 40).defense.toFixed(2), '651.68')
  assert.deepEqual(data.points.find(p => p.defense === 100 && p.resistance === 10),
    { defense: 100, resistance: 10, normal: 281, elite: 0, boss: 0 })
  assert.deepEqual(data.points.find(p => p.defense === 120 && p.resistance === 50),
    { defense: 120, resistance: 50, normal: 54, elite: 10, boss: 3 })
  const focus = { defense: 3000, resistance: 90 }
  assert.deepEqual(data.points.find(p => p.defense === focus.defense && p.resistance === focus.resistance),
    { ...focus, normal: 0, elite: 0, boss: 3 })
  assert.ok(isBubbleSelection({ limit: 'all', focus }, data))
  assert.equal(isBubbleSelection({ limit: 2000, focus }, data), false)
  for (const [limit, cap, pairs, v1Pairs, bossPairs, normal, elite, boss] of [
    [500, 500, 86, 81, 14, 9437, 930, 21],
    [2000, 2000, 131, 118, 23, 9592, 1670, 33],
    ['all', 4000, 136, 121, 26, 9653, 1717, 39],
  ] as const) {
    assert.equal(bubbleMaxDefense(data, limit), cap)
    const visible = data.points.filter(point => point.defense <= cap)
    assert.equal(visible.length, pairs)
    assert.equal(visible.filter(p => p.normal || p.elite).length, v1Pairs)
    assert.equal(visible.filter(p => p.boss).length, bossPairs)
    assert.equal(visible.reduce((sum, p) => sum + p.normal, 0), normal)
    assert.equal(visible.reduce((sum, p) => sum + p.elite, 0), elite)
    assert.equal(visible.reduce((sum, p) => sum + p.boss, 0), boss)
  }
})

test('counts each eligible ID once by exact coordinates and keeps unclassified IDs only in the reference', () => {
  const enemy = (id: string, levelType: EnemyRecord['levelType'], defense: number | null, magicResistance: number | null) =>
    ({ id, levelType, stats: { defense, magicResistance } }) as EnemyRecord
  const a = enemy('a', 'NORMAL', 100, 10)
  const rows = [
    a, a, enemy('b', 'NORMAL', 100, 10), enemy('c', 'ELITE', 100, 10),
    enemy('d', 'NORMAL', 0, 0), enemy('e', 'ELITE', 50, 10), enemy('boss', 'BOSS', 3000, 90),
    enemy('zero', 'NORMAL', 200, 25), enemy('noDef', 'ELITE', null, 10), enemy('noRes', 'NORMAL', 100, null),
    enemy('boss', 'BOSS', 3000, 90), enemy('other', 'UNKNOWN', 100, 10),
  ]
  const counts: EnemyHistogramCounts = {
    schemaVersion: 1, generatedAt: '', sourceGeneratedAt: null,
    summary: { mapCount: 1, missingMapCount: 0, spawnMapCount: 1, spawnExcludedMapCount: 0 },
    enemies: Object.fromEntries(rows.map(({ id }) =>
      [id, { mapCount: 1, spawnCount: id === 'a' ? 3 : id === 'zero' ? 0 : 1 }])),
  }
  const data = buildBubbleData(rows, counts)
  assert.ok(data)
  assert.deepEqual(data.points, [
    { defense: 0, resistance: 0, normal: 1, elite: 0, boss: 0 },
    { defense: 50, resistance: 10, normal: 0, elite: 1, boss: 0 },
    { defense: 100, resistance: 10, normal: 4, elite: 1, boss: 0 },
    { defense: 3000, resistance: 90, normal: 0, elite: 0, boss: 1 },
  ])
  assert.equal(data.reference.count, 9)
  assert.equal(buildBubbleData([a, enemy('c', 'ELITE', 100, 10)], counts), null)
  assert.equal(buildBubbleData(rows.filter(row => row.levelType !== 'ELITE'), counts), null)
  assert.equal(buildBubbleData(rows.filter(row => row.levelType !== 'BOSS'), counts), null)
})

const data: BubbleData = {
  points: [
    { defense: 500, resistance: 0, normal: 4, elite: 1, boss: 0 },
    { defense: 4501, resistance: 100, normal: 0, elite: 5, boss: 1 },
  ],
  reference: { count: 11, defenseMean: 2200, defenseSd: 1500, resistanceMean: 50, resistanceSd: 40 },
}

test('bubble areas scale exactly with shares, including zero and rare spawns', () => {
  assert.equal(bubbleRadius(0, 12), 0)
  assert.equal(bubbleRadius(0.1, 12), 12)
  for (const share of [1 / 9653, 0.01, 0.05, 0.4, 1]) {
    assert.ok(Math.abs((bubbleRadius(share, 12) / 12) ** 2 - share / 0.1) < 1e-12)
  }
})

test('restored v2 points must be ordered, unique and within valid ranges with three positive totals', () => {
  assert.ok(isBubbleData(data))
  const [first, last] = data.points
  for (const points of [
    null, [], [null], [last], [last, first], [first, first], [{ ...first, elite: 0 }],
    data.points.map(({ defense, resistance, normal, elite }) => ({ defense, resistance, normal, elite })),
    [first, { ...last, boss: 0 }],
    ...[
      { defense: -1 }, { defense: Infinity }, { defense: Number.MAX_VALUE }, { resistance: -1 },
      { resistance: 101 }, { resistance: NaN }, { normal: -1 }, { normal: 0, elite: 0 },
      { normal: '4' }, { normal: Number.MAX_VALUE, elite: Number.MAX_VALUE }, { elite: Infinity },
      { boss: -1 }, { boss: 1 }, { boss: NaN }, { boss: Infinity }, { boss: '0' }, { boss: undefined },
    ].map(patch => [{ ...first, ...patch }, last]),
  ]) assert.equal(isBubbleData({ ...data, points }), false)
  for (const patch of [{ count: 9 }, { count: Infinity }, { defenseSd: 0 }, { resistanceSd: NaN }]) {
    assert.equal(isBubbleData({ ...data, reference: { ...data.reference, ...patch } }), false)
  }
  assert.equal(isBubbleData(null), false)
})

test('a restored focus must match a visible pair, including the upper boundary', () => {
  assert.equal(bubbleMaxDefense(data, 'all'), 5000)
  for (const limit of [500, 2000, 'all']) {
    assert.ok(isBubbleSelection({ limit, focus: null }, data))
    assert.ok(isBubbleSelection({ limit, focus: { defense: 500, resistance: 0 } }, data))
  }
  const focus = { defense: 4501, resistance: 100 }
  assert.ok(isBubbleSelection({ limit: 'all', focus }, data))
  for (const choice of [
    null, {}, { limit: 500 }, { limit: 2000, focus }, { limit: 5000, focus }, { limit: '500', focus: null },
    { limit: 'all', focus: { defense: 500, resistance: 100 } }, { limit: 'all', focus: { defense: '4501', resistance: 100 } },
  ]) assert.equal(isBubbleSelection(choice, data), false)
})
