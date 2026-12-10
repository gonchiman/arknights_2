import type { ReactNode } from 'react'
import { placeChartEndLabels } from '../lib/comparisonChartEndLabels'
import { ADVANTAGE_OUTCOMES, DAMAGE_THREE_STATISTIC_COLORS } from '../lib/damageThreeAdvantageChart'
import type { EnemyOperatorVoteSummary, WeightedVotes } from '../lib/damageThreeEnemySpawnAdvantage'
import { wrapText } from '../lib/slideComposer'
import { DamageThreeAdvantageImageLegend } from './DamageThreeAdvantageChartImage'
import { formatAdvantagePercentage } from './DamageThreeSkillRankStatisticsTable'
import { estimatedBarChartTextWidth, useBarChartTextWidths } from './useBarChartTextWidths'

const FONT_SIZE = 15
const LINE_HEIGHT = 20
const BAR_HEIGHT = 34
const ROW_GAP = 18
const NAME_BAR_GAP = 5
const CALLOUT_HEIGHT = 23
const PADDING = 12
const VERTICAL_PADDING = 6
const SIDE_LABEL_WIDTH = 198
const SIDE_LABEL_GAP = 8
const SIDE_LABEL_BAR_HEIGHT = 47
const SIDE_LABEL_ROW_GAP = 12
const CHART_ONLY_BAR_HEIGHT = 77
const CHART_ONLY_ROW_GAP = 30
const CHART_ONLY_FONT_SIZE = 18
const CHART_ONLY_LINE_HEIGHT = 23
const AXIS_HEIGHT = 21
export const VOTE_PLOT_LEGEND_HEIGHT = 18

type VotePlotLayout = 'above-bar' | 'side-by-side' | 'list-with-table' | 'chart-only'

export interface VotePlotRow {
  key: string
  label: string
  votes: WeightedVotes
}

function voteSegments(votes: WeightedVotes) {
  let start = 0
  return ADVANTAGE_OUTCOMES.map(({ key, label, series }) => {
    const fraction = votes.count > 0 ? votes[key] / votes.count : 0
    const text = `${formatAdvantagePercentage(votes[key], votes.count)}%`
    const segment = { series, label, text, callout: `${label} ${text}`, start, fraction }
    start += fraction
    return segment
  })
}

function getSideLabeledBarLeft(width: number, labelWidth = SIDE_LABEL_WIDTH) {
  return Math.min(labelWidth, width / (labelWidth > SIDE_LABEL_WIDTH ? 3 : 4))
}

