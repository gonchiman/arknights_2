import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { createZeroBasedValueAxis } from '../lib/chartValueAxis'
import { PRIMARY_NAV_GROUPS } from '../lib/navigation'
import { OPERATOR_WIKI_HOME_RANKING_LIMIT, type OperatorWikiHomeDashboardData } from '../lib/operatorWikiHomeDashboard'
import { AnalysisTabPanel, AnalysisTabs } from './AnalysisTabs'
import { PageOutputHeader } from './PageLayout'
import './WikiStatsTable.css'
import './OperatorWikiHomeDashboard.css'

export const OPERATOR_WIKI_HOME_TITLE = 'オペレーターWiki 日別合計'
export const OPERATOR_WIKI_HOME_DAILY_TABLE_LABEL = '日別の数値'
export const OPERATOR_WIKI_HOME_RANKING_LABEL = `上位${OPERATOR_WIKI_HOME_RANKING_LIMIT}人`
const NUMBER = new Intl.NumberFormat('ja-JP')
const DATE = new Intl.DateTimeFormat('ja-JP', { month: 'numeric', day: 'numeric', timeZone: 'UTC' })
const CHART_BASE_HEIGHT = 104
const DASHBOARD_CHART_ASPECT_RATIO = 3
export const OPERATOR_WIKI_HOME_METRICS = {
  views: { label: '閲覧数', unit: '回', countLabel: '回数', color: '#245ea8' },
  comments: { label: 'コメント数', unit: '件', countLabel: '件数', color: '#995029' },
} as const
const WIKI_PAGE = PRIMARY_NAV_GROUPS.flatMap(group => group.items).find(item => item.id === 'operator-wiki-views')

export type OperatorWikiHomeMetric = keyof typeof OPERATOR_WIKI_HOME_METRICS
type Days = OperatorWikiHomeDashboardData['days']
type Ranking = Pick<OperatorWikiHomeDashboardData[OperatorWikiHomeMetric], 'covered' | 'eligible' | 'ranking'>
const METRIC_KEYS = ['views', 'comments'] as const
const METRIC_TABS = METRIC_KEYS.map(metric => [metric, OPERATOR_WIKI_HOME_METRICS[metric].label] as const)

function formatDay(date: string) {
  return DATE.format(new Date(date))
}

function formatCount(value: number | null) {
  return value === null ? '未取得' : NUMBER.format(value)
}

export function OperatorWikiHomeTrendPlot({ days, metric, width, height, forImage = false }: {
  days: Days
  metric: OperatorWikiHomeMetric
  width: number
  height: number
  forImage?: boolean
}) {
  const { label, unit, color } = OPERATOR_WIKI_HOME_METRICS[metric]
  const axis = createZeroBasedValueAxis(Math.max(0, ...days.map(day => day[metric] ?? 0)))
  const scale = forImage ? Math.max(1, Math.min(width / 880, height / CHART_BASE_HEIGHT)) : 1
  const fontSize = 11 * scale
  const left = (Math.max(5, NUMBER.format(axis.maximum).length) * 7 + 8) * scale
  const right = width - 9 * scale
  const top = 9 * scale
  const bottom = height - 17 * scale
  const last = Math.max(0, days.length - 1)
  const x = (index: number) => left + (right - left) * index / Math.max(1, last)
  const y = (value: number) => bottom - (bottom - top) * value / axis.maximum
  const path = days.map((day, index) => {
    const count = day[metric]
    if (count === null) return ''
    return `${index === 0 || days[index - 1][metric] === null ? 'M' : 'L'} ${x(index)} ${y(count)}`
  }).join(' ')
  const dateTicks = [...new Set([0, Math.floor(last / 2), last])]
  const labelColor = forImage ? '#444' : 'var(--text-soft)'
  const gridColor = forImage ? '#d6d6d6' : 'var(--border)'

  return <svg className={forImage ? undefined : 'operator-wiki-home-chart'}
    width={width} height={height} viewBox={`0 0 ${width} ${height}`}
    role="img" aria-label={`${label}（${unit}）の7日間の推移`} fontSize={fontSize}>
    {axis.ticks.map(tick => <g key={tick}>
      <line x1={left} y1={y(tick)} x2={right} y2={y(tick)} stroke={gridColor} strokeWidth={scale} />
      <text x={left - 5 * scale} y={y(tick)} dy="0.32em" textAnchor="end"
        fill={labelColor}>{NUMBER.format(tick)}</text>
    </g>)}
    {dateTicks.map(index => days[index] && <text key={days[index].date}
      x={x(index)} y={bottom + 14 * scale}
      textAnchor={index === 0 ? 'start' : index === last ? 'end' : 'middle'} fill={labelColor}>
      {formatDay(days[index].date)}
    </text>)}
    <path d={path} fill="none" stroke={color} strokeWidth={2 * scale} strokeLinejoin="round" />
    {days.map((day, index) => {
      const count = day[metric]
      return count === null ? null : <circle key={day.date} cx={x(index)} cy={y(count)}
        r={(index === last ? 3.3 : 2) * scale} fill={color} />
    })}
  </svg>
}

