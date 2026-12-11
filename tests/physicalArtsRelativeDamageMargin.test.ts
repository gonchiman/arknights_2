import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { summarizeEnemySpawnAdvantage } from '../src/lib/damageThreeEnemySpawnAdvantage.ts'
import type { NamedSkillRankStageSample } from '../src/lib/damageThreeSkillRankStatistics.ts'
import {
  RELATIVE_DAMAGE_OUTPUT_KINDS, summarizeRelativeDamageMargins, type RelativeDamageMarginResult,
} from '../src/lib/physicalArtsRelativeDamageMargin.ts'
import {
  getRelativeDamageOutputLabel, isRelativeDamageOutputSelection, RELATIVE_DAMAGE_OUTPUT_OPTIONS, type RelativeDamageOutputSelection,
} from '../src/lib/physicalArtsRelativeDamageOutput.ts'

function pairsFor(...weights: number[]) {
  return weights.map((spawnCount, index) => ({ defense: index * 100, resistance: 0, spawnCount }))
}

function stage(operatorId: string, cells: NamedSkillRankStageSample['cells']): NamedSkillRankStageSample {
  return {
    skill: { operatorId, operatorName: operatorId, skillId: operatorId + '-1', skillName: 'S1', skillIndex: 1 },
    stageLabel: '発動中',
    cells,
  }
}

test('相対差はダメージの桁によらず、両属性の境界と最大差を同じ絶対差の階級に入れる', () => {
  const result = summarizeRelativeDamageMargins(pairsFor(1, 1, 1, 1, 1, 1, 1, 1), [stage('A', [
    { physical: 5000, arts: 4000 },
    { physical: 500, arts: 400 },
    { physical: 4000, arts: 5000 },
    { physical: 80.00001, arts: 100 },
    { physical: 100, arts: 80.00001 },
    { physical: 0, arts: 500 },
    { physical: 500, arts: 0 },
    { physical: 0, arts: 0 },
  ])])
  assert.equal(result.bins.length, 20)
  assert.equal(result.totalVotes, 8)
  assert.equal(result.ties, 1)
  assert.equal(result.physical.median, 20)
  assert.deepEqual(result.bins.filter(({ votes }) => votes > 0), [
    { lower: -100, upper: -90, votes: 1 },
    { lower: -30, upper: -20, votes: 1 },
    { lower: -20, upper: -10, votes: 1 },
    { lower: 10, upper: 20, votes: 1 },
    { lower: 20, upper: 30, votes: 2 },
    { lower: 90, upper: 100, votes: 1 },
  ])
})

test('敵ごとの有効段階で割った票と、優勢票だけの加重中央値・P90を集計する', () => {
  const pairs = pairsFor(8, 4)
  const missing = { physical: null, arts: 19 }
  const stages = [
    stage('A', [{ physical: 100, arts: 82 }, { physical: 13, arts: 100 }]),
    stage('A', [{ physical: 100, arts: 62 }, missing]),
    stage('A', [{ physical: 100, arts: 100 + 1e-9 }, missing]),
    stage('B', [{ physical: 50, arts: 100 }, { physical: 100, arts: 43 }]),
    stage('C', [missing, { physical: Infinity, arts: 1 }]),
  ]
  const result = summarizeRelativeDamageMargins(pairs, stages)
  const existing = summarizeEnemySpawnAdvantage(pairs, stages)
  const votes = existing.rows[0].skill
  assert.equal(result.totalVotes, votes.count)
  assert.equal(result.skillCount, existing.skillCount)
  assert.equal(result.stageCount, existing.stageCount)
  assert.equal(result.physical.votes, votes.physicalWins)
  assert.equal(result.arts.votes, votes.artsWins)
  assert.equal(result.ties, votes.ties)
  assert.equal(result.physical.median, 38)
  assert.ok(Math.abs((result.physical.p90 ?? 0) - 57) < 1e-12)
  assert.equal(result.arts.median, 50)
  assert.equal(result.arts.p90, 87)
  assert.ok(Math.abs(result.bins.reduce((sum, bin) => sum + bin.votes, result.ties) - result.totalVotes) < 1e-12)
})

