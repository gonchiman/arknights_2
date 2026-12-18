import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { createEnemyAggregationClient, getEnemyMainStoryScope } from '../src/lib/enemyAggregationData.ts'
import type { EnemyHistogramCounts } from '../src/lib/enemyHistogramCounts.ts'
import {
  buildRankSpawnBins, isRankSpawnBins, isRankSpawnMetric, RANK_SPAWN_METRICS, RANK_SPAWNS_VERSION,
} from '../src/lib/normalEliteRankSpawns.ts'
import { NORMAL_ELITE_AGGREGATION_VERSION } from '../src/lib/normalEliteStats.ts'
import type { EnemyRecord } from '../src/types/enemy.ts'

const ratings = ['E', 'D', 'C', 'B', 'B+', 'A', 'A+', 'S', 'S+', 'SS']

test('v1 preserves all normal and elite spawn counts for both v12 main story distributions', async () => {
  assert.equal(RANK_SPAWNS_VERSION, 'v1')
  assert.equal(NORMAL_ELITE_AGGREGATION_VERSION, 'v12')
  assert.deepEqual(RANK_SPAWN_METRICS, [['defense', '防御力'], ['magicResistance', '術耐性']])
  const folder = new URL('../public/data/enemy-aggregation/', import.meta.url)
  const client = createEnemyAggregationClient({ fetch: async input =>
    new Response(await readFile(new URL(String(input).split('/').at(-1)!, folder))) })
  const { versions } = await client.loadIndex()
  const version = versions.find(({ id }) => id === NORMAL_ELITE_AGGREGATION_VERSION)
  assert.ok(version)
  const main = getEnemyMainStoryScope(await client.loadVersion(version))
  assert.ok(main.spawnCountsAvailable)

  for (const [metric, expected] of [
    ['defense', [
      [2953, 73], [4204, 147], [2214, 610], [117, 337], [0, 202],
      [0, 95], [104, 206], [0, 13], [61, 34], [0, 0],
    ]],
    ['magicResistance', [
      [3321, 228], [0, 0], [381, 102], [3288, 233], [1504, 479],
      [910, 512], [186, 116], [0, 0], [63, 47], [0, 0],
    ]],
  ] as const) {
    const bins = buildRankSpawnBins(main.rows, main.counts, metric)
    assert.ok(isRankSpawnBins(bins, metric))
    assert.deepEqual(bins.map(bin => bin.rating), ratings)
    assert.deepEqual(bins.map(bin => [bin.normal, bin.elite]), expected)
    assert.equal(bins.reduce((sum, bin) => sum + bin.normal, 0), 9653)
    assert.equal(bins.reduce((sum, bin) => sum + bin.elite, 0), 1717)
  }
})

test('counts each eligible ID once, keeps zero-valued stats and respects rating boundaries', () => {
  const enemy = (id: string, levelType: EnemyRecord['levelType'], defense: number | null, magicResistance: number | null) =>
    ({ id, levelType, stats: { defense, magicResistance } }) as EnemyRecord
  const a = enemy('a', 'NORMAL', 100, 0)
  const rows = [
    a, a, enemy('b', 'ELITE', 199, 10), enemy('c', 'NORMAL', 5000, 90), enemy('d', 'ELITE', 5001, 91),
    enemy('zero', 'NORMAL', 200, 10), enemy('outside', 'ELITE', 300, 20),
    enemy('noDef', 'ELITE', null, 50), enemy('noRes', 'NORMAL', 0, null),
    enemy('boss', 'BOSS', 800, 40), enemy('other', 'UNKNOWN', 10, 30),
  ]
  const counts: EnemyHistogramCounts = {
    schemaVersion: 1, generatedAt: '', sourceGeneratedAt: null,
    summary: { mapCount: 1, missingMapCount: 0, spawnMapCount: 1, spawnExcludedMapCount: 0 },
    enemies: Object.fromEntries(rows.filter(({ id }) => id !== 'outside')
      .map(({ id }) => [id, { mapCount: 1, spawnCount: id === 'a' ? 3 : id === 'zero' ? 0 : 1 }])),
  }
  assert.deepEqual(buildRankSpawnBins(rows, counts, 'defense').filter(bin => bin.normal || bin.elite), [
    { rating: 'D', normal: 3, elite: 1 },
    { rating: 'S+', normal: 1, elite: 0 },
    { rating: 'SS', normal: 0, elite: 1 },
  ])
  assert.deepEqual(buildRankSpawnBins(rows, counts, 'magicResistance').filter(bin => bin.normal || bin.elite), [
    { rating: 'E', normal: 3, elite: 0 },
    { rating: 'C', normal: 0, elite: 1 },
    { rating: 'S+', normal: 1, elite: 0 },
    { rating: 'SS', normal: 0, elite: 1 },
  ])
  assert.deepEqual(buildRankSpawnBins([], counts, 'defense'), ratings.map(rating => ({ rating, normal: 0, elite: 0 })))
})

test('restored charts require a supported metric and ordered ratings with valid counts for both groups', () => {
  for (const [key] of RANK_SPAWN_METRICS) assert.ok(isRankSpawnMetric(key))
  for (const key of [null, 'maxHp', 'attack', '術耐性']) assert.equal(isRankSpawnMetric(key), false)
  const bins = ratings.map(rating => ({ rating, normal: 3, elite: 1 }))
  const [first, ...rest] = bins
  assert.ok(isRankSpawnBins(bins, 'defense'))
  for (const value of [
    null, [], rest, [null, ...rest], [rest[0], ...rest], [...bins].reverse(),
    bins.map(bin => ({ ...bin, normal: 0 })), bins.map(bin => ({ ...bin, elite: 0 })),
    ...[{ normal: -1 }, { normal: 0.5 }, { normal: Number.MAX_SAFE_INTEGER }, { elite: '1' },
      { elite: Infinity }, { elite: NaN }, { elite: undefined }].map(patch => [{ ...first, ...patch }, ...rest]),
  ]) assert.equal(isRankSpawnBins(value, 'defense'), false)
})
