import assert from 'node:assert/strict'
import test from 'node:test'
import {
  calculateOperatorWikiAnalysis, getWikiAnalysisThroughDate, loadOperatorWikiAnalysisHistory,
  type WikiAnalysisHistory,
} from '../src/lib/operatorWikiAnalysis.ts'
import { type OperatorWikiCommentSnapshot } from '../src/lib/operatorWikiComments.ts'
import { buildOperatorWikiDisplayRoster } from '../src/lib/operatorWikiDisplay.ts'
import { calculateOperatorWikiHomeDashboard } from '../src/lib/operatorWikiHomeDashboard.ts'
import { parseOperatorWikiViewHistory, type OperatorWikiViewSnapshot } from '../src/lib/operatorWikiViews.ts'

const ids = ['a', 'b', 'c', 'd']
const page = (id: string) => `https://arknights.wikiru.jp/?${encodeURIComponent(id)}`
const roster = buildOperatorWikiDisplayRoster([], ids.map(operatorId => ({
  operatorId, name: operatorId, wikiUrl: page(operatorId), profession: 'SNIPER', rarity: 5,
})))
const views: OperatorWikiViewSnapshot = {
  observedAt: '2026-11-26T01:00:00Z', todayDate: '2026-11-26', yesterdayDate: '2026-11-25',
  entries: ids.map((operatorId, i) => ({ operatorId, wikiUrl: page(operatorId), yesterday: [0, 0, 2, 3][i], today: 100, total: 1_000 })),
}
const comments: OperatorWikiCommentSnapshot = {
  observedAt: '2026-11-26T01:00:00Z', throughDate: '2026-11-25',
  entries: ids.map((operatorId, i) => ({
    operatorId, wikiUrl: page(`コメント/${operatorId}`), coveredFrom: '2026-10-01',
    counts: i ? { '2026-11-25': i } : {}, total: 200,
  })),
}

test('実測0と未取得を区別し、同順位の平均順位で相関を計算する', () => {
  const result = calculateOperatorWikiAnalysis(roster, views, comments, new Map(), 1)
  assert.deepEqual(result.range, { start: '2026-11-25', end: '2026-11-25' })
  assert.equal(result.totalCount, 4)
  assert.deepEqual([result.views.count, result.views.zeroCount, result.views.mean, result.views.median,
    result.views.firstQuartile, result.views.thirdQuartile, result.views.maximum], [4, 2, 1.25, 1, 0, 2.25, 3])
  assert.equal(result.views.interquartileRange, 2.25)
  assert.equal(result.views.standardDeviation, Math.sqrt(27 / 16))
  assert.equal(result.comments.interquartileRange, 1.5)
  assert.equal(result.comments.standardDeviation, Math.sqrt(5 / 4))
  assert.equal(result.comments.zeroCount, 1)
  assert.deepEqual(result.points.map(p => [p.x, p.y]), [[0, 0], [0, 1], [2, 2], [3, 3]])
  assert.ok(Math.abs(result.spearman! - Math.sqrt(0.9)) < 1e-12)
})

test('日別履歴を合計し、1日の欠損を週全体の0として扱わない', () => {
  const dates = [19, 20, 21, 22, 23, 24, 25].map(day => `2026-11-${day}`)
  const daily = new Map(dates.map(date => [date, {
    date, observedAt: views.observedAt, counts: { a: 2, b: 0, c: date === dates[2] ? null : 3 },
  }])) satisfies WikiAnalysisHistory
  const week = calculateOperatorWikiAnalysis(roster, views, comments, daily, 7)
  assert.deepEqual(week.range, { start: dates[0], end: dates[6] })
  assert.deepEqual(week.points.map(({ id, x }) => [id, x]), [['a', 14], ['b', 0]])
  assert.deepEqual([week.views.count, week.views.missingCount, week.comments.count], [2, 2, 4])
  assert.deepEqual([week.views.interquartileRange, week.views.standardDeviation], [7, 7])
  daily.delete(dates[3])
  const partial = calculateOperatorWikiAnalysis(roster, views, comments, daily, 7)
  assert.equal(partial.views.count, 0)
  assert.equal(partial.views.zeroCount, null)
  assert.deepEqual([partial.views.interquartileRange, partial.views.standardDeviation], [null, null])
  assert.equal(partial.comments.count, 4)
  assert.equal(partial.spearman, null)
})

