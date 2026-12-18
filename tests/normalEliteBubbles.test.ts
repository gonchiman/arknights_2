import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { createEnemyAggregationClient, getEnemyMainStoryScope } from '../src/lib/enemyAggregationData.ts'
import type { EnemyHistogramCounts } from '../src/lib/enemyHistogramCounts.ts'
import { buildBubbleCorrelations } from '../src/lib/normalEliteBubbleCorrelation.ts'
import {
  BUBBLES_VERSION, bubbleMaxDefense, bubbleRadius, buildBubbleData, buildBubblePanels, isBubbleData, isBubbleSelection, type BubbleData,
} from '../src/lib/normalEliteBubbles.ts'
import { getConversion } from '../src/lib/normalEliteConversion.ts'
import { NORMAL_ELITE_AGGREGATION_VERSION, type NormalEliteUnit } from '../src/lib/normalEliteStats.ts'
import { initialPageDefaults } from '../src/lib/initialPageDefaults.ts'
import { isPageDefaults } from '../src/lib/pageDefaults.ts'
import type { EnemyRecord } from '../src/types/enemy.ts'

async function mainStoryBubbles(unit: NormalEliteUnit = 'SPAWNS') {
  assert.equal(BUBBLES_VERSION, 'v4')
  assert.equal(NORMAL_ELITE_AGGREGATION_VERSION, 'v12')
  const folder = new URL('../public/data/enemy-aggregation/', import.meta.url)
  const client = createEnemyAggregationClient({ fetch: async input =>
    new Response(await readFile(new URL(String(input).split('/').at(-1)!, folder))) })
  const { versions } = await client.loadIndex()
  const version = versions.find(({ id }) => id === NORMAL_ELITE_AGGREGATION_VERSION)
  assert.ok(version)
  const main = getEnemyMainStoryScope(await client.loadVersion(version))
  assert.ok(main.spawnCountsAvailable)
  const data = buildBubbleData(main.rows, main.counts, unit)
  assert.ok(data)
  return data
}

