import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { createEnemyAggregationClient, getEnemyMainStoryScope } from '../src/lib/enemyAggregationData.ts'
import { buildEnemyHistogramObservations, type EnemyHistogramCounts } from '../src/lib/enemyHistogramCounts.ts'
import { calculateWeightedHistogram } from '../src/lib/enemyWeightedHistogram.ts'
import { buildNormalEliteStats, NORMAL_ELITE_AGGREGATION_VERSION } from '../src/lib/normalEliteStats.ts'
import {
  buildStandardizedRows, formatRaw, formatZ, STANDARDIZED_STATS_VERSION,
} from '../src/lib/normalEliteStandardized.ts'
import type { EnemyRecord } from '../src/types/enemy.ts'

function close(actual: number | null, expected: number) {
  assert.ok(actual !== null && Math.abs(actual - expected) < 1e-10, `${actual} vs ${expected}`)
}

test('v1 uses a single weighted v12 reference for each metric and both statistics', async () => {
  assert.equal(STANDARDIZED_STATS_VERSION, 'v1')
  assert.equal(NORMAL_ELITE_AGGREGATION_VERSION, 'v12')
  const folder = new URL('../public/data/enemy-aggregation/', import.meta.url)
  const client = createEnemyAggregationClient({ fetch: async input =>
    new Response(await readFile(new URL(String(input).split('/').at(-1)!, folder))) })
  const { versions } = await client.loadIndex()
  const version = versions.find(({ id }) => id === NORMAL_ELITE_AGGREGATION_VERSION)
  assert.ok(version)
  const all = await client.loadVersion(version)
  const main = getEnemyMainStoryScope(all)
  assert.ok(main.spawnCountsAvailable)
  for (const [scope, unit, totals, means, medians] of [
    [main, 'SPAWNS', [9653, 1717], ['+1.58', '+1.08', '+0.78'], ['+1.33', '+0.94', '+0.78']],
    [main, 'TYPES', [131, 112], ['+0.94', '+0.81', '+0.54'], ['+0.57', '+0.71', '+0.48']],
    [all, 'SPAWNS', [52719, 10469], ['+1.51', '+1.19', '+0.74'], ['+1.11', '+1.00', '+1.02']],
    [all, 'TYPES', [555, 523], ['+0.98', '+0.80', '+0.45'], ['+0.78', '+0.72', '+0.46']],
  ] as const) {
    const stats = buildNormalEliteStats(scope.rows, scope.counts, unit)
    // Recompute on the ungrouped source to check the combination of summary statistics.
    const eligible = scope.rows.filter(({ id, stats, levelType }) =>
      (levelType === 'NORMAL' || levelType === 'ELITE') && scope.counts.enemies[id]?.spawnCount > 0
      && Number.isFinite(stats.defense) && Number.isFinite(stats.magicResistance))
    for (const statistic of ['mean', 'median'] as const) {
      const rows = buildStandardizedRows(stats, statistic)
      assert.deepEqual(rows.map(row => row.label), ['HP', '防御力', '術耐性'])
      assert.deepEqual(rows.map(row => formatZ(row.difference)), statistic === 'mean' ? means : medians)
      for (const row of rows) {
        const { key, normalRaw, eliteRaw } = row
        assert.deepEqual([row.normalCount, row.eliteCount], totals)
        assert.equal(normalRaw, stats.normal.metrics[key][statistic])
        assert.equal(eliteRaw, stats.elite.metrics[key][statistic])
        const { mean, standardDeviation } = calculateWeightedHistogram(
          buildEnemyHistogramObservations(eligible, enemy => enemy.stats[key], unit, scope.counts),
        )
        assert.ok(mean !== null && standardDeviation !== null && normalRaw !== null && eliteRaw !== null)
        close(row.normalZ, (normalRaw - mean) / standardDeviation)
        close(row.eliteZ, (eliteRaw - mean) / standardDeviation)
        close(row.difference, (eliteRaw - normalRaw) / standardDeviation)
      }
    }
  }
})

test('counts only valid HP values, retains raw values and omits undefined comparisons', () => {
  const rows = [
    { id: 'a', levelType: 'NORMAL', stats: { maxHp: 20, defense: 10, magicResistance: 0 } },
    { id: 'b', levelType: 'NORMAL', stats: { maxHp: null, defense: 30, magicResistance: 0 } },
    { id: 'c', levelType: 'ELITE', stats: { maxHp: 10, defense: 50, magicResistance: 0 } },
  ] as EnemyRecord[]
  const counts: EnemyHistogramCounts = {
    schemaVersion: 1, generatedAt: '', sourceGeneratedAt: null,
    summary: { mapCount: 1, missingMapCount: 0, spawnMapCount: 1, spawnExcludedMapCount: 0 },
    enemies: Object.fromEntries(rows.map(({ id }) => [id, { mapCount: 1, spawnCount: id === 'a' ? 4 : 1 }])),
  }
  const stats = buildNormalEliteStats(rows, counts, 'SPAWNS')
  const [hp, defense, resistance] = buildStandardizedRows(stats, 'mean')
  assert.deepEqual([hp.normalCount, hp.eliteCount, defense.normalCount], [4, 1, 5])
  assert.deepEqual([hp.normalZ, hp.eliteZ, hp.difference], [0.5, -2, -2.5])
  assert.deepEqual([resistance.normalRaw, resistance.eliteRaw], [0, 0])
  assert.deepEqual([resistance.normalZ, resistance.eliteZ, resistance.difference], [null, null, null])
  const noElite = buildNormalEliteStats(rows.slice(0, 2), counts, 'SPAWNS')
  const single = buildStandardizedRows(noElite, 'median')[1]
  assert.deepEqual([single.normalRaw, single.eliteRaw, single.difference], [10, null, null])
  stats.normal.metrics.defense.standardDeviation = NaN
  assert.equal(buildStandardizedRows(stats, 'mean')[1].difference, null)
})

test('formatting shows signed Z scores without signs on rounded zero', () => {
  assert.deepEqual([1, -0.125, 0, -0.004, null, Infinity].map(formatZ),
    ['+1.00', '−0.13', '0.00', '0.00', '—', '—'])
  assert.deepEqual([12000, 3386.37, null].map(formatRaw), ['12,000', '3,386.4', '—'])
})
