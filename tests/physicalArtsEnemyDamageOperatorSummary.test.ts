import assert from 'node:assert/strict'
import test from 'node:test'
import {
  getEnemyDamageTotalsOperatorStages, getEnemyDamageTotalsSkillStages, summarizeEnemyDamageTotalsOperators,
  summarizeEnemyDamageTotalsSkills,
} from '../src/lib/physicalArtsEnemyDamageOperatorSummary.ts'
import type {
  EnemyDamageTotalsOperator, EnemyDamageTotalsSkill, EnemyDamageTotalsStage,
} from '../src/lib/physicalArtsEnemyDamageTotals.ts'

function stage(key: string, physical: number, arts: number, kind: EnemyDamageTotalsStage['kind'] = 'NORMAL') {
  return {
    key, label: key, physical, arts, kind, unitLabel: '主攻撃1回', isExpectedValue: false,
    votes: { physicalWins: Number(physical > arts), artsWins: Number(arts > physical), ties: Number(physical === arts), count: 1 },
  }
}

function operator(skills: readonly EnemyDamageTotalsSkill[]): EnemyDamageTotalsOperator {
  return {
    operatorId: 'operator', operatorName: 'オペレーター', profession: 'CASTER', professionLabel: '術師',
    rarity: 6, nameInitial: 'A_ROW', subProfessionId: '', subProfessionName: '', skills,
  }
}

test('出力型を揃え、段階数が異なるスキルも均等に平均する', () => {
  const first = { key: 's1', index: 1, name: 'スキル1', stages: [
    stage('a', 10, 20), stage('b', 30, 60), stage('other-kind', 500, 800, 'SKILL_ACTION'),
  ] }
  const second = { key: 's2', index: 2, name: 'スキル2', stages: [stage('c', 80, 40)] }
  const empty = { key: 's3', index: 3, name: 'スキル3', stages: [stage('ignored', 500, 800, 'COUNTER')] }
  const source = operator([first, second, empty])
  assert.deepEqual(summarizeEnemyDamageTotalsOperators({ operators: [source] }, 'NORMAL'), [{
    operator: source, skillCount: 2, physicalTotal: 50, artsTotal: 40, difference: 10, relativeDifference: 0.25,
  }])
  assert.deepEqual(getEnemyDamageTotalsOperatorStages(source, 'NORMAL').map(row =>
    [row.skill.key, row.stage.key, row.physicalTotal, row.artsTotal, row.difference, row.relativeDifference]), [
    ['s1', 'a', 10, 20, -10, -1],
    ['s1', 'b', 30, 60, -30, -1],
    ['s2', 'c', 80, 40, 40, 1],
  ])
  assert.deepEqual(summarizeEnemyDamageTotalsOperators({ operators: [source] }, 'NEXT_ATTACK'), [])
})

test('両方が0の段階を同値に数え、片側が0の比較は割合を出さない', () => {
  const emptyStage = { ...stage('missing', 100, 100), votes: { physicalWins: 0, artsWins: 0, ties: 0, count: 0 } }
  const source = operator([{
    key: 's1', index: 1, name: 'スキル1', stages: [stage('zero', 0, 0), stage('arts-only', 0, 16), emptyStage],
  }])
  assert.deepEqual(summarizeEnemyDamageTotalsOperators({ operators: [source] }, 'NORMAL'), [{
    operator: source, skillCount: 1, physicalTotal: 0, artsTotal: 8, difference: -8, relativeDifference: null,
  }])
  assert.deepEqual(getEnemyDamageTotalsOperatorStages(source, 'NORMAL').map(row =>
    [row.stage.key, row.difference, row.relativeDifference]), [
    ['zero', 0, 0],
    ['arts-only', -16, null],
  ])
})

test('スキル別は選択した出力型の有効な段階だけを1スキル1行にまとめ、内訳と一致する', () => {
  const noVotes = { ...stage('missing', 900, 800, 'NEXT_ATTACK'), votes: { physicalWins: 0, artsWins: 0, ties: 0, count: 0 } }
  const skill = { key: 's1', index: 1, name: 'スキル1', stages: [
    stage('main', 120, 60, 'NEXT_ATTACK'), stage('splash', 30, 50, 'NEXT_ATTACK'), noVotes,
    stage('normal', 40, 50), stage('invalid', NaN, 200, 'NEXT_ATTACK'),
  ] }
  const skills = [skill, { key: 's2', index: 2, name: 'スキル2', stages: [stage('other-skill', 40, 20)] }]
  const source = operator(skills)
  assert.deepEqual(summarizeEnemyDamageTotalsSkills({ operators: [source] }, 'NEXT_ATTACK'), [{
    operator: source, skill, physicalTotal: 75, artsTotal: 55, difference: 20, relativeDifference: 20 / 55,
  }])
  assert.deepEqual(getEnemyDamageTotalsSkillStages(skill, 'NEXT_ATTACK').map(({ stage }) => stage.key), ['main', 'splash'])
  assert.deepEqual(summarizeEnemyDamageTotalsSkills({ operators: [source] }, 'NORMAL').map(row => row.skill.key), ['s1', 's2'])
  assert.deepEqual(summarizeEnemyDamageTotalsSkills({ operators: [source] }, 'COUNTER'), [])
})
