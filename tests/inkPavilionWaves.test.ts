import test from 'node:test'
import assert from 'node:assert/strict'
import { buildInkPavilionWaveCounts } from '../scripts/generateInkPavilionWaveCounts.mjs'
import snapshot from '../src/data/ink-pavilion/wave-counts-v1.json' with { type: 'json' }
import { inkPavilion } from '../src/lib/inkPavilion.ts'
import { INK_PAVILION_WAVE_DATA_VERSION, inkPavilionWaveFragments } from '../src/lib/inkPavilionWaves.ts'

test('指標なしの通常出現39体を1ウェーブ3区間に分け、敵別合計も初期データと揃える', () => {
  assert.equal(snapshot.version, INK_PAVILION_WAVE_DATA_VERSION)
  assert.equal(snapshot.source.revision, inkPavilion.source.revision)
  assert.deepEqual(snapshot.source.file, inkPavilion.source.files[0])
  assert.equal(snapshot.waveCount, 1)
  assert.deepEqual(inkPavilionWaveFragments.map(fragment => [
    fragment.waveNumber, fragment.fragmentNumber, fragment.spawnCount,
  ]), [[1, 1, 14], [1, 2, 17], [1, 3, 8]])

  const counts = inkPavilion.detail.enemies.map(({ id, count }) => {
    const fragments = inkPavilionWaveFragments.map(fragment => fragment.enemies.find(enemy => enemy.id === id)?.count ?? 0)
    assert.equal(fragments.reduce((total, value) => total + value, 0), count)
    return fragments
  })
  assert.deepEqual(counts, [[8, 2, 2], [3, 5, 2], [3, 3, 3], [0, 4, 0], [0, 3, 1]])
})

test('区間内で同じ敵を合算し、条件付き出現と通常出現以外の動作を加えない', () => {
  const fragments = inkPavilionWaveFragments.map(({ enemies }) => ({
    actions: [
      { actionType: 'SPAWN', key: 'hidden-enemy', count: 10, hiddenGroup: 'criterion' },
      { actionType: 'ACTIVATE_PREDEFINED', key: 'device' },
      ...enemies.flatMap(({ id, count }) => Array.from({ length: count }, () => ({
        actionType: 'SPAWN', key: id, count: 1, managedByScheduler: true,
      }))),
    ],
  }))
  const level = { waves: [{ fragments }] }
  assert.deepEqual(buildInkPavilionWaveCounts(level), snapshot)
  assert.throws(() => buildInkPavilionWaveCounts({ waves: [{ fragments: fragments.slice(1) }] }), /default enemy inventory/)
})
