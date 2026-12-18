import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { createEnemyAggregationClient, getEnemyMainStoryScope } from '../src/lib/enemyAggregationData.ts'
import type { EnemyHistogramCounts } from '../src/lib/enemyHistogramCounts.ts'
import {
  buildConversionReference, buildOtherConversionReferences, CONVERSION_ENEMIES, CONVERSION_VERSION, conversionDocuments, conversionRows,
  formatConversionNumber, formatConversionZ, getConversion, isConversionReference, isConversionSelection,
} from '../src/lib/normalEliteConversion.ts'
import { NORMAL_ELITE_AGGREGATION_VERSION } from '../src/lib/normalEliteStats.ts'
import type { EnemyRecord } from '../src/types/enemy.ts'

test('v1 reproduces v12 counts and conversions for both scopes, both units and all four populations', async () => {
  assert.equal(CONVERSION_VERSION, 'v1')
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

  for (const [scope, unit, counts, defenses, scores] of [
    [main, 'SPAWNS', [11409, 11370, 9653, 1717], ['651.68', '648.17', '576.37', '788.99'], ['+0.957', '+0.965', '+1.146', '+0.292']],
    [main, 'TYPES', [272, 243, 131, 112], ['764.42', '714.33', '573.87', '802.84'], ['+0.497', '+0.640', '+0.900', '+0.373']],
    [all, 'SPAWNS', [63395, 63188, 52719, 10469], ['736.05', '733.94', '580.00', '968.07'], ['+1.063', '+1.071', '+1.296', '+0.395']],
    [all, 'TYPES', [1162, 1078, 555, 523], ['834.00', '820.08', '575.01', '951.01'], ['+0.587', '+0.677', '+0.948', '+0.443']],
  ] as const) {
    const results = CONVERSION_ENEMIES.map(([enemy]) => {
      const ref = buildConversionReference(scope.rows, scope.counts, unit, enemy)
      assert.ok(ref)
      const { defense, z, slope, intercept, zero } = getConversion(ref, 40)
      assert.ok(Math.abs(defense - (slope * 40 + intercept)) < 1e-10)
      assert.ok(Math.abs(getConversion(ref, zero).defense) < 1e-10)
      assert.equal(getConversion(ref, ref.resistanceMean).defense, ref.defenseMean)
      return { count: ref.count, defense: formatConversionNumber(defense), score: formatConversionZ(z) }
    })
    assert.deepEqual(results.map(row => row.count), counts)
    assert.deepEqual(results.map(row => row.defense), defenses)
    assert.deepEqual(results.map(row => row.score), scores)

    const reference = buildConversionReference(scope.rows, scope.counts, unit, 'normal')
    assert.ok(reference)
    const otherReferences = buildOtherConversionReferences(scope.rows, scope.counts, unit, 'normal')
    assert.ok(otherReferences)
    assert.deepEqual(Object.keys(otherReferences), ['all', 'both', 'elite'])
    for (const mode of ['chart', 'table'] as const) {
      const document = {
        kind: 'normal-elite-conversion', title: '防御力・術耐性のZスコア換算', analysisVersion: CONVERSION_VERSION,
        aggregationVersion: NORMAL_ELITE_AGGREGATION_VERSION, reference,
        selection: { mode, scope: scope === main ? 'main' : 'all', unit, enemy: 'normal', resistance: 37 },
        conditions: [scope === main ? 'メインストーリー' : '全体', unit === 'SPAWNS' ? '出現回数' : '種類数', '通常敵'],
      } as const
      const batch = conversionDocuments({ ...document, otherReferences })
      assert.deepEqual(batch, CONVERSION_ENEMIES.map(([enemy, label]) => ({
        ...document, selection: { ...document.selection, enemy },
        conditions: [document.conditions[0], document.conditions[1], label],
        reference: buildConversionReference(scope.rows, scope.counts, unit, enemy),
      })))
      assert.equal(document.selection.enemy, 'normal')
      assert.deepEqual(conversionDocuments(document), [document])
      assert.deepEqual(conversionDocuments({ ...document, otherReferences: { all: otherReferences.all } }), [document])
    }
  }

  const ref = buildConversionReference(main.rows, main.counts, 'SPAWNS', 'all')
  assert.ok(ref)
  const { defense, slope, intercept, zero } = getConversion(ref, 40)
  assert.equal(formatConversionNumber(slope, 4), '22.4941')
  assert.equal(formatConversionNumber(intercept), '−248.08')
  assert.equal(formatConversionNumber(zero), '11.03')
  assert.ok(Math.abs(defense - 651.6838717294263) < 1e-10)
})