test('ホームの日別合計は日ごとに測定値を足し、最新日の対象・順位と一致する', () => {
  const observedAt = views.observedAt
  const history: WikiAnalysisHistory = new Map([
    ['2026-11-20', { date: '2026-11-20', observedAt, counts: { a: 0 } }],
    ['2026-11-24', { date: '2026-11-24', observedAt, counts: { a: 100, c: 30 } }],
    ['2026-11-25', { date: '2026-11-25', observedAt, counts: { a: 9, b: 9, c: null, d: 4 } }],
  ])
  const partialComments: OperatorWikiCommentSnapshot = { ...comments, entries: [
    { ...comments.entries[0], coveredFrom: '2026-11-20', counts: {} },
    { ...comments.entries[1], coveredFrom: '2026-11-25', counts: { '2026-11-25': 2 } },
    { ...comments.entries[2], coveredFrom: null },
  ] }
  const now = Date.parse('2026-11-26T01:00:00Z')
  const result = calculateOperatorWikiHomeDashboard(roster, views, partialComments, history, now)
  assert.equal(result.latestDate, '2026-11-25')
  assert.deepEqual(result.days.map(({ views, comments }) => [views, comments]), [
    [null, null], [0, 0], [null, 0], [null, 0], [null, 0], [130, 0], [24, 2],
  ])
  assert.deepEqual([result.views.total, result.views.covered, result.views.eligible], [24, 4, 4])
  assert.deepEqual(result.views.ranking.map(({ operatorId, count, rank }) => [operatorId, count, rank]),
    [['a', 9, 1], ['b', 9, 1], ['d', 4, 3], ['c', 2, 4]])
  assert.deepEqual([result.comments.total, result.comments.covered, result.comments.eligible], [2, 2, 4])
  assert.deepEqual(result.comments.ranking.map(({ operatorId, count, rank }) => [operatorId, count, rank]),
    [['b', 2, 1], ['a', 0, 2]])

  const delayed = calculateOperatorWikiHomeDashboard(roster, views, { ...comments, throughDate: '2026-11-24' }, new Map(), now)
  assert.equal(delayed.latestDate, '2026-11-24')
  assert.deepEqual(delayed.views, { total: null, covered: 0, eligible: 4, ranking: [] })
  assert.equal(delayed.comments.total, 0)
})

test('ホームの7日間の順位は全日取得できた人の合計で付ける', () => {
  const dates = [19, 20, 21, 22, 23, 24, 25].map(day => `2026-11-${day}`)
  const history: WikiAnalysisHistory = new Map(dates.map(date => [date, {
    date, observedAt: views.observedAt,
    counts: { a: 0, b: date === '2026-11-20' ? null : 100, c: 2, d: 2 },
  }]))
  const partialComments = { ...comments, entries: comments.entries.map((entry, index) =>
    index === 1 ? { ...entry, coveredFrom: '2026-11-20' } : entry) }
  const result = calculateOperatorWikiHomeDashboard(roster, views, partialComments, history, Date.parse('2026-11-26T01:00:00Z'))
  assert.equal(result.views.ranking[0].operatorId, 'b')
  assert.deepEqual([result.weekly.views.covered, result.weekly.comments.covered], [3, 3])
  assert.deepEqual(result.weekly.views.ranking.map(({ operatorId, count, rank }) => [operatorId, count, rank]),
    [['c', 14, 1], ['d', 14, 1], ['a', 0, 3]])
  assert.deepEqual(result.weekly.comments.ranking.map(({ operatorId, count }) => [operatorId, count]),
    [['d', 3], ['c', 2], ['a', 0]])
})

