import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { summarizeEnemyDamageTotalsSkills } from '../src/lib/physicalArtsEnemyDamageOperatorSummary.ts'
import type { EnemyDamageTotalsArchive } from '../src/lib/physicalArtsEnemyDamageTotals.ts'

const readTotals = (version: number): EnemyDamageTotalsArchive => JSON.parse(readFileSync(
  new URL(`../src/data/physicalArtsEnemyDamageTotalsV${version}.json`, import.meta.url), 'utf8',
))
const previous = readTotals(7)
const current = readTotals(8)
const skills = summarizeEnemyDamageTotalsSkills(current, 'ALL')

test('合計ダメージv8は45スキルだけを分割し、各主攻撃の既定条件でv7のダメージと票数を再現する', () => {
  assert.deepEqual([current.version, current.operators.length, skills.length, current.spawnCount], ['v8', 345, 752, 11409])
  const originals = new Map(previous.operators.flatMap(op => op.skills.map(skill => [skill.key, skill] as const)))
  const changed = new Set<string>()
  let inherited = 0
  let split = 0
  let added = 0
  for (const { operator, skill } of skills) {
    const original = originals.get(skill.key)!
    assert.equal(new Set(skill.stages.map(row => row.label)).size, skill.stages.length, skill.key)
    const expectedKeys = original.stages.flatMap(stage => {
      const group = skill.stages.filter(row => row.stageGroupKey === stage.key)
      if (!group.length) {
        inherited++
        assert.deepEqual(skill.stages.find(row => row.key === stage.key), stage)
        return [stage.key]
      }
      split++
      added += group.length
      changed.add(operator.operatorName + ' S' + skill.index)
      assert.equal(stage.stageGroupKey, undefined)
      assert.ok(group.length >= 2)
      assert.equal(new Set(group.map(row => JSON.stringify([row.physical, row.arts]))).size, group.length, stage.key)
      for (const row of group) {
        assert.equal(row.kind, stage.kind)
        assert.equal(row.unitLabel, stage.unitLabel)
        assert.equal(row.votes.count, current.spawnCount)
        assert.equal(row.votes.physicalWins + row.votes.artsWins + row.votes.ties, current.spawnCount)
      }
      const [first] = group
      assert.deepEqual([first.physical, first.arts, first.votes], [stage.physical, stage.arts, stage.votes], stage.key)
      return group.map(row => row.key)
    })
    assert.deepEqual(skill.stages.map(row => row.key), expectedKeys, skill.key)
  }
  assert.deepEqual([inherited, split, added], [825, 49, 100])
  assert.equal(previous.stageCount, inherited + split)
  assert.equal(current.stageCount, inherited + added)
  assert.deepEqual(changed, new Set([
    'ロゴス S2', 'キチセイ S1', '琳琅スワイヤー S1', 'ツェルニー S2', 'パズル S2', 'ファントム S2',
    'カーネリアン S3', 'ティティ S3', 'エイヤフィヤトラ S1', 'ヴィイ S1', 'ヴィイ S2', 'エーベンホルツ S1',
    'ハディヤ S1', 'ペナンス S1', 'マンティコア S1', 'ミュルジス S1', 'ミュルジス S2', 'ミュルジス S3',
    'クロージャ S1', 'ヴィジェル S3', 'Ash S2', 'Blitz S1', 'Blitz S2', 'ブラックナイト S2', 'オーロラ S2',
    'ホルハイヤ S2', 'Ela S1', 'Ela S2', 'アレーン S1', 'グラウコス S1', 'サガ S2', 'ジュー S1', 'ジュー S2',
    'プロヴァンス S1', 'ヒューマス S2', '斬業ホシグマ S2', 'フロストリーフ S1', 'リェータ S1',
    'イグゼキュター S2', 'アシッドドロップ S1', 'カンタービレ S2', 'レッシング S3',
    'ヴィーナ・ヴィクトリア S1', 'イネス S1', 'シュウ S3',
  ]))
})

test('ロゴスS2とエイヤフィヤトラS1は2条件の物理・術を別々に平均してから差率を求める', () => {
  const logos = skills.find(row => row.operator.operatorName === 'ロゴス' && row.skill.index === 2)!
  const eyja = skills.find(row => row.operator.operatorName === 'エイヤフィヤトラ' && row.skill.index === 1)!
  for (const row of [logos, eyja]) {
    assert.equal(row.skill.stages.length, 2)
    const [initial, enhanced] = row.skill.stages
    assert.ok(initial.physical < initial.arts && enhanced.physical > enhanced.arts)
    assert.equal(row.physicalTotal, (initial.physical + enhanced.physical) / 2)
    assert.equal(row.artsTotal, (initial.arts + enhanced.arts) / 2)
  }
  assert.equal(logos.skill.stages[1].votes.physicalWins, 7117)
  assert.equal(eyja.skill.stages[1].votes.physicalWins, 6549)
  assert.equal((logos.relativeDifference! * 100).toFixed(2), '5.76')
  assert.equal((eyja.relativeDifference! * 100).toFixed(2), '3.54')
})

test('パズルS2の全出力型では通常攻撃に1/2、継続ダメージの1重と10重に各1/4を配分する', () => {
  const puzzle = skills.find(row => row.operator.operatorName === 'パズル' && row.skill.index === 2)!
  const { operator, skill } = puzzle
  const data = { operators: [{ ...operator, skills: [skill] }] }
  const [normal] = summarizeEnemyDamageTotalsSkills(data, 'NORMAL')
  const [poison] = summarizeEnemyDamageTotalsSkills(data, 'SKILL_ACTION')
  const [attack, first, capped] = skill.stages
  assert.equal(skill.stages.length, 3)
  assert.equal(attack.stageGroupKey, undefined)
  assert.equal(first.stageGroupKey, capped.stageGroupKey)
  assert.equal(normal.physicalTotal, attack.physical)
  assert.equal(normal.artsTotal, attack.arts)
  assert.equal(poison.physicalTotal, (first.physical + capped.physical) / 2)
  assert.equal(poison.artsTotal, (first.arts + capped.arts) / 2)
  for (const key of ['physicalTotal', 'artsTotal'] as const) {
    assert.ok(Math.abs(puzzle[key] - (normal[key] + poison[key]) / 2) < 1e-7)
  }
  assert.equal((puzzle.relativeDifference! * 100).toFixed(2), '-8.55')
})
