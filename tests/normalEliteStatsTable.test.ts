import assert from 'node:assert/strict'
import test from 'node:test'
import { ENEMY_STAT_METRICS } from '../src/lib/enemyStatMetrics.ts'
import { buildNormalEliteStats } from '../src/lib/normalEliteStats.ts'
import {
  buildNormalEliteStatsTable, DEFAULT_NORMAL_ELITE_SELECTION, NORMAL_ELITE_STATISTICS, type NormalEliteV1Selection,
} from '../src/lib/normalEliteStatsTable.ts'
import type { EnemyRecord } from '../src/types/enemy.ts'

const stats = buildNormalEliteStats([
  { id: 'a', levelType: 'NORMAL', stats: { defense: 100, magicResistance: 0, baseAttackTime: 2, attack: 21.04 } },
  { id: 'b', levelType: 'ELITE', stats: { defense: 1500, magicResistance: 0, baseAttackTime: 1.7, attack: 21.06, massLevel: 3 } },
] as EnemyRecord[], {
  schemaVersion: 1, generatedAt: '', sourceGeneratedAt: null,
  summary: { mapCount: 1, missingMapCount: 0, spawnMapCount: 1, spawnExcludedMapCount: 0 },
  enemies: { a: { mapCount: 1, spawnCount: 2 }, b: { mapCount: 1, spawnCount: 1 } },
}, 'SPAWNS')

test('v1 list can be reproduced and matches the current metric table, including units, signs and missing values', () => {
  const selection: NormalEliteV1Selection = { scope: 'main', unit: 'SPAWNS', metric: 'defense', mode: 'list', statistic: 'median' }
  const { table } = buildNormalEliteStatsTable(stats, selection)
  assert.equal(table.columns.length, 4)
  assert.equal(table.rows.length, 7)
  assert.deepEqual(table.rows[2], ['防御力', '100', '1,500', '+1,400'])
  assert.deepEqual(table.rows[3], ['術耐性', '0', '0', '0'])
  assert.deepEqual(table.rows[5], ['攻撃間隔（秒）', '2', '1.7', '−0.3'])
  assert.deepEqual(table.rows[6], ['重量', '—', '3', '—'])
  const initialDetail = buildNormalEliteStatsTable(stats, DEFAULT_NORMAL_ELITE_SELECTION)
  assert.equal(DEFAULT_NORMAL_ELITE_SELECTION.metric, 'defense')
  assert.deepEqual(initialDetail.table.rows[5], ['中央値', '100', '1,500', '+1,400'])
  const detail = buildNormalEliteStatsTable(stats, { ...DEFAULT_NORMAL_ELITE_SELECTION, mode: 'table', metric: 'baseAttackTime' })
  assert.equal(detail.table.rows.length, 8)
  assert.deepEqual(detail.table.rows[0], ['有効件数（回）', '2', '1', '−1'])
  assert.deepEqual(detail.table.rows[5], ['中央値（秒）', '2', '1.7', '−0.3'])
  assert.equal(NORMAL_ELITE_STATISTICS.length, 8)
  for (const [statistic, label] of NORMAL_ELITE_STATISTICS) {
    const list = buildNormalEliteStatsTable(stats, { ...selection, statistic })
    assert.deepEqual(list.table.rows.map(row => row[0]),
      ENEMY_STAT_METRICS.map(metric => statistic === 'count' ? metric.label : metric.axisLabel))
    assert.deepEqual(list.table.rows[5].slice(1), detail.table.rows.find(row => row[0].startsWith(label))?.slice(1))
  }
})

test('difference uses raw means, even when the displayed means round in opposite directions', () => {
  const { table } = buildNormalEliteStatsTable(stats, { ...DEFAULT_NORMAL_ELITE_SELECTION, mode: 'table', metric: 'attack' })
  assert.deepEqual(table.rows[1], ['平均値', '21', '21.1', '0'])
})
