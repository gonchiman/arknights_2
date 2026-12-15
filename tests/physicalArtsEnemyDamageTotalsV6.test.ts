import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import {
  summarizeEnemyDamageTotalsOperators, summarizeEnemyDamageTotalsSkills,
} from '../src/lib/physicalArtsEnemyDamageOperatorSummary.ts'
import type { EnemyDamageTotalsArchive } from '../src/lib/physicalArtsEnemyDamageTotals.ts'
import { summarizeSkillDamageRateHistogram } from '../src/lib/skillDamageRateHistogram.ts'

const readData = (name: string) => JSON.parse(readFileSync(new URL('../src/data/' + name, import.meta.url), 'utf8'))
const legacy: EnemyDamageTotalsArchive = readData('physicalArtsEnemyDamageTotalsV1.json')
const archive: EnemyDamageTotalsArchive = readData('physicalArtsEnemyDamageTotalsV6.json')
const skills = summarizeEnemyDamageTotalsSkills(archive, 'ALL')

test('合計ダメージv6では未変更の838段階と分割した9段階の初撃がv1と一致する', () => {
  assert.deepEqual([archive.operators.length, skills.length, archive.stageCount], [345, 752, 856])
  const original = new Map(legacy.operators.flatMap(o => o.skills.flatMap(s => s.stages.map(stage => [stage.key, stage] as const))))
  const stages = skills.flatMap(row => row.skill.stages)
  assert.equal(stages.length, archive.stageCount)
  const groups = new Set<string>()
  let inherited = 0
  let firstHits = 0
  for (const stage of stages) {
    if (!stage.stageGroupKey) {
      inherited++
      assert.deepEqual(stage, original.get(stage.key))
      continue
    }
    groups.add(stage.stageGroupKey)
    assert.equal(stage.votes.count, archive.spawnCount)
    if (stage.key.endsWith(':first')) {
      firstHits++
      const baseline = original.get(stage.stageGroupKey)!
      assert.equal(stage.physical, baseline.physical)
      assert.equal(stage.arts, baseline.arts)
      assert.deepEqual(stage.votes, baseline.votes)
    }
  }
  assert.deepEqual([inherited, firstHits, groups.size], [838, 9, 9])
  assert.equal(skills.filter(row => row.skill.stages.some(stage => stage.stageGroupKey)).length, 8)
})

test('ゴールデングローS3は初撃と上限の総ダメージを平均してから差率を求める', () => {
  const gg = skills.find(row => row.operator.operatorId === 'char_377_gdglow' && row.skill.index === 3)!
  const [first, capped] = gg.skill.stages
  assert.match(first.label, /初撃/)
  assert.match(capped.label, /上限到達/)
  assert.deepEqual([first.votes.physicalWins, capped.votes.physicalWins], [852, 5210])
  assert.equal(gg.physicalTotal, (first.physical + capped.physical) / 2)
  assert.equal(gg.artsTotal, (first.arts + capped.arts) / 2)
  assert.equal((gg.relativeDifference! * 100).toFixed(1), '-13.9')
  const histogram = summarizeSkillDamageRateHistogram(skills.map(row => row.relativeDifference))
  assert.equal(histogram.skillCount, 752)
  assert.equal(histogram.below, 1)
})

test('荒蕪ラップランドS1は初期状態に1/2、発動中の初撃と上限に各1/4を割り当てる', () => {
  const lappland = archive.operators.find(op => op.operatorId === 'char_1038_whitw2')!
  const skill = lappland.skills.find(s => s.index === 1)!
  const initial = skill.stages.find(stage => !stage.stageGroupKey)!
  const [first, capped] = skill.stages.filter(stage => stage.stageGroupKey)
  const data = { operators: [{ ...lappland, skills: [skill] }] }
  for (const kind of ['NORMAL', 'ALL'] as const) {
    const [individual] = summarizeEnemyDamageTotalsSkills(data, kind)
    const [operator] = summarizeEnemyDamageTotalsOperators(data, kind)
    for (const row of [individual, operator]) {
      assert.ok(Math.abs(row.physicalTotal - (initial.physical / 2 + first.physical / 4 + capped.physical / 4)) < 1e-7)
      assert.ok(Math.abs(row.artsTotal - (initial.arts / 2 + first.arts / 4 + capped.arts / 4)) < 1e-7)
    }
  }
})