test('ホームの閲覧数とコメント数は前日・直近7日ともに同順位で並ぶ場合を含めて5人まで表示する', () => {
  const candidates = [
    ['a', 'Zulu', 4, 8],
    ['missing', 'Missing', null, null],
    ['c', 'Charlie', 20, 14],
    ['d', 'Delta', 11, 11],
    ['z', 'Alpha', 4, 8],
    ['f', 'Foxtrot', 16, 19],
    ['g', 'Golf', 7, 17],
  ] as const
  const dates = [19, 20, 21, 22, 23, 24, 25].map(day => `2026-11-${day}`)
  const rankedRoster = buildOperatorWikiDisplayRoster([], candidates.map(([operatorId, name]) => ({
    operatorId, name, wikiUrl: page(operatorId), profession: 'SNIPER', rarity: 5,
  })))
  const rankedViews: OperatorWikiViewSnapshot = { ...views, entries: candidates.map(([operatorId, , yesterday]) => ({
    operatorId, wikiUrl: page(operatorId), yesterday, today: 100, total: 1_000,
  })) }
  const rankedComments: OperatorWikiCommentSnapshot = { ...comments, entries: candidates.map(([operatorId, , , count]) => ({
    operatorId, wikiUrl: page(`コメント/${operatorId}`), coveredFrom: count === null ? null : dates[0],
    counts: count === null ? {} : Object.fromEntries(dates.map(date => [date, count])), total: count === null ? null : 200,
  })) }
  const dailyViews = Object.fromEntries(candidates.map(([operatorId, , count]) => [operatorId, count]))
  const history: WikiAnalysisHistory = new Map(dates.map(date => [date, {
    date, observedAt: views.observedAt, counts: dailyViews,
  }]))

  const result = calculateOperatorWikiHomeDashboard(rankedRoster, rankedViews, rankedComments, history, Date.parse(views.observedAt))
  const expectedViews = [['c', 20], ['f', 16], ['d', 11], ['g', 7], ['z', 4]] as const
  const expectedComments = [['f', 19], ['g', 17], ['c', 14], ['d', 11], ['z', 8]] as const
  for (const [period, days] of [[result, 1], [result.weekly, 7]] as const) {
    assert.deepEqual(period.views.ranking.map(({ operatorId, count, rank }) => [operatorId, count, rank]),
      expectedViews.map(([operatorId, count], index) => [operatorId, count * days, index + 1]))
    assert.deepEqual(period.comments.ranking.map(({ operatorId, count, rank }) => [operatorId, count, rank]),
      expectedComments.map(([operatorId, count], index) => [operatorId, count * days, index + 1]))
    assert.deepEqual([period.views.covered, period.comments.covered], [6, 6])
  }
})

test('ホームの基準日は日本時間の前日を上限にし、取得が遅れたときは実際の集計日にそろえる', () => {
  const beforeMidnight = Date.parse('2026-11-25T14:59:59Z')
  const afterMidnight = Date.parse('2026-11-25T15:00:00Z')
  const before = calculateOperatorWikiHomeDashboard(roster, views, comments, new Map(), beforeMidnight)
  const after = calculateOperatorWikiHomeDashboard(roster, views, comments, new Map(), afterMidnight)
  assert.deepEqual([before.previousDate, before.latestDate, before.days[0].date], ['2026-11-24', '2026-11-24', '2026-11-18'])
  assert.deepEqual([after.previousDate, after.latestDate, after.days[0].date], ['2026-11-25', '2026-11-25', '2026-11-19'])
  const delayed = calculateOperatorWikiHomeDashboard(roster, views, { ...comments, throughDate: '2026-11-23' }, new Map(), afterMidnight)
  assert.deepEqual([delayed.previousDate, delayed.latestDate, delayed.days[0].date], ['2026-11-25', '2026-11-23', '2026-11-17'])
})

test('終了日は2つの確定日の早い方とし、コメントの30日保持期間と個別収録期間を守る', () => {
  const oldComments = { ...comments, throughDate: '2026-11-24' }
  assert.equal(getWikiAnalysisThroughDate(views, oldComments), '2026-11-24')
  const delayed = calculateOperatorWikiAnalysis(roster, views, oldComments, new Map(), 1)
  assert.equal(delayed.views.count, 0)
  assert.equal(delayed.comments.zeroCount, 4)
  const oldViews = { ...views, yesterdayDate: '2026-10-26', todayDate: '2026-10-27' }
  const expired = calculateOperatorWikiAnalysis(roster, oldViews, comments, new Map(), 1)
  assert.equal(expired.views.count, 4)
  assert.equal(expired.comments.count, 0)
  assert.deepEqual([expired.comments.interquartileRange, expired.comments.standardDeviation], [null, null])
  assert.equal(expired.spearman, null)
  const partialComments = { ...comments, entries: [
    { ...comments.entries[0], coveredFrom: '2026-11-20' }, { ...comments.entries[1], coveredFrom: null },
  ] }
  const partial = calculateOperatorWikiAnalysis(roster, views, partialComments, new Map(), 7)
  assert.equal(partial.comments.count, 0)
  assert.equal(calculateOperatorWikiAnalysis(roster, views, partialComments, new Map(), 1).comments.count, 1)
})

