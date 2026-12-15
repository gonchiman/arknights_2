import assert from 'node:assert/strict'
import test from 'node:test'
import { prepareGgS3Target, replayGgS3V1, simulateGgS3Trials } from '../scripts/ggS3Distribution.mjs'
import { GG_S3_V1 } from '../src/lib/ggS3Distribution.ts'
import { createGoldenglowTargetSwitchRandom, runGoldenglowRetargetingTrial } from '../src/lib/goldenglowTargetSwitch.ts'

const target = maxHp => prepareGgS3Target({ maxHp, defense: 0, magicResistance: 0 })

test('GG S3 v1 reproduces the published distribution from the v12 archive', async () => {
  assert.deepEqual(await replayGgS3V1(), GG_S3_V1)
})

test('a new enemy resets all multipliers but preserves the individual explosion chances', () => {
  const first = target(500)
  const second = target(150_000)
  let targets = 0
  let attacks = 0
  // Drone 1 kills the first target on attack 4. Drone 2 has missed once, so
  // its next roll of 2% on the new target explodes at 3% (not the initial 1.5%).
  const result = simulateGgS3Trials(1, () => ++targets === 1 ? first : second, () => ++attacks === 5 ? 0.02 : 0.9)
  assert.equal(targets, 2)
  assert.deepEqual(result, { counts: [6, 4, 3, 3, 3, 3, 46], kills: 1, explosions: 1 })
})

test('repeated targets agree with the GG retargeting trace, including kills at the time limit', () => {
  for (const hp of [1, 550, 6_000, 150_000]) {
    const enemy = target(hp)
    const expected = runGoldenglowRetargetingTrial(enemy, createGoldenglowTargetSwitchRandom(123), true)
    const counts = Array(7).fill(0)
    for (const event of expected.trace) {
      for (const drone of event.drones) if (!drone.exploded) counts[drone.normalStackBefore]++
    }
    const actual = simulateGgS3Trials(1, () => enemy, createGoldenglowTargetSwitchRandom(123))
    assert.deepEqual(actual, { counts, kills: expected.totals.kills, explosions: expected.totals.explosions })
  }
})
