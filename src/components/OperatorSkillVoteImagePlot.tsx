import { placeChartEndLabels } from '../lib/comparisonChartEndLabels'
import { ADVANTAGE_OUTCOMES, DAMAGE_THREE_STATISTIC_COLORS } from '../lib/damageThreeAdvantageChart'
import type { EnemyOperatorVoteSummary, EnemySkillVoteSummary } from '../lib/damageThreeEnemySpawnAdvantage'
import { wrapText } from '../lib/slideComposer'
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
const AXIS_HEIGHT = 21

function skillNameLines(skill: EnemySkillVoteSummary, width: number) {
  const name = `S${skill.skillIndex} ${skill.skillName}`
  return wrapText({ font: '', measureText: text => ({ width: Array.from(text).length * FONT_SIZE }) }, name, width)
}

function skillSegments(skill: EnemySkillVoteSummary) {
  let start = 0
  return ADVANTAGE_OUTCOMES.map(({ key, label, series }) => {
    const fraction = skill.votes.count > 0 ? skill.votes[key] / skill.votes.count : 0
    const text = `${formatAdvantagePercentage(skill.votes[key], skill.votes.count)}%`
    const segment = { series, label, text, callout: `${label} ${text}`, start, fraction }
    start += fraction
    return segment
  })
}

function getVotePlotLayout(operator: EnemyOperatorVoteSummary, width: number, measure: (text: string) => number, sideLabels: boolean) {
  const left = sideLabels ? 0 : PADDING
  const right = width - left
  const barLeft = sideLabels ? Math.min(SIDE_LABEL_WIDTH, width / 4) : left
  const barWidth = right - barLeft
  const barHeight = sideLabels ? SIDE_LABEL_BAR_HEIGHT : BAR_HEIGHT
  const rowGap = sideLabels ? SIDE_LABEL_ROW_GAP : ROW_GAP
  const rows = operator.skills.map(skill => {
    const lines = skillNameLines(skill, sideLabels ? barLeft - SIDE_LABEL_GAP : barWidth)
    const marks = skillSegments(skill).map(segment => {
      const size = segment.fraction * barWidth
      const x = barLeft + segment.start * barWidth
      return { ...segment, x, size, center: x + size / 2, inside: measure(segment.text) * FONT_SIZE / 11 + 8 <= size }
    })
    const outside = skill.votes.count > 0 ? marks.filter(mark => !mark.inside && (!sideLabels || mark.size > 0)) : []
    const maxLabelWidth = Math.max(0, ...outside.map(mark => measure(mark.callout) * 12 / 11))
    // Use the same ordered endpoint placement as line charts, along the horizontal axis.
    const callouts = placeChartEndLabels(outside.map(mark => ({ id: mark.series, y: mark.center })),
      barLeft + maxLabelWidth / 2, right - maxLabelWidth / 2, maxLabelWidth + 8)
    const calloutHeight = outside.length ? CALLOUT_HEIGHT : 0
    const nameHeight = lines.length * LINE_HEIGHT
    const barTop = sideLabels ? Math.max(0, (nameHeight - barHeight) / 2) : nameHeight + NAME_BAR_GAP
    const nameTop = sideLabels ? Math.max(0, (barHeight - nameHeight) / 2) : 0
    const rowHeight = Math.max(nameTop + nameHeight, barTop + barHeight + calloutHeight)
    return { skill, lines, marks, callouts, rowHeight, barTop, nameTop }
  })
  const gapHeight = Math.max(0, rows.length - 1) * rowGap
  const contentHeight = rows.length ? rows.reduce((total, row) => total + row.rowHeight, gapHeight) : barHeight
  const naturalHeight = contentHeight + 2 * VERTICAL_PADDING + (sideLabels ? AXIS_HEIGHT : 0)
  return { left, barLeft, barHeight, right, rowGap, naturalHeight, rows }
}

export function getOperatorSkillVoteImageHeight(operator: EnemyOperatorVoteSummary, sideLabels = false) {
  // Reserve room for callouts before fonts load at the narrowest export width.
  return getVotePlotLayout(operator, 928, text => estimatedBarChartTextWidth(text) + 4, sideLabels).naturalHeight
}

export function OperatorSkillVoteImagePlot({ operator, width, height, sideLabels = false }: {
  operator: EnemyOperatorVoteSummary
  width: number
  height?: number
  sideLabels?: boolean
}) {
  const labels = operator.skills.flatMap(skill => skillSegments(skill).flatMap(({ text, callout }) => [text, callout]))
  const measure = useBarChartTextWidths(labels)
  const { left, barLeft, barHeight, right, rowGap, naturalHeight, rows } = getVotePlotLayout(operator, width, measure, sideLabels)
  const plotHeight = Math.max(height ?? naturalHeight, naturalHeight)
  const extraPerRow = (plotHeight - naturalHeight) / Math.max(1, rows.length)
  const axisY = plotHeight - AXIS_HEIGHT / 2
  let top = VERTICAL_PADDING + extraPerRow / 2
  return <svg width={width} height={plotHeight} viewBox={`0 0 ${width} ${plotHeight}`}
    role="img" aria-label={`${operator.operatorName}のスキル別得票率`} fill="#333" fontSize={FONT_SIZE}
    fontWeight="600" style={{ fontVariantNumeric: 'tabular-nums' }}>
    <desc>{rows.map(({ skill, marks }) => `S${skill.skillIndex} ${skill.skillName}、${skill.votes.count > 0
      ? marks.map(mark => mark.callout).join('、') : '対象なし'}`).join('。')}</desc>
    {rows.length === 0 && <text x={barLeft} y={(plotHeight - (sideLabels ? AXIS_HEIGHT : 0)) / 2} dominantBaseline="central">対象なし</text>}
    {rows.map(({ skill, lines, marks, callouts, rowHeight, barTop: barOffset, nameTop }) => {
      const firstNameY = top + nameTop + LINE_HEIGHT / 2
      const barTop = top + barOffset
      const centerY = barTop + barHeight / 2
      const barBottom = barTop + barHeight
      top += rowHeight + rowGap + extraPerRow
      const visibleMarks = sideLabels ? marks.filter(mark => mark.size > 0) : marks
      return <g key={skill.key} data-skill={skill.key} aria-hidden="true">
        <text dominantBaseline="central">{lines.map((line, index) =>
          <tspan key={index} x={left} y={firstNameY + index * LINE_HEIGHT}>{line}</tspan>)}</text>
        {skill.votes.count > 0 ? visibleMarks.map(mark => {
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
      <text x={left} y={axisY}>得票率</text>
      <text x={barLeft} y={axisY}>0%</text>
      <text x={(barLeft + right) / 2} y={axisY} textAnchor="middle">50%</text>
      <text x={right} y={axisY} textAnchor="end">100%</text>
    </g>}
  </svg>
}
