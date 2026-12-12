import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { createZeroBasedValueAxis } from '../lib/chartValueAxis'
import { PRIMARY_NAV_GROUPS } from '../lib/navigation'
import type { OperatorWikiHomeDashboardData } from '../lib/operatorWikiHomeDashboard'
import { PageOutputHeader } from './PageLayout'
import './WikiStatsTable.css'
import './OperatorWikiHomeDashboard.css'

export const OPERATOR_WIKI_HOME_TITLE = 'オペレーターWiki 日別合計'
export const OPERATOR_WIKI_HOME_DAILY_TABLE_LABEL = '日別の数値'
export const OPERATOR_WIKI_HOME_RANKING_LABEL = '上位3人'
const NUMBER = new Intl.NumberFormat('ja-JP')
const DATE = new Intl.DateTimeFormat('ja-JP', { month: 'numeric', day: 'numeric', timeZone: 'UTC' })
const CHART_HEIGHT = 104
const METRICS = {
  views: { label: '閲覧数', unit: '回', countLabel: '回数', color: '#245ea8' },
  comments: { label: 'コメント数', unit: '件', countLabel: '件数', color: '#995029' },
} as const
const WIKI_PAGE = PRIMARY_NAV_GROUPS.flatMap(group => group.items).find(item => item.id === 'operator-wiki-views')

type Metric = keyof typeof METRICS
type Days = OperatorWikiHomeDashboardData['days']
type Ranking = Pick<OperatorWikiHomeDashboardData[Metric], 'covered' | 'eligible' | 'ranking'>

function formatDay(date: string) {
  return DATE.format(new Date(date))
}

function formatCount(value: number | null) {
  return value === null ? '未取得' : NUMBER.format(value)
}

export function OperatorWikiHomeTrendPlot({ days, metric, width, height, forImage = false }: {
  days: Days
  metric: Metric
  width: number
  height: number
  forImage?: boolean
}) {
  const { label, unit, color } = METRICS[metric]
  const axis = createZeroBasedValueAxis(Math.max(0, ...days.map(day => day[metric] ?? 0)))
  const scale = forImage ? Math.max(1, Math.min(width / 435, height / CHART_HEIGHT)) : 1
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

function DashboardTrend({ days, metric, result }: {
  days: Days
  metric: Metric
  result: OperatorWikiHomeDashboardData[Metric]
}) {
  const { label, unit } = METRICS[metric]
  const headingId = useId()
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

  return <section className="operator-wiki-home-trend" data-metric={metric} aria-labelledby={headingId}>
    <div className="operator-wiki-home-metric">
      <h3 id={headingId}>{label}</h3>
      <span className="operator-wiki-home-total">
        <strong>{formatCount(result.total)}</strong>{result.total !== null && ` ${unit}`}
      </span>
      <span className="operator-wiki-home-coverage">
        取得 {NUMBER.format(result.covered)} / {NUMBER.format(result.eligible)}人
      </span>
    </div>
    <div ref={plot} className="operator-wiki-home-plot">
      <OperatorWikiHomeTrendPlot days={days} metric={metric} width={width} height={CHART_HEIGHT} />
    </div>
  </section>
}

function RankingTable({ metric, start, end, period, result, forImage, weekly }: {
  metric: Metric
  start?: string
  end: string
  period: string
  result: Ranking
  forImage: boolean
  weekly?: boolean
}) {
  const { label, countLabel } = METRICS[metric]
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

export function OperatorWikiHomeRankingTables({ data, forImage = false }: {
  data: OperatorWikiHomeDashboardData
  forImage?: boolean
}) {
  const dailyLabel = data.latestDate === data.previousDate ? '前日' : '最新集計日'
  return <div className={`operator-wiki-home-rankings${forImage ? ' operator-wiki-home-rankings-image' : ''}`}>
    {(['views', 'comments'] as const).map(metric => <div key={metric} data-metric={metric} className="operator-wiki-home-ranking-metric">
      {forImage && <h3>{METRICS[metric].label}</h3>}
      <div className="operator-wiki-home-ranking-periods">
        <RankingTable metric={metric} period={dailyLabel} end={data.latestDate} result={data[metric]} forImage={forImage} />
        <RankingTable metric={metric} period="直近7日" start={data.days[0]?.date} end={data.latestDate}
          result={data.weekly[metric]} forImage={forImage} weekly />
      </div>
    </div>)}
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

export function OperatorWikiHomeDashboard({ data, loading, error, actions, tableActions, rankingActions }: {
  data: OperatorWikiHomeDashboardData | null
  loading: boolean
  error: string | null
  actions?: ReactNode
  tableActions?: ReactNode
  rankingActions?: ReactNode
}) {
  const headingId = useId()
  return <section className="operator-wiki-home-dashboard" aria-labelledby={headingId}>
    <PageOutputHeader band="section" segments={[OPERATOR_WIKI_HOME_TITLE]} actions={actions}>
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
        <DashboardTrend days={data.days} metric="views" result={data.views} />
        <DashboardTrend days={data.days} metric="comments" result={data.comments} />
        <div className="operator-wiki-home-rankings-heading">
          <PageOutputHeader segments={[OPERATOR_WIKI_HOME_TITLE, OPERATOR_WIKI_HOME_RANKING_LABEL]} actions={rankingActions}>
            <h3>{OPERATOR_WIKI_HOME_RANKING_LABEL}</h3>
          </PageOutputHeader>
        </div>
        <OperatorWikiHomeRankingTables data={data} />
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