function getVotePlotLayout(voteRows: readonly VotePlotRow[], width: number, measure: (text: string) => number,
  layout: VotePlotLayout, labelWidth = SIDE_LABEL_WIDTH) {
  const sideLabels = layout !== 'above-bar'
  const showRowLabels = !sideLabels || labelWidth > 0
  const chartOnly = layout === 'chart-only'
  const compact = layout === 'list-with-table'
  const left = sideLabels ? 0 : PADDING
  const right = width - left
  const barLeft = sideLabels ? getSideLabeledBarLeft(width, labelWidth) : left
  const barWidth = right - barLeft
  const chartOnlyScale = Math.min(1, 3 / Math.max(1, voteRows.length))
  const barHeight = chartOnly ? Math.max(SIDE_LABEL_BAR_HEIGHT, Math.round(CHART_ONLY_BAR_HEIGHT * chartOnlyScale))
    : compact ? 32 : sideLabels ? SIDE_LABEL_BAR_HEIGHT : BAR_HEIGHT
  const rowGap = chartOnly ? Math.max(SIDE_LABEL_ROW_GAP, Math.round(CHART_ONLY_ROW_GAP * chartOnlyScale))
    : compact ? 8 : sideLabels ? SIDE_LABEL_ROW_GAP : ROW_GAP
  const fontSize = chartOnly ? CHART_ONLY_FONT_SIZE : FONT_SIZE
  const lineHeight = chartOnly ? CHART_ONLY_LINE_HEIGHT : compact ? 17 : LINE_HEIGHT
  const nameMeasure = { font: '', measureText: (text: string) => ({ width: Array.from(text).length * fontSize }) }
  const rows = voteRows.map(row => {
    const lines = showRowLabels ? wrapText(nameMeasure, row.label, sideLabels ? barLeft - SIDE_LABEL_GAP : barWidth) : []
    const marks = voteSegments(row.votes).map(segment => {
      const size = segment.fraction * barWidth
      const x = barLeft + segment.start * barWidth
      return { ...segment, x, size, center: x + size / 2, inside: measure(segment.text) * fontSize / 11 + 8 <= size }
    })
    const outside = row.votes.count > 0 ? marks.filter(mark => !mark.inside && (!sideLabels || mark.size > 0)) : []
    const maxLabelWidth = Math.max(0, ...outside.map(mark => measure(mark.callout) * 12 / 11))
    // Use the same ordered endpoint placement as line charts, along the horizontal axis.
    const callouts = placeChartEndLabels(outside.map(mark => ({ id: mark.series, y: mark.center })),
      barLeft + maxLabelWidth / 2, right - maxLabelWidth / 2, maxLabelWidth + 8)
    const calloutHeight = outside.length ? CALLOUT_HEIGHT : 0
    const nameHeight = lines.length * lineHeight
    const barTop = sideLabels ? Math.max(0, (nameHeight - barHeight) / 2) : nameHeight + NAME_BAR_GAP
    const nameTop = sideLabels ? Math.max(0, (barHeight - nameHeight) / 2) : 0
    const rowHeight = Math.max(nameTop + nameHeight, barTop + barHeight + calloutHeight)
    return { row, lines, marks, callouts, rowHeight, barTop, nameTop }
  })
  const gapHeight = Math.max(0, rows.length - 1) * rowGap
  const contentHeight = rows.length ? rows.reduce((total, row) => total + row.rowHeight, gapHeight) : barHeight
  const naturalHeight = contentHeight + 2 * VERTICAL_PADDING + (sideLabels ? AXIS_HEIGHT : 0)
  return { left, barLeft, barHeight, right, rowGap, fontSize, lineHeight, sideLabels, naturalHeight, rows }
}

export function getVoteRowsImageHeight(rows: readonly VotePlotRow[], layout: VotePlotLayout, labelWidth?: number) {
  // Reserve room for callouts before fonts load at the narrowest export width.
  return getVotePlotLayout(rows, 928, text => estimatedBarChartTextWidth(text) + 4, layout, labelWidth).naturalHeight
}