test('both statistics use the same unique spawned IDs and population weights', () => {
  const row = (id: string, defense: number | null, magicResistance: number | null) =>
    ({ id, levelType: 'NORMAL', stats: { defense, magicResistance } }) as EnemyRecord
  const a = row('a', 0, 0)
  const b = row('b', 40, 20)
  const rows = [
    a, a, b, row('outside', 10, 5), row('noDef', null, 90), row('noRes', 120, null),
    row('badDef', Infinity, 7), row('badRes', 10, NaN), row('zero', 25, 2), row('badCount', 10, 2),
  ]
  const counts: EnemyHistogramCounts = {
    schemaVersion: 1, generatedAt: '', sourceGeneratedAt: null,
    summary: { mapCount: 1, missingMapCount: 0, spawnMapCount: 1, spawnExcludedMapCount: 0 },
    enemies: Object.fromEntries(rows.filter(({ id }) => id !== 'outside').map(({ id }) =>
      [id, { mapCount: 1, spawnCount: id === 'a' ? 3 : id === 'zero' ? 0 : id === 'badCount' ? Infinity : 1 }])),
  }
  assert.deepEqual(buildConversionReference(rows, counts, 'SPAWNS', 'normal'), {
    count: 4, defenseMean: 10, defenseSd: Math.sqrt(300), resistanceMean: 5, resistanceSd: Math.sqrt(75),
  })
  assert.deepEqual(buildConversionReference(rows, counts, 'TYPES', 'normal'), {
    count: 2, defenseMean: 20, defenseSd: 20, resistanceMean: 10, resistanceSd: 10,
  })
  assert.equal(buildConversionReference(rows, counts, 'TYPES', 'elite'), null)
  assert.equal(buildOtherConversionReferences(rows, counts, 'TYPES', 'normal'), undefined)
  assert.equal(buildConversionReference([a, row('b', 10, 0)], counts, 'SPAWNS', 'all'), null)
  assert.equal(buildConversionReference([a, row('b', 0, 10)], counts, 'SPAWNS', 'all'), null)
})

const reference = { count: 10, defenseMean: 100, defenseSd: 50, resistanceMean: 30, resistanceSd: 10 }

test('the table inserts one extra probe in order and preserves negative defense', () => {
  const rows = conversionRows(reference, 37)
  assert.deepEqual(rows.map(row => row.resistance), [0, 10, 20, 30, 37, 40, 50, 60, 70, 80, 90, 100])
  assert.equal(rows[0].defense, -50)
  assert.deepEqual(rows[4], { slope: 5, intercept: -50, zero: 10, defense: 135, resistance: 37, z: 0.7 })
  for (const value of [0, 40, 100]) assert.equal(conversionRows(reference, value).length, 11)
  assert.equal(formatConversionNumber(-1234.5), '−1,234.50')
  assert.equal(formatConversionNumber(-0.004), '0.00')
  assert.equal(formatConversionNumber(11409, 0), '11,409')
  assert.deepEqual([0.15, -0.1235, -0.0004, 0].map(formatConversionZ), ['+0.150', '−0.124', '0.000', '0.000'])
})

test('export snapshots require valid choices, integer resistance and positive standard deviations', () => {
  const selection = { scope: 'main', unit: 'SPAWNS', enemy: 'all', resistance: 0, mode: 'chart' }
  assert.ok(isConversionSelection(selection))
  assert.ok(isConversionSelection({ scope: 'all', unit: 'TYPES', enemy: 'both', resistance: 100, mode: 'table' }))
  for (const patch of [
    { scope: 'other' }, { unit: 'MAPS' }, { enemy: 'boss' }, { mode: 'list' },
    ...[-1, 101, 1.2, '40', NaN, null].map(resistance => ({ resistance })),
  ]) assert.equal(isConversionSelection({ ...selection, ...patch }), false)
  assert.ok(isConversionReference(reference))
  for (const patch of [
    { count: 0 }, { count: Infinity }, { defenseMean: '0' }, { resistanceMean: NaN },
    { defenseSd: -1 }, { resistanceSd: 0 }, { resistanceSd: Infinity },
    { resistanceSd: Number.MIN_VALUE }, { defenseSd: Number.MAX_VALUE, resistanceMean: 0 },
  ]) assert.equal(isConversionReference({ ...reference, ...patch }), false)
  assert.equal(isConversionSelection(null), false)
  assert.equal(isConversionReference(null), false)
})
