import {
  createWikiAnalysisDailyViewReader, getWikiAnalysisDates, getWikiAnalysisThroughDate,
  loadOperatorWikiAnalysisHistory, type WikiAnalysisHistory,
} from './operatorWikiAnalysis.ts'
import {
  getPreviousWikiDate, getWikiCommentCount, getWikiCommentRange, loadOperatorWikiCommentSnapshot, type OperatorWikiCommentSnapshot,
} from './operatorWikiComments.ts'
import { buildOperatorWikiDisplayRoster, matchOperatorWikiDisplayEntries, type OperatorWikiDisplayEntry } from './operatorWikiDisplay.ts'
import { loadOperatorWikiRoster } from './operatorWikiRoster.ts'
import {
  loadOperatorWikiViewSnapshot, rankOperatorWikiTotals, sortOperatorWikiMetricRows, type OperatorWikiViewSnapshot,
} from './operatorWikiViews.ts'

export const OPERATOR_WIKI_HOME_RANKING_LIMIT = 5

type Metric = 'views' | 'comments'
type OperatorCount = Pick<OperatorWikiDisplayEntry, 'operatorId' | 'name'> & { total: number | null }

type WikiHomeRanking = {
  covered: number
  eligible: number
  ranking: readonly { rank: number; operatorId: string; name: string; count: number }[]
}

export type OperatorWikiHomeDashboardData = {
  previousDate: string
  latestDate: string
  days: readonly { date: string; views: number | null; comments: number | null }[]
  weekly: Record<Metric, WikiHomeRanking>
} & Record<Metric, WikiHomeRanking & { total: number | null }>

function summarize(rows: readonly OperatorCount[]) {
  let total = 0
  let covered = 0
  for (const row of rows) {
    if (row.total === null) continue
    total += row.total
    covered++
  }
  return { total: covered > 0 ? total : null, covered, eligible: rows.length }
}

function rank(rows: readonly OperatorCount[]): WikiHomeRanking['ranking'] {
  const ranks = rankOperatorWikiTotals(rows, rows)
  return sortOperatorWikiMetricRows(rows, { key: 'total', direction: 'desc' })
    .slice(0, OPERATOR_WIKI_HOME_RANKING_LIMIT)
    .flatMap(({ operatorId, name, total }) => {
      const rank = ranks.get(operatorId)
      return rank === undefined || total === null ? [] : [{ rank, operatorId, name, count: total }]
    })
}

function rankWeek(days: readonly (readonly OperatorCount[])[]): WikiHomeRanking {
  // Each day has a row for every operator in the same roster order.
  const totals = days[0].map((operator, index) => {
    let total = 0
    for (const rows of days) {
      const count = rows[index].total
      if (count === null) return { ...operator, total: null }
      total += count
    }
    return { ...operator, total }
  })
  const { covered, eligible } = summarize(totals)
  return { covered, eligible, ranking: rank(totals) }
}

function getLatestHomeDate(views: OperatorWikiViewSnapshot, comments: OperatorWikiCommentSnapshot, previousDate: string) {
  const throughDate = getWikiAnalysisThroughDate(views, comments)
  return throughDate < previousDate ? throughDate : previousDate
}

export function calculateOperatorWikiHomeDashboard(
  operators: readonly OperatorWikiDisplayEntry[], views: OperatorWikiViewSnapshot,
  comments: OperatorWikiCommentSnapshot, history: WikiAnalysisHistory, now = Date.now(),
): OperatorWikiHomeDashboardData {
  const previousDate = getPreviousWikiDate(now)
  const latestDate = getLatestHomeDate(views, comments, previousDate)
  const readViewDay = createWikiAnalysisDailyViewReader(operators, views, history)
  const commentEntries = matchOperatorWikiDisplayEntries(operators, comments.entries)
  const earliestCommentDate = getWikiCommentRange(comments.throughDate, 30).start
  const days = getWikiAnalysisDates(latestDate, 7).map(date => {
    const commentRange = { start: date, end: date }
    const dateRetained = date >= earliestCommentDate
    const viewCounts: OperatorCount[] = []
    const commentCounts: OperatorCount[] = []
    for (const { operatorId, name } of operators) {
      viewCounts.push({ operatorId, name, total: readViewDay(operatorId, date) })
      commentCounts.push({ operatorId, name, total: dateRetained ? getWikiCommentCount(commentEntries.get(operatorId), commentRange) : null })
    }
    return { date, views: viewCounts, comments: commentCounts }
  })
  const latestDay = days[days.length - 1]
  return {
    previousDate,
    latestDate,
    days: days.map(({ date, views, comments }) => ({ date, views: summarize(views).total, comments: summarize(comments).total })),
    views: { ...summarize(latestDay.views), ranking: rank(latestDay.views) },
    comments: { ...summarize(latestDay.comments), ranking: rank(latestDay.comments) },
    weekly: {
      views: rankWeek(days.map(day => day.views)),
      comments: rankWeek(days.map(day => day.comments)),
    },
  }
}

export async function loadOperatorWikiHomeDashboard(signal?: AbortSignal): Promise<OperatorWikiHomeDashboardData> {
  const [roster, views, comments] = await Promise.all([
    loadOperatorWikiRoster(signal),
    loadOperatorWikiViewSnapshot(signal),
    loadOperatorWikiCommentSnapshot(signal),
  ])
  const now = Date.now()
  const throughDate = getLatestHomeDate(views, comments, getPreviousWikiDate(now))
  const history = await loadOperatorWikiAnalysisHistory(throughDate, signal)
  return calculateOperatorWikiHomeDashboard(buildOperatorWikiDisplayRoster([], roster.entries), views, comments, history, now)
}
