// Reproduce v1 offline with node --experimental-strip-types scripts/ggS3Distribution.mjs.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { createEnemyAggregationClient, getEnemyMainStoryScope } from '../src/lib/enemyAggregationData.ts'
import { getEnemyCountWeight } from '../src/lib/enemyHistogramCounts.ts'
import { getGoldenglowDroneAttackScalePercent } from '../src/lib/goldenglowExplosion.ts'
import { createGoldenglowTargetSwitchRandom, prepareGoldenglowTargetSwitchSimulation } from '../src/lib/goldenglowTargetSwitch.ts'

// Frozen from deriveGoldenglowGuideSkills on JP 270115d3ef5dc0e97530bedc168eb3ddb3d14bc6.
// S3 M3, E2 Lv90, 100 trust, potential 1, no module. Times use 0.1 s ticks.
const seed = 20261215
const trials = 200_000
const duration = 30
const intervalTicks = 13
const switchTicks = 1
const model = {
  damageType: 'ARTS', activeDroneCount: 3, resistanceIgnoreFixed: 15,
  attackScale: 3, prdStep: 0.015, prdMaxStack: 40,
  droneInitialAttackScale: 0.2, droneAttackScaleStep: 0.15, droneMaxAttackScale: 1.1, droneMaxStack: 6,
}
const scales = Array.from({ length: model.droneMaxStack + 1 }, (_, i) =>
  Math.round(getGoldenglowDroneAttackScalePercent(i + 1, model)))

export function prepareGgS3Target(stats) {
  return prepareGoldenglowTargetSwitchSimulation({
    skillIndex: 3, model, effectiveAttack: 703, attackInterval: intervalTicks / 10, duration,
    switchDelay: switchTicks / 10, retargetRemainingDrones: true, trials: 1, seed,
    enemyHp: stats.maxHp, enemyResistance: stats.magicResistance, enemyDefense: stats.defense,
  })
}

// Same event order as runGoldenglowRetargetingTrial, with fresh enemy stats on every kill.
export function simulateGgS3Trials(trialCount, nextTarget, roll) {
  const counts = scales.map(() => 0)
  let kills = 0
  let explosions = 0
  for (let trial = 0; trial < trialCount; trial++) {
    const clocks = [intervalTicks, intervalTicks, intervalTicks]
    const stacks = [0, 0, 0]
    const misses = [0, 0, 0]
    let target = nextTarget()
    let hp = target.input.enemyHp
    for (;;) {
      let i = clocks[1] < clocks[0] ? 1 : 0
      if (clocks[2] < clocks[i]) i = 2
      const time = clocks[i]
      if (time > duration * 10) break
      clocks[i] += intervalTicks

      let damage
      if (roll() < target.explosionChances[misses[i]]) {
        explosions++
        damage = target.explosionDamage
        misses[i] = 0
      } else {
        counts[stacks[i]]++
        damage = target.normalDamageByStack[stacks[i]]
        stacks[i] = Math.min(stacks[i] + 1, model.droneMaxStack)
        misses[i]++
      }
      if (hp - damage > 4 * Number.EPSILON * Math.max(hp, damage)) {
        hp -= damage
        continue
      }
      kills++
      target = nextTarget()
      hp = target.input.enemyHp
      // Only attack multipliers reset on retargeting. Each drone keeps its PRD history.
      stacks.fill(0)
      for (let j = 0; j < clocks.length; j++) clocks[j] = Math.max(clocks[j], time + switchTicks)
    }
  }
  return { counts, kills, explosions }
}

export async function replayGgS3V1() {
  const client = createEnemyAggregationClient({
    fetch: async path => new Response(await readFile(new URL('../public' + path, import.meta.url))),
  })
  const index = await client.loadIndex()
  const version = index.versions.find(entry => entry.id === 'v12')
  assert.equal(version?.payloadSha256, 'f5e3c2ded9c19144541fae7093e0df2f11eba7a399bfcf7d73b277e5db012a77')
  const scope = getEnemyMainStoryScope(await client.loadVersion(version))
  assert.ok(scope.spawnCountsAvailable)
  // One slot per spawn, in archive order. Sampling a slot with replacement preserves the weights.
  const pool = []
  let enemyCount = 0
  for (const { id, stats } of scope.rows) {
    const weight = getEnemyCountWeight(id, 'SPAWNS', scope.counts)
    if (weight <= 0 || ![stats.maxHp, stats.defense, stats.magicResistance].every(Number.isFinite) || stats.maxHp <= 0) continue
    const target = prepareGgS3Target(stats)
    enemyCount++
    for (let i = 0; i < weight; i++) pool.push(target)
  }
  const pick = createGoldenglowTargetSwitchRandom(seed + 1)
  const roll = createGoldenglowTargetSwitchRandom(seed)
  const result = simulateGgS3Trials(trials, () => pool[Math.floor(pick() * pool.length)], roll)
  return { version: 'v1', enemyVersion: version.id, seed, trials, duration, enemyCount, spawns: pool.length, scales, ...result }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(JSON.stringify(await replayGgS3V1(), null, 2))
}
