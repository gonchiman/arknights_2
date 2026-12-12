import assert from 'node:assert/strict'
import test from 'node:test'
import { buildInkPavilionSectionTiming } from '../scripts/generateInkPavilionSectionTiming.mjs'
import timing from '../src/data/ink-pavilion/section-timing-v1.json' with { type: 'json' }
import waveCounts from '../src/data/ink-pavilion/wave-counts-v1.json' with { type: 'json' }

test('墨染めの書閣の通常出現の時間帯を固定版で保持する', () => {
  assert.equal(timing.waveCountsVersion, waveCounts.version)
  assert.deepEqual(timing.source, waveCounts.source)
  assert.deepEqual(timing.sections, [
    { waveNumber: 1, fragmentNumber: 1, firstSpawnSeconds: 5, lastSpawnSeconds: 94 },
    { waveNumber: 1, fragmentNumber: 2, firstSpawnSeconds: 102, lastSpawnSeconds: 195 },
    { waveNumber: 1, fragmentNumber: 3, firstSpawnSeconds: 199, lastSpawnSeconds: 238 },
  ])
})

test('区間前の待ちと出現間隔を累積し、指標付きの出現を時間帯から除く', () => {
  const level = {
    waves: [{
      preDelay: 2, maxTimeWaitingForNextWave: -1,
      fragments: waveCounts.fragments.map((fragment, index) => ({
        preDelay: index + 1,
        actions: fragment.enemies.map(({ id, count }) => ({
          actionType: 'SPAWN', key: id, count, managedByScheduler: true, blockFragment: false,
          preDelay: 2, interval: 2, hiddenGroup: '',
        })),
      })),
    }],
  }
  const first = level.waves[0].fragments[0]
  first.actions.push({ ...first.actions[0], preDelay: 999, hiddenGroup: 'test-indicator' })
  const { sections } = buildInkPavilionSectionTiming(level)
  assert.deepEqual(sections.map(({ firstSpawnSeconds, lastSpawnSeconds }) => [firstSpawnSeconds, lastSpawnSeconds]), [
    [5, 19], [23, 31], [36, 40],
  ])

  first.actions[0].blockFragment = true
  assert.throws(() => buildInkPavilionSectionTiming(level), /Unreviewed Ink Pavilion section action/)
})