test('優勢ケースがない側の統計は空で、未比較と同値を区別する', () => {
  const result = summarizeRelativeDamageMargins(pairsFor(4, 0, 2), [
    stage('A', [{ physical: 1e-10, arts: 0 }, { physical: 2, arts: 0 }, { physical: null, arts: 0 }]),
    stage('B', [{ physical: -1, arts: 0 }]),
  ])
  assert.deepEqual(result.physical, { votes: 0, median: null, p90: null })
  assert.deepEqual(result.arts, { votes: 0, median: null, p90: null })
  assert.deepEqual([result.skillCount, result.stageCount, result.totalVotes, result.ties], [1, 1, 4, 4])
  assert.ok(result.bins.every(bin => bin.votes === 0))
  assert.equal(summarizeRelativeDamageMargins([], []).totalVotes, 0)
})

test('全出力型と個別の四種類を同じ出力型設定で指定できる', () => {
  assert.deepEqual(RELATIVE_DAMAGE_OUTPUT_OPTIONS, ['ALL', ...RELATIVE_DAMAGE_OUTPUT_KINDS])
  assert.ok(RELATIVE_DAMAGE_OUTPUT_OPTIONS.every(isRelativeDamageOutputSelection))
  assert.equal(getRelativeDamageOutputLabel('ALL'), '全出力型')
  assert.equal(isRelativeDamageOutputSelection(undefined), false)
})

test('オペレーター別の保存結果は従来の全体集計と整合し、該当スキルのある出力型だけを持つ', () => {
  type Results = Partial<Record<RelativeDamageOutputSelection, RelativeDamageMarginResult>>
  const previous = JSON.parse(readFileSync(new URL('../src/data/physicalArtsRelativeDamageV2.json', import.meta.url), 'utf8'))
  const current = JSON.parse(readFileSync(new URL('../src/data/physicalArtsRelativeDamageV3.json', import.meta.url), 'utf8')) as {
    results: Record<RelativeDamageOutputSelection, RelativeDamageMarginResult>
    operators: { operatorId: string; results: Results }[]
  }
  assert.deepEqual(current.results, previous.results)
  const operators = new Map(current.operators.map(({ operatorId, results }) => [operatorId, results]))
  assert.equal(operators.size, current.operators.length)
  assert.equal(operators.get('char_350_surtr')?.ALL?.totalVotes, 34227)
  assert.equal(operators.get('char_350_surtr')?.COUNTER, undefined)
  assert.ok(operators.get('char_293_thorns')?.COUNTER?.totalVotes)
  for (const kind of RELATIVE_DAMAGE_OUTPUT_OPTIONS) {
    const operatorVotes = current.operators.reduce((sum, { results }) => sum + (results[kind]?.totalVotes ?? 0), 0)
    assert.equal(operatorVotes, current.results[kind].totalVotes)
  }
})

test('スキル別の保存結果は1スキル単位で、オペレーターの得票と全体の票数に一致する', () => {
  type CompactResult = Omit<RelativeDamageMarginResult, 'bins'> & { bins: number[] }
  type ArchivedSkill = { key: string; name: string; index: number; results: { ALL: CompactResult } }
  const current = JSON.parse(readFileSync(new URL('../src/data/physicalArtsRelativeDamageV4.json', import.meta.url), 'utf8')) as {
    version: string
    skillsByOperator: Record<string, ArchivedSkill[]>
  }
  const previous = JSON.parse(readFileSync(new URL('../src/data/physicalArtsRelativeDamageV3.json', import.meta.url), 'utf8'))
  assert.equal(current.version, 'v4')
  assert.deepEqual(Object.keys(current.skillsByOperator).sort(), previous.operators.map(({ operatorId }) => operatorId).sort())
  const allSkills = Object.values(current.skillsByOperator).flat()
  assert.equal(allSkills.length, previous.results.ALL.skillCount)
  assert.equal(new Set(allSkills.map(({ key }) => key)).size, allSkills.length)
  assert.equal(allSkills.reduce((sum, { results }) => sum + results.ALL.totalVotes, 0), previous.results.ALL.totalVotes)

  const ragnarok = current.skillsByOperator.char_350_surtr.find(({ index }) => index === 3)
  assert.equal(ragnarok?.name, 'ラグナロク')
  assert.equal(ragnarok?.results.ALL.bins.length, 20)
  assert.equal(ragnarok?.results.ALL.totalVotes, 11409)
  assert.deepEqual(
    [ragnarok?.results.ALL.physical.votes, ragnarok?.results.ALL.ties, ragnarok?.results.ALL.arts.votes],
    [7558, 901, 2950],
  )
})
