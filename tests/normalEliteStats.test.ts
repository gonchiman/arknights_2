import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { createEnemyAggregationClient, getEnemyMainStoryScope } from '../src/lib/enemyAggregationData.ts'
import type { EnemyHistogramCounts } from '../src/lib/enemyHistogramCounts.ts'
import { ENEMY_STAT_METRICS } from '../src/lib/enemyStatMetrics.ts'
import {
  normalEliteBoxplotDocuments, normalEliteBoxplotTitle, normalEliteBoxSeries, normalEliteOtherBoxSeries,
} from '../src/lib/normalEliteBoxplot.ts'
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
  assert.equal(normalEliteOtherBoxSeries({ normal, elite }, 'defense'), undefined)
  assert.equal(normal.total, 4)
  assert.deepEqual(normal.metrics.defense, {
    count: 4, mean: 5, standardDeviation: Math.sqrt(75),
    minimum: 0, firstQuartile: 0, median: 0, thirdQuartile: 5, maximum: 20,
  })
  assert.equal(normal.metrics.attack.count, 3)
  assert.equal(normal.metrics.attack.mean, 0)
  assert.equal(normal.boxes.attack?.median, 0)
  assert.equal(normal.boxes.defense?.upperWhisker, 0)
  assert.deepEqual(normal.boxes.defense?.outliers, [{ value: 20, count: 1 }])
  assert.equal(elite.total, 1)
  assert.equal(elite.metrics.attack.count, 0)
  assert.equal(elite.metrics.attack.mean, null)
  assert.equal(elite.boxes.attack, null)
  assert.equal(elite.metrics.defense.standardDeviation, 0)

  const types = buildNormalEliteStats(rows, counts, 'TYPES')
  assert.deepEqual([types.normal.total, types.elite.total], [2, 1])
  assert.deepEqual(types.normal.metrics.defense, {
    count: 2, mean: 10, standardDeviation: 10,
    minimum: 0, firstQuartile: 5, median: 10, thirdQuartile: 15, maximum: 20,
  })
  assert.equal(types.normal.metrics.attack.count, 1)
  assert.equal(types.normal.boxes.defense?.upperWhisker, 20)
  assert.deepEqual(types.normal.boxes.defense?.outliers, [])
})

test('v2 preserves v1 summaries and uses the same weighted data for box plots in both v12 scopes', async () => {
  assert.equal(NORMAL_ELITE_STATS_VERSION, 'v2')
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

  for (const [scope, unit, totals, defense, resistance, normalWeightCount, upperWhiskers, outlierCounts] of [
    [main, 'SPAWNS', [9653, 1717], [100, 500], [20, 35], 9642, [400, 1600], [282, 76]],
    [main, 'TYPES', [131, 112], [150, 500], [20, 30], 130, [400, 1600], [8, 3]],
    [all, 'SPAWNS', [52719, 10469], [100, 550], [10, 30], 52515, [400, 2000], [2278, 364]],
    [all, 'TYPES', [555, 523], [150, 550], [20, 30], 548, [460, 1600], [42, 20]],
  ] as const) {
    const { normal, elite } = buildNormalEliteStats(scope.rows, scope.counts, unit)
    const stats = { normal, elite }
    const document = {
      kind: 'normal-elite-boxplot', aggregationVersion: 'v12',
      title: normalEliteBoxplotTitle('防御力'), series: normalEliteBoxSeries(stats, 'defense'),
      selection: { metric: 'defense', scope: scope === main ? 'main' : 'all', unit, range: 'ALL' },
      conditions: [scope === main ? 'メインストーリー' : '全体', unit === 'SPAWNS' ? '出現回数' : '種類数', '全範囲'],
      footerConditions: ['集計版 v12', '分析版 v2', '防御力・術耐性がともに有効な敵'],
    } as const
    const batch = normalEliteBoxplotDocuments({ ...document, otherSeries: normalEliteOtherBoxSeries(stats, 'defense') })
    assert.deepEqual(batch, ENEMY_STAT_METRICS.map(({ key, axisLabel }) => ({
      ...document, title: `通常敵・エリート　${axisLabel}の箱ひげ図`, series: normalEliteBoxSeries(stats, key),
      selection: { ...document.selection, metric: key },
    })))
    assert.deepEqual([normal.total, elite.total], totals)
    assert.deepEqual([normal.metrics.defense.median, elite.metrics.defense.median], defense)
    assert.deepEqual([normal.metrics.magicResistance.median, elite.metrics.magicResistance.median], resistance)
    assert.equal(normal.metrics.massLevel.count, normalWeightCount)
    const defenseBoxes = [normal.boxes.defense, elite.boxes.defense]
    assert.deepEqual(defenseBoxes.map(box => box?.lowerWhisker), [0, 0])
    assert.deepEqual(defenseBoxes.map(box => box?.upperWhisker), upperWhiskers)
    assert.deepEqual(defenseBoxes.map(box => box?.outlierCount), outlierCounts)
    for (const group of [normal, elite]) {
      for (const { key } of ENEMY_STAT_METRICS) {
        const box = group.boxes[key]
        assert.ok(box)
        for (const field of ['minimum', 'firstQuartile', 'median', 'thirdQuartile', 'maximum', 'mean'] as const) {
          assert.equal(box[field], group.metrics[key][field])
        }
        assert.equal(box.outlierCount, box.outliers.reduce((sum, entry) => sum + entry.count, 0))
      }
    }
  }
})
