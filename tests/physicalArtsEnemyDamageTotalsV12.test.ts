import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import {
  getEnemyDamageTotalsSkillStages, summarizeEnemyDamageTotalsSkills,
} from '../src/lib/physicalArtsEnemyDamageOperatorSummary.ts'
import type { EnemyDamageTotalsArchive } from '../src/lib/physicalArtsEnemyDamageTotals.ts'
import { getStageWeightDenominators } from '../src/lib/skillStageWeights.ts'

const readTotals = (version: number): EnemyDamageTotalsArchive => JSON.parse(readFileSync(
  new URL(`../src/data/physicalArtsEnemyDamageTotalsV${version}.json`, import.meta.url), 'utf8',
))
const previous = readTotals(11)
const current = readTotals(12)
const originalKey = 'char_017_huang:skchr_huang_3:9:normal'
const skills = summarizeEnemyDamageTotalsSkills(current, 'ALL')
const blaze = skills.find(row => row.operator.operatorId === 'char_017_huang' && row.skill.index === 3)!
const { stages } = blaze.skill
const hits = stages.slice(0, 8)
const burst = stages[8]

test('合計ダメージv12はブレイズS3の打撃だけを分割し、爆発とほかの751スキルを維持する', () => {
  assert.deepEqual([current.version, current.operators.length, skills.length, current.stageCount, current.spawnCount],
    ['v12', 345, 752, 939, 11409])
  const originals = new Map(previous.operators.flatMap(op => op.skills.map(skill => [skill.key, skill] as const)))
  const [oldCut, explosion] = originals.get(blaze.skill.key)!.stages
  assert.equal(oldCut.key, originalKey)
  assert.equal(stages.length, 9)
  assert.deepEqual(burst, explosion)
  for (const [i, hit] of hits.entries()) {
    assert.equal(hit.key, originalKey + ':hit-' + (i + 1))
    assert.equal(hit.stageGroupKey, originalKey)
    assert.equal(hit.votes.count, current.spawnCount)
    const next = hits[i + 1] ?? oldCut
    assert.ok(hit.physical < next.physical && hit.arts < next.arts)
  }
  for (const { skill } of skills) {
    if (skill.key !== blaze.skill.key) assert.deepEqual(skill, originals.get(skill.key), skill.key)
    assert.ok(originals.delete(skill.key))
  }
  assert.equal(originals.size, 0)
})

test('ブレイズS3は全出力型で打撃8回と爆発に各50%を配り、出力型別では残った攻撃だけを等分する', () => {
  const normal = summarizeEnemyDamageTotalsSkills(current, 'NORMAL').find(row => row.skill.key === blaze.skill.key)!
  const action = summarizeEnemyDamageTotalsSkills(current, 'SKILL_ACTION').find(row => row.skill.key === blaze.skill.key)!
  assert.deepEqual(getEnemyDamageTotalsSkillStages(blaze.skill, 'NORMAL').map(row => row.stage), hits)
  assert.deepEqual(getEnemyDamageTotalsSkillStages(blaze.skill, 'SKILL_ACTION').map(row => row.stage), [burst])
  assert.deepEqual(getStageWeightDenominators(stages), [...Array(8).fill(16), 2])
  assert.deepEqual(getStageWeightDenominators(hits), Array(8).fill(8))
  assert.deepEqual(getStageWeightDenominators([burst]), [1])
  for (const [field, total] of [['physical', 'physicalTotal'], ['arts', 'artsTotal']] as const) {
    const mean = hits.reduce((sum, hit) => sum + hit[field], 0) / 8
    assert.ok(Math.abs(normal[total] - mean) < 1e-7)
    assert.equal(action[total], burst[field])
    assert.ok(Math.abs(blaze[total] - (mean + burst[field]) / 2) < 1e-7)
  }
  assert.equal((blaze.relativeDifference! * 100).toFixed(2), '19.64')
  const wins = hits.reduce((sum, hit) => sum + hit.votes.physicalWins, 0) / 16 + burst.votes.physicalWins / 2
  assert.equal(wins, 7033.0625)
  assert.equal((wins / current.spawnCount * 100).toFixed(2), '61.64')
})