test('当日途中の数値を使わず、アーカイブと前日スナップショットの新しい有効値を使う', () => {
  const date = views.yesterdayDate
  const updated = { ...views, entries: views.entries.map(entry => ({ ...entry, yesterday: entry.operatorId === 'a' ? null : 5 })) }
  const withTime = (observedAt: string) => new Map([[date, { date, observedAt, counts: { a: 9, b: 1, c: null } }]])
  const newerSnapshot = calculateOperatorWikiAnalysis(roster, updated, comments, withTime('2026-11-25T22:00:00Z'), 1)
  assert.deepEqual(newerSnapshot.points.map(p => p.x), [9, 5, 5, 5])
  const newerArchive = calculateOperatorWikiAnalysis(roster, updated, comments, withTime('2026-11-26T10:00:00Z'), 1)
  assert.deepEqual(newerArchive.points.map(p => p.x), [9, 1, 5, 5])
})

test('旧ID・Wikiページで変更されたIDを引き継ぎ、別ページへ割り当てられたIDは除く', () => {
  const ops = [{ ...roster[0], sourceIds: ['a', 'legacy-a'] }, roster[1], roster[2]]
  const shifted = { ...views, entries: [
    { ...views.entries[0], operatorId: 'changed-a' }, { ...views.entries[1], wikiUrl: page('other-page') },
  ] }
  const daily = new Map([[views.yesterdayDate, { date: views.yesterdayDate, observedAt: views.observedAt,
    counts: { 'changed-a': null, 'legacy-a': 11, b: 6, c: 0 } }]])
  const result = calculateOperatorWikiAnalysis(ops, shifted, comments, daily, 1)
  assert.deepEqual(result.points.map(p => [p.id, p.x]), [['a', 11], ['c', 0]])
})

test('絞り込み・単独・全員同値・0人の母数と順位相関', () => {
  const same = calculateOperatorWikiAnalysis(roster.slice(0, 2), views, comments, new Map(), 1)
  assert.equal(same.totalCount, 2)
  assert.equal(same.views.zeroCount, 2)
  assert.equal(same.spearman, null)
  const single = calculateOperatorWikiAnalysis(roster.slice(2, 3), views, comments, new Map(), 1)
  assert.equal(single.spearman, null)
  assert.deepEqual([single.views.interquartileRange, single.views.standardDeviation], [0, 0])
  assert.deepEqual([single.comments.interquartileRange, single.comments.standardDeviation], [0, 0])
  const empty = calculateOperatorWikiAnalysis([], views, comments, new Map(), 7)
  assert.deepEqual([empty.totalCount, empty.views.count, empty.views.mean, empty.comments.zeroCount, empty.spearman], [0, 0, null, null, null])
})

test('日別JSONの欠損は該当日だけを除き、壊れた応答を0に変換しない', async t => {
  const requested: string[] = []
  const data = { date: '2026-01-01', observedAt: '2026-01-02T00:30:00Z', counts: { a: 0, b: null } }
  const fetchMock = t.mock.method(globalThis, 'fetch', async (url: string, options: RequestInit) => {
    assert.deepEqual(options.headers, { Accept: 'application/json' })
    requested.push(url)
    return url.endsWith('/2026-01-01.json') ? Response.json(data) : new Response(null, { status: 404 })
  })
  const days = await loadOperatorWikiAnalysisHistory('2026-01-02')
  assert.equal(requested.length, 7)
  assert.ok(requested.some(url => url.endsWith('/2025-12-27.json')))
  assert.deepEqual([...days], [[data.date, data]])
  fetchMock.mock.mockImplementation(async () => new Response(null, { status: 503 }))
  await assert.rejects(loadOperatorWikiAnalysisHistory('2026-01-02'), /履歴を読み込めませんでした/)
  await assert.rejects(loadOperatorWikiAnalysisHistory('2026-02-31'), /日付が不正/)
  assert.throws(() => parseOperatorWikiViewHistory({ ...data, counts: { b: -1 } }, data.date), /履歴が不正/)
  assert.throws(() => parseOperatorWikiViewHistory(data, '2026-01-02'), /履歴が不正/)
})
