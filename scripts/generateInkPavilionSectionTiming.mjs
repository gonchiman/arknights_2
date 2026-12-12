import { readFile, writeFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { readPinnedInkPavilionLevel } from './generateInkPavilionRouteOverview.mjs'
import { buildInkPavilionWaveCounts } from './generateInkPavilionWaveCounts.mjs'
import { readEnemySpawnActions } from './lib/enemySpawnActions.mjs'
import waveCounts from '../src/data/ink-pavilion/wave-counts-v1.json' with { type: 'json' }

const OUTPUT = new URL('../src/data/ink-pavilion/section-timing-v1.json', import.meta.url)
const isTime = value => Number.isFinite(value) && value >= 0

export function buildInkPavilionSectionTiming(level) {
  const observed = buildInkPavilionWaveCounts(level)
  if (observed.waveCount !== 1 || JSON.stringify(observed.fragments) !== JSON.stringify(waveCounts.fragments)) {
    throw new Error('Ink Pavilion timing input disagrees with published wave counts')
  }
  const wave = level.waves[0]
  if (wave.maxTimeWaitingForNextWave !== -1 || !isTime(wave.preDelay)) {
    throw new Error('Unreviewed Ink Pavilion wave timing')
  }

  let previousLastSpawnSeconds = wave.preDelay
  const sections = wave.fragments.map((fragment, index) => {
    if (!isTime(fragment.preDelay)) throw new Error('Invalid Ink Pavilion section delay')
    let firstDelay = Infinity
    let lastDelay = 0
    for (const action of readEnemySpawnActions(fragment.actions)) {
      if (action.actionType !== 'SPAWN' || action.blockFragment !== false) {
        throw new Error('Unreviewed Ink Pavilion section action')
      }
      if (action.hiddenGroup || !action.count) continue
      if (!isTime(action.preDelay) || !isTime(action.interval)) {
        throw new Error('Invalid Ink Pavilion spawn timing')
      }
      firstDelay = Math.min(firstDelay, action.preDelay)
      lastDelay = Math.max(lastDelay, action.preDelay + (action.count - 1) * action.interval)
    }
    const sectionStart = previousLastSpawnSeconds + fragment.preDelay
    const firstSpawnSeconds = sectionStart + firstDelay
    const lastSpawnSeconds = sectionStart + lastDelay
    if (!isTime(firstSpawnSeconds) || !isTime(lastSpawnSeconds)) {
      throw new Error('Invalid Ink Pavilion section timing range')
    }
    // In the reviewed non-blocking schedule, advance after the last ordinary spawn.
    previousLastSpawnSeconds = lastSpawnSeconds
    return { waveNumber: 1, fragmentNumber: index + 1, firstSpawnSeconds, lastSpawnSeconds }
  })

  return {
    schemaVersion: 1,
    version: 1,
    publishedAt: '2026-12-12',
    ruleVersion: 'ink-pavilion-section-spawn-window-v1',
    change: { summary: '指標なしの通常出現の最初と最後の時刻を、作戦開始からの目安として区間ごとに集計。' },
    source: waveCounts.source,
    waveCountsVersion: waveCounts.version,
    scope: {
      ...waveCounts.scope,
      clock: 'nominal-seconds-since-stage-start',
      advanceAfter: 'last-ordinary-spawn',
    },
    sections,
  }
}

export async function generateInkPavilionSectionTiming({ write = false, fetchImpl = fetch } = {}) {
  const snapshot = buildInkPavilionSectionTiming(await readPinnedInkPavilionLevel(fetchImpl))
  const output = JSON.stringify(snapshot, null, 2) + '\n'
  let previous
  try {
    previous = await readFile(OUTPUT, 'utf8')
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
  if (previous === undefined && write) await writeFile(OUTPUT, output, { flag: 'wx' })
  else if (previous === undefined) throw new Error('Section timing missing; run with --write to create v1')
  else if (previous.replace(/\r\n/g, '\n') !== output) throw new Error('Published section timing v1 differs; introduce a new version')
  return snapshot
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const snapshot = await generateInkPavilionSectionTiming({ write: process.argv.includes('--write') })
  console.log('Ink Pavilion section timing v' + snapshot.version + ': ' + snapshot.sections.length + ' sections; snapshot verified')
}
