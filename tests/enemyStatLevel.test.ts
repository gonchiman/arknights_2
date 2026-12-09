import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { createEnemyAggregationClient, getEnemyMainStoryScope } from '../src/lib/enemyAggregationData.ts'
import type { EnemyHistogramCounts } from '../src/lib/enemyHistogramCounts.ts'
import {
  buildEnemyStatLevels, ENEMY_STAT_LEVEL_AGGREGATION_VERSION, hasEnemyStatLevelStats,
} from '../src/lib/enemyStatLevel.ts'
import type { EnemyRecord } from '../src/types/enemy.ts'

test('reproduces the v12 paired-stat comparison in main story and overall', async () => {
  const folder = new URL('../public/data/enemy-aggregation/', import.meta.url)
  const client = createEnemyAggregationClient({ fetch: async input =>
    new Response(await readFile(new URL(String(input).split('/').at(-1)!, folder))) })
  const { versions } = await client.loadIndex()
  const version = versions.find(({ id }) => id === ENEMY_STAT_LEVEL_AGGREGATION_VERSION)
  assert.ok(version)
  const all = await client.loadVersion(version)
  const main = getEnemyMainStoryScope(all)
  assert.ok(main.spawnCountsAvailable)

  const samples = [
    { id: 'enemy_1006_shield', value: [800, 0], rating: ['B+', 'E'], main: [[10680, 187, 542], [0, 3549, 7860]], all: [[58635, 1060, 3700], [0, 20573, 42822]] },
    { id: 'enemy_1011_wizard', value: [50, 50], rating: ['E', 'A'], main: [[1588, 892, 8929], [9552, 1436, 421]], all: [[9860, 4525, 49010], [53361, 7163, 2871]] },
    { id: 'enemy_1007_slime', value: [0, 0], rating: ['E', 'E'], main: [[0, 1305, 10104], [0, 3549, 7860]], all: [[0, 9442, 53953], [0, 20573, 42822]] },
  ]
  for (const sample of samples) {
    const enemy = all.rows.find(({ id }) => id === sample.id)
    assert.ok(enemy)
    for (const [scope, total, expected] of [[main, 11409, sample.main], [all, 63395, sample.all]] as const) {
      const result = buildEnemyStatLevels(enemy, scope.rows, scope.counts)
      assert.ok(result)
      assert.equal(result.total, total)
      assert.deepEqual(result.rows.map(row => row.value), sample.value)
      assert.deepEqual(result.rows.map(row => row.rating), sample.rating)
      assert.deepEqual(result.rows.map(({ distribution }) => {
        assert.ok(distribution)
        return [distribution.lower, distribution.equal, distribution.higher]
      }), expected.map(counts => counts.map(count => ({ count, share: count / total }))))
    }
  }
})

const row = (id: string, defense: number | null, magicResistance: number | null) => ({
  id, stats: { defense, magicResistance }, ratings: { defense: 'E', resistance: 'E' },
}) as EnemyRecord

test('retains the valid selected metric and compares only with rows having both stats', () => {
  const selected = row('partial', null, 0)
  const reference = row('reference', 80, 0)
  const counts: EnemyHistogramCounts = {
    schemaVersion: 1, generatedAt: '', sourceGeneratedAt: null,
    summary: { mapCount: 1, missingMapCount: 0, spawnMapCount: 1, spawnExcludedMapCount: 0 },
    enemies: { partial: { mapCount: 1, spawnCount: 3 }, reference: { mapCount: 1, spawnCount: 2 } },
  }
  assert.ok(hasEnemyStatLevelStats(selected.stats))
  assert.deepEqual(buildEnemyStatLevels(selected, [selected, reference, reference], counts), {
    total: 2,
    rows: [
      { key: 'defense', label: '防御力', value: null, rating: null, distribution: null },
      {
        key: 'magicResistance', label: '術耐性', value: 0, rating: 'E',
        distribution: { lower: { count: 0, share: 0 }, equal: { count: 2, share: 1 }, higher: { count: 0, share: 0 } },
      },
    ],
  })
  assert.equal(buildEnemyStatLevels(selected, [selected], counts), null)
  assert.equal(buildEnemyStatLevels(row('missing', null, null), [reference], counts), null)
})