test('v4 retains the v2 and v3 main story spawn counts and the all-enemy reference', async () => {
  const data = await mainStoryBubbles()
  assert.equal(data.reference.count, 11409)
  assert.ok(isPageDefaults(initialPageDefaults, data), '配布する初期値は現在の集計版で表示できる')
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

test('合算は選んだ区分の出現回数を座標ごとに足し、全7通りで表示範囲外の出現も分母に含める', async () => {
  const data = await mainStoryBubbles()
  const focus = { defense: 120, resistance: 50 }
  for (const [groups, name, total, pairs, focused, below501] of [
    [['normal'], '通常敵', 9653, 66, 54, 9437],
    [['elite'], 'エリート', 1717, 73, 10, 930],
    [['boss'], 'ボス', 39, 26, 3, 21],
    [['elite', 'normal'], '通常敵＋エリート', 11370, 121, 64, 10367],
    [['boss', 'normal'], '通常敵＋ボス', 9692, 84, 57, 9458],
    [['elite', 'boss'], 'エリート＋ボス', 1756, 92, 13, 951],
    [['normal', 'elite', 'boss'], '全敵', 11409, 136, 67, 10388],
  ] as const) {
    const selection = { mode: 'combined', groups, focus, limit: 'all' } as const
    const panels = buildBubblePanels(data, selection)
    assert.equal(panels.length, 1)
    const [panel] = panels
    assert.equal(panel.name, name)
    assert.equal(panel.total, total)
    assert.equal(panel.shown, total)
    assert.equal(panel.points.length, pairs)
    assert.deepEqual(panel.focused, { ...focus, count: focused })
    const [limited] = buildBubblePanels(data, { ...selection, limit: 500 })
    assert.equal(limited.shown, below501)
    assert.equal(limited.total, total)
    assert.deepEqual(limited.focused, panel.focused)
    assert.ok(limited.points.every(p => p.defense <= 500 && p.count > 0))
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
  const types = buildBubbleData(rows, counts, 'TYPES')
  assert.ok(types)
  assert.equal(types.reference.count, 7)
  assert.deepEqual(types.points, data.points.map(point => point.normal === 4 ? { ...point, normal: 2 } : point))
  assert.equal(buildBubbleData([a, enemy('c', 'ELITE', 100, 10)], counts), null)
  assert.equal(buildBubbleData(rows.filter(row => row.levelType !== 'ELITE'), counts), null)
  assert.equal(buildBubbleData(rows.filter(row => row.levelType !== 'BOSS'), counts), null)
})

test('種類数は防御力・術耐性が共通の敵もIDごとに数え、全敵の種類数で換算する', async () => {
  const types = await mainStoryBubbles('TYPES')
  assert.equal(types.reference.count, 272)
  assert.equal(types.points.length, 136)
  const selection = { limit: 500, unit: 'TYPES', focus: { defense: 100, resistance: 10 } } as const
  assert.ok(isBubbleSelection(selection, types))
  assert.equal(isBubbleSelection({ ...selection, unit: 'MAPS' }, types), false)
  const panels = buildBubblePanels(types, selection)
  assert.deepEqual(panels.map(p => [p.group, p.total, p.shown, p.focused?.count]), [
    ['normal', 131, 126, 2], ['elite', 112, 59, 0], ['boss', 29, 14, 0],
  ])
})

test('相関係数は区分別と合算を両方の単位で再計算し、全範囲と表示範囲を比較する', async () => {
  const [spawns, types] = await Promise.all([mainStoryBubbles(), mainStoryBubbles('TYPES')])
  const selection = { groups: ['elite', 'normal'], limit: 500, focus: null } as const
  const results = buildBubbleCorrelations(spawns, types, selection)
  assert.deepEqual(results.map(s => s.limit), ['all', 500])
  assert.deepEqual(results.map(s => s.rows.map(row =>
    [row.group, row.spawns, row.types, row.spawnR?.toFixed(3), row.typeR?.toFixed(3)])), [
    [
      ['normal', 9653, 131, '0.418', '0.386'],
      ['elite', 1717, 112, '0.284', '0.178'],
      ['combined', 11370, 243, '0.446', '0.354'],
    ],
    [
      ['normal', 9437, 126, '0.222', '0.185'],
      ['elite', 930, 59, '0.365', '0.397'],
      ['combined', 10367, 185, '0.320', '0.342'],
    ],
  ])
  const all = buildBubbleCorrelations(spawns, types, {
    ...selection, limit: 'all', unit: 'TYPES', mode: 'combined', focus: { defense: 100, resistance: 10 },
  })
  assert.deepEqual(all, [results[0]])
  const [full, limited] = buildBubbleCorrelations(spawns, types, { groups: ['boss'], limit: 2000, focus: null })
  assert.equal(full.rows.length, 1)
  assert.equal(full.rows[0].spawnR?.toFixed(3), '0.614')
  assert.equal(limited.rows.length, 1)
  assert.equal(limited.rows[0].typeR?.toFixed(3), '-0.415')
})

const data: BubbleData = {
  points: [
    { defense: 500, resistance: 0, normal: 4, elite: 1, boss: 0 },
    { defense: 4501, resistance: 100, normal: 0, elite: 5, boss: 1 },
  ],
  reference: { count: 11, defenseMean: 2200, defenseSd: 1500, resistanceMean: 50, resistanceSd: 40 },
}

test('相関を定義できない区分・範囲でも件数を残す', () => {
  const [, limited] = buildBubbleCorrelations(data, data, { limit: 500, focus: null })
  assert.deepEqual(limited.rows.map(row => [row.group, row.spawns, row.spawnR, row.typeR]), [
    ['normal', 4, null, null], ['elite', 1, null, null], ['boss', 0, null, null], ['combined', 5, null, null],
  ])
})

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
