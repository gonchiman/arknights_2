import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { createEnemyAggregationClient, getEnemyMainStoryScope } from '../src/lib/enemyAggregationData.ts'
import type { EnemyHistogramCounts } from '../src/lib/enemyHistogramCounts.ts'
import { ENEMY_STAT_METRICS } from '../src/lib/enemyStatMetrics.ts'
import {
  buildNormalEliteStats, NORMAL_ELITE_AGGREGATION_VERSION, NORMAL_ELITE_METRICS, NORMAL_ELITE_STATS_VERSION,
} from '../src/lib/normalEliteStats.ts'
import type { EnemyRecord } from '../src/types/enemy.ts'

test('keeps each spawned ID once and weights valid observations by the selected unit', () => {
  const enemy = (id: string, levelType: EnemyRecord['levelType'], defense: number | null, magicResistance: number | null) =>
    ({ id, levelType, stats: { defense, magicResistance, attack: id === 'a' ? 0 : null } }) as EnemyRecord
  const a = enemy('a', 'NORMAL', 0, 0)
  const rows = [
    a, a, enemy('b', 'NORMAL', 20, 10), enemy('elite', 'ELITE', 100, 50),
    enemy('noDef', 'NORMAL', null, 0), enemy('noRes', 'ELITE', 200, null),
    enemy('zero', 'NORMAL', 30, 10), enemy('outside', 'ELITE', 10, 0),
    enemy('boss', 'BOSS', 200, 100), enemy('other', 'UNKNOWN', 50, 10),
  ]
  const counts: EnemyHistogramCounts = {
    schemaVersion: 1, generatedAt: '', sourceGeneratedAt: null,
    summary: { mapCount: 1, missingMapCount: 0, spawnMapCount: 1, spawnExcludedMapCount: 0 },
    enemies: Object.fromEntries(rows.filter(({ id }) => id !== 'outside')
      .map(({ id }) => [id, { mapCount: 1, spawnCount: id === 'a' ? 3 : id === 'zero' ? 0 : 1 }])),
  }
  const { normal, elite } = buildNormalEliteStats(rows, counts, 'SPAWNS')
  assert.equal(normal.total, 4)
  assert.deepEqual(normal.metrics.defense, {
    count: 4, mean: 5, standardDeviation: Math.sqrt(75),
    minimum: 0, firstQuartile: 0, median: 0, thirdQuartile: 5, maximum: 20,
  })
  assert.equal(normal.metrics.attack.count, 3)
  assert.equal(normal.metrics.attack.mean, 0)
  assert.equal(elite.total, 1)
  assert.equal(elite.metrics.attack.count, 0)
  assert.equal(elite.metrics.attack.mean, null)
  assert.equal(elite.metrics.defense.standardDeviation, 0)

  const types = buildNormalEliteStats(rows, counts, 'TYPES')
  assert.deepEqual([types.normal.total, types.elite.total], [2, 1])
  assert.deepEqual(types.normal.metrics.defense, {
    count: 2, mean: 10, standardDeviation: 10,
    minimum: 0, firstQuartile: 5, median: 10, thirdQuartile: 15, maximum: 20,
  })
  assert.equal(types.normal.metrics.attack.count, 1)
})

test('v1 reproduces normal and elite statistics from both scopes of the archived v12 data', async () => {
  assert.equal(NORMAL_ELITE_STATS_VERSION, 'v1')
  assert.equal(NORMAL_ELITE_AGGREGATION_VERSION, 'v12')
  assert.equal(NORMAL_ELITE_METRICS, ENEMY_STAT_METRICS)
  const folder = new URL('../public/data/enemy-aggregation/', import.meta.url)
  const client = createEnemyAggregationClient({ fetch: async input =>
    new Response(await readFile(new URL(String(input).split('/').at(-1)!, folder))) })
  const { versions } = await client.loadIndex()
  const version = versions.find(({ id }) => id === NORMAL_ELITE_AGGREGATION_VERSION)
  assert.ok(version)
  const all = await client.loadVersion(version)
  const main = getEnemyMainStoryScope(all)
  assert.ok(main.spawnCountsAvailable)

  for (const [scope, unit, totals, defense, resistance, normalWeightCount] of [
    [main, 'SPAWNS', [9653, 1717], [100, 500], [20, 35], 9642],
    [main, 'TYPES', [131, 112], [150, 500], [20, 30], 130],
    [all, 'SPAWNS', [52719, 10469], [100, 550], [10, 30], 52515],
    [all, 'TYPES', [555, 523], [150, 550], [20, 30], 548],
  ] as const) {
    const { normal, elite } = buildNormalEliteStats(scope.rows, scope.counts, unit)
    assert.deepEqual([normal.total, elite.total], totals)
    assert.deepEqual([normal.metrics.defense.median, elite.metrics.defense.median], defense)
    assert.deepEqual([normal.metrics.magicResistance.median, elite.metrics.magicResistance.median], resistance)
    assert.equal(normal.metrics.massLevel.count, normalWeightCount)
  }
})