export function VoteRowsImagePlot({ voteRows, title, width, height, layout, labelWidth, skillRows = false }: {
  voteRows: readonly VotePlotRow[]
  title: string
  width: number
  height?: number
  layout: VotePlotLayout
  labelWidth?: number
  skillRows?: boolean
}) {
  const labels = voteRows.flatMap(({ votes }) => voteSegments(votes).flatMap(({ text, callout }) => [text, callout]))
  const measure = useBarChartTextWidths(labels)
  const { left, barLeft, barHeight, right, rowGap, fontSize, lineHeight, sideLabels, naturalHeight, rows } =
    getVotePlotLayout(voteRows, width, measure, layout, labelWidth)
  const plotHeight = Math.max(height ?? naturalHeight, naturalHeight)
  const extraPerRow = (plotHeight - naturalHeight) / Math.max(1, rows.length)
  const axisY = plotHeight - AXIS_HEIGHT / 2
  let top = VERTICAL_PADDING + extraPerRow / 2
  return <svg width={width} height={plotHeight} viewBox={`0 0 ${width} ${plotHeight}`}
    role="img" aria-label={title} fill="#333" fontSize={fontSize}
    fontWeight="600" style={{ fontVariantNumeric: 'tabular-nums' }}>
    <desc>{rows.map(({ row, marks }) => `${row.label}、${row.votes.count > 0
      ? marks.map(mark => mark.callout).join('、') : '対象なし'}`).join('。')}</desc>
    {rows.length === 0 && <text x={barLeft} y={(plotHeight - (sideLabels ? AXIS_HEIGHT : 0)) / 2} dominantBaseline="central">対象なし</text>}
    {rows.map(({ row, lines, marks, callouts, rowHeight, barTop: barOffset, nameTop }) => {
      const firstNameY = top + nameTop + lineHeight / 2
      const barTop = top + barOffset
      const centerY = barTop + barHeight / 2
      const barBottom = barTop + barHeight
      top += rowHeight + rowGap + extraPerRow
      const visibleMarks = sideLabels ? marks.filter(mark => mark.size > 0) : marks
      return <g key={row.key} data-skill={skillRows ? row.key : undefined}
        data-vote-row={skillRows ? undefined : row.key} aria-hidden="true">
        {lines.length > 0 && <text dominantBaseline="central">{lines.map((line, index) =>
          <tspan key={index} x={left} y={firstNameY + index * lineHeight}>{line}</tspan>)}</text>}
        {row.votes.count > 0 ? visibleMarks.map(mark => {
          const callout = callouts.find(item => item.id === mark.series)
          return <g key={mark.series} textAnchor="middle">
            <rect data-series={mark.series} x={mark.x} y={barTop} width={mark.size} height={barHeight}
              fill={DAMAGE_THREE_STATISTIC_COLORS[mark.series]} />
            {callout ? <>
              <line x1={mark.center} y1={barBottom} x2={callout.y} y2={barBottom + 7} stroke="#777" />
              <text x={callout.y} y={barBottom + 20} fontSize={12}>{mark.callout}</text>
            </> : <text x={mark.center} y={centerY} dominantBaseline="central"
              fill={mark.series === 'tie' ? '#222' : '#fff'}>{mark.text}</text>}
          </g>
        }) : <text x={barLeft} y={centerY} dominantBaseline="central">対象なし</text>}
      </g>
    })}
    {sideLabels && <g dominantBaseline="central" fill="#555" fontSize={11} fontWeight="400" aria-hidden="true">
      {barLeft > left && <text x={left} y={axisY}>得票率</text>}
      <text x={barLeft} y={axisY}>0%</text>
      <text x={(barLeft + right) / 2} y={axisY} textAnchor="middle">50%</text>
      <text x={right} y={axisY} textAnchor="end">100%</text>
    </g>}
  </svg>
}

export function VotePlotWithLegend({ width, labelWidth, children }: { width: number; labelWidth?: number; children: ReactNode }) {
  return <div style={{ display: 'grid' }}>
    <div className="chart-image-frame-legends" style={{ paddingInlineStart: getSideLabeledBarLeft(width, labelWidth) }}>
      <DamageThreeAdvantageImageLegend />
    </div>
    {children}
  </div>
}

function operatorSkillVoteRows(operator: EnemyOperatorVoteSummary): VotePlotRow[] {
  return operator.skills.map(({ key, skillIndex, skillName, votes }) => ({ key, label: `S${skillIndex} ${skillName}`, votes }))
}

export function getOperatorSkillVoteImageHeight(operator: EnemyOperatorVoteSummary, layout: VotePlotLayout = 'above-bar') {
  return getVoteRowsImageHeight(operatorSkillVoteRows(operator), layout)
}

export function OperatorSkillVoteImagePlot({ operator, width, height, layout = 'above-bar' }: {
  operator: EnemyOperatorVoteSummary
  width: number
  height?: number
  layout?: VotePlotLayout
}) {
  return <VoteRowsImagePlot voteRows={operatorSkillVoteRows(operator)} title={`${operator.operatorName}のスキル別得票率`}
    width={width} height={height} layout={layout} skillRows />
}