function DashboardTrend({ days, metric }: {
  days: Days
  metric: OperatorWikiHomeMetric
}) {
  const plot = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(454)
  useEffect(() => {
    const node = plot.current
    if (!node) return
    const measure = () => setWidth(node.clientWidth || 454)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  const height = Math.max(CHART_BASE_HEIGHT, Math.round(width / DASHBOARD_CHART_ASPECT_RATIO))
  return <div className="operator-wiki-home-trend" data-metric={metric}>
    <div ref={plot} className="operator-wiki-home-plot">
      <OperatorWikiHomeTrendPlot days={days} metric={metric} width={width} height={height} />
    </div>
  </div>
}

function RankingTable({ metric, start, end, period, result, forImage, weekly }: {
  metric: OperatorWikiHomeMetric
  start?: string
  end: string
  period: string
  result: Ranking
  forImage: boolean
  weekly?: boolean
}) {
  const { label, countLabel } = OPERATOR_WIKI_HOME_METRICS[metric]
  return <div className={`operator-wiki-home-ranking-period${forImage ? ' wiki-stats-image' : ''}`}>
    <div className="operator-wiki-home-ranking-period-heading">
      <strong>{period}</strong>
      <span>{start && <><time dateTime={start}>{formatDay(start)}</time>〜</>}
        <time dateTime={end}>{formatDay(end)}</time>
      </span>
    </div>
    <table aria-label={`${label}の${period}${OPERATOR_WIKI_HOME_RANKING_LABEL}`}>
      <thead><tr>
        <th scope="col">順位</th>
        <th scope="col">オペレーター</th>
        <th scope="col">{countLabel}</th>
      </tr></thead>
      <tbody>{result.ranking.length ? result.ranking.map(entry => <tr key={entry.operatorId}>
        <td data-table-image-number={forImage || undefined}>{NUMBER.format(entry.rank)}</td>
        <th scope="row">{entry.name}</th>
        <td data-table-image-number={forImage || undefined}>{NUMBER.format(entry.count)}</td>
      </tr>) : <tr><td colSpan={3} className="operator-wiki-home-ranking-empty">データなし</td></tr>}</tbody>
    </table>
    {(weekly || forImage) && <p className="operator-wiki-home-ranking-coverage">
      {weekly ? '7日分取得' : '取得'} {NUMBER.format(result.covered)} / {NUMBER.format(result.eligible)}人
    </p>}
  </div>
}

export function OperatorWikiHomeRankingTables({ data, metric, forImage = false }: {
  data: OperatorWikiHomeDashboardData
  metric: OperatorWikiHomeMetric
  forImage?: boolean
}) {
  const dailyLabel = data.latestDate === data.previousDate ? '前日' : '最新集計日'
  return <div data-metric={metric} className={`operator-wiki-home-ranking-metric${forImage ? ' operator-wiki-home-rankings-image' : ''}`}>
    <div className="operator-wiki-home-ranking-periods">
      <RankingTable metric={metric} period={dailyLabel} end={data.latestDate} result={data[metric]} forImage={forImage} />
      <RankingTable metric={metric} period="直近7日" start={data.days[0]?.date} end={data.latestDate}
        result={data.weekly[metric]} forImage={forImage} weekly />
    </div>
  </div>
}

export function OperatorWikiHomeDailyTable({ days, forImage = false }: { days: Days; forImage?: boolean }) {
  const table = (
    <table aria-label="全オペレーターの日別合計">
      <thead>
        <tr>
          <th scope="col">日付</th>
          <th scope="col">閲覧数（回）</th>
          <th scope="col">コメント数（件）</th>
        </tr>
      </thead>
      <tbody>{days.map(day => <tr key={day.date}>
        <th scope="row"><time dateTime={day.date}>{formatDay(day.date)}</time></th>
        <td data-table-image-number={forImage && day.views !== null || undefined}>{formatCount(day.views)}</td>
        <td data-table-image-number={forImage && day.comments !== null || undefined}>{formatCount(day.comments)}</td>
      </tr>)}</tbody>
    </table>
  )
  return forImage
    ? <div className="wiki-stats-scroll wiki-stats-image operator-wiki-home-numbers">{table}</div>
    : <div className="wiki-stats-scroll operator-wiki-home-numbers" role="region" aria-label={OPERATOR_WIKI_HOME_DAILY_TABLE_LABEL} tabIndex={0}>{table}</div>
}

export function OperatorWikiHomeDashboard({ data, loading, error, metric, onMetricChange, actions, tableActions, rankingActions }: {
  data: OperatorWikiHomeDashboardData | null
  loading: boolean
  error: string | null
  metric: OperatorWikiHomeMetric
  onMetricChange: (metric: OperatorWikiHomeMetric) => void
  actions?: ReactNode
  tableActions?: ReactNode
  rankingActions?: ReactNode
}) {
  const headingId = useId()
  const metricId = `${headingId}-metric`
  const metricSegments = [OPERATOR_WIKI_HOME_TITLE, OPERATOR_WIKI_HOME_METRICS[metric].label]
  return <section className="operator-wiki-home-dashboard" aria-labelledby={headingId}>
    <PageOutputHeader band="section" segments={data ? metricSegments : [OPERATOR_WIKI_HOME_TITLE]} actions={actions}>
      <div className="operator-wiki-home-heading">
        <h2 id={headingId}>{OPERATOR_WIKI_HOME_TITLE}</h2>
        {data && <span className="operator-wiki-home-date">
          <time dateTime={data.latestDate}>{formatDay(data.latestDate)}</time> 集計（JST）
        </span>}
      </div>
    </PageOutputHeader>
    {error ? <p className="error-box" role="alert">{error}</p>
      : loading ? <p className="calculator-loading" role="status">読み込み中…</p>
      : data ? <div className="operator-wiki-home-trends">
        <AnalysisTabs tabs={METRIC_TABS} activeTab={metric} onChange={onMetricChange} idPrefix={metricId}
          label="Wiki集計の指標" appearance="underline" renderLabel={(key, title) => {
            const { total, covered, eligible } = data[key]
            return <>
              <span className="operator-wiki-home-metric-label">{title}</span>
              <span className="operator-wiki-home-total">
                <strong>{formatCount(total)}</strong>{total !== null && ` ${OPERATOR_WIKI_HOME_METRICS[key].unit}`}
              </span>
              <span className="operator-wiki-home-coverage">
                取得 {NUMBER.format(covered)} / {NUMBER.format(eligible)}人
              </span>
            </>
          }} />
        {METRIC_KEYS.map(key => <AnalysisTabPanel key={key} idPrefix={metricId} tab={key} activeTab={metric}>
          {key === metric && <>
            <DashboardTrend days={data.days} metric={metric} />
            <div className="operator-wiki-home-rankings-heading">
              <PageOutputHeader segments={[...metricSegments, OPERATOR_WIKI_HOME_RANKING_LABEL]} actions={rankingActions}>
                <h3>{OPERATOR_WIKI_HOME_RANKING_LABEL}</h3>
              </PageOutputHeader>
            </div>
            <OperatorWikiHomeRankingTables data={data} metric={metric} />
          </>}
        </AnalysisTabPanel>)}
      </div> : <p className="calculator-loading" role="status">集計データなし</p>}
    <div className="operator-wiki-home-footer">
      {data && <details>
        <summary>{OPERATOR_WIKI_HOME_DAILY_TABLE_LABEL}</summary>
        <PageOutputHeader segments={[OPERATOR_WIKI_HOME_TITLE, OPERATOR_WIKI_HOME_DAILY_TABLE_LABEL]} actions={tableActions} />
        <OperatorWikiHomeDailyTable days={data.days} />
      </details>}
      {WIKI_PAGE && <a href={WIKI_PAGE.href}>{WIKI_PAGE.label}<span aria-hidden="true"> →</span></a>}
    </div>
  </section>
}
