import { ADVANTAGE_LEGEND, ADVANTAGE_OUTCOMES } from '../lib/damageThreeAdvantageChart'
import { placeChartEndLabels } from '../lib/comparisonChartEndLabels'
import type { WeightedVotes } from '../lib/damageThreeEnemySpawnAdvantage'
import type { DamageCalculatorThreeAttributeChartImageSnapshot } from './DamageCalculatorThreeAttributeChartImageDialog'
import { VoteShareStrip } from './DamageThreeEnemyAdvantageViews'
import { fractionalVoteNote, VOTE_NUMBER, votePercentage } from './DamageThreeOperatorVoteTables'
import { VOTE_EXPORT_WIDTH } from './GraphExportVoteTable'
import { VoteOutcomeRows } from './PhysicalArtsVoteTables'
import { useBarChartTextWidths } from './useBarChartTextWidths'
import { usePlotWidth } from './usePlotWidth'
import './GraphExportVoteBreakdown.css'

const IMAGE_PLOT = { barHeight: 88, labelSize: 20, rateSize: 28, labelY: 28, rateY: 57 }
const SCREEN_PLOT = { barHeight: 64, labelSize: 14, rateSize: 21, labelY: 19, rateY: 42 }
const CALLOUT_SIZE = 12
const AXIS_OFFSET = 19
const CALLOUT_HEIGHT = 25
const AXIS_PADDING = 6
const PLOT_HEIGHT = IMAGE_PLOT.barHeight + AXIS_OFFSET + AXIS_PADDING
// Space for the five rows, the gap above the table, and the inset below the title.
const TABLE_BLOCK_HEIGHT = 242

function VoteBreakdownPlot({ votes, width, screen = false }: { votes: WeightedVotes; width: number; screen?: boolean }) {
  const { barHeight, labelSize, rateSize, labelY, rateY } = screen ? SCREEN_PLOT : IMAGE_PLOT
  const segments = ADVANTAGE_OUTCOMES.map(outcome => {
    const rate = votePercentage(votes[outcome.key], votes.count)
    return { ...outcome, rate, callout: `${outcome.label} ${rate}` }
  })
  const measure = useBarChartTextWidths(segments.flatMap(({ label, rate, callout }) => [label, rate, callout]))
  let offset = 0
  const marks = segments.map(segment => {
    const size = width * votes[segment.key] / votes.count
    const center = offset + size / 2
    offset += size
    const labelWidth = Math.max(measure(segment.label) * labelSize / 11, measure(segment.rate) * rateSize / 11)
    // Keep the tie annotation below the bar as the enemy selection changes.
    const inside = !(screen && segment.series === 'tie') && size >= labelWidth + 8
    return { ...segment, size, center, inside }
  }).filter(mark => screen || mark.size > 0)
  const outside = marks.filter(mark => !mark.inside)
  const calloutWidth = Math.max(0, ...outside.map(mark => measure(mark.callout) * CALLOUT_SIZE / 11))
  const callouts = placeChartEndLabels(outside.map(mark => ({ id: mark.key, y: mark.center })),
    calloutWidth / 2 + 2, width - calloutWidth / 2 - 2, calloutWidth + 8)
  const axisY = barHeight + AXIS_OFFSET + (callouts.length ? CALLOUT_HEIGHT : 0)

  return <svg width={width} height={axisY + AXIS_PADDING} role="img" aria-label="属性別の得票率"
    fill={screen ? 'var(--text-soft)' : '#444'} fontSize={11} style={{ fontVariantNumeric: 'tabular-nums' }}>
    <desc>{segments.map(segment => segment.callout).join('、')}</desc>
    <g aria-hidden="true">
      <VoteShareStrip votes={votes} barY={0} barHeight={barHeight} />
      {marks.map(mark => {
        const callout = callouts.find(label => label.id === mark.key)
        return callout ? <g key={mark.key} textAnchor="middle">
          <line x1={mark.center} y1={barHeight} x2={callout.y} y2={barHeight + 8} stroke="#777" />
          <text x={callout.y} y={barHeight + 22} fontSize={CALLOUT_SIZE}>{mark.callout}</text>
        </g> : <g key={mark.key} textAnchor="middle" dominantBaseline="central"
          fill={mark.series === 'tie' ? '#222' : '#fff'} fontWeight="600">
          <text x={mark.center} y={labelY} fontSize={labelSize}>{mark.label}</text>
          <text x={mark.center} y={rateY} fontSize={rateSize}>{mark.rate}</text>
        </g>
      })}
      <text x={0} y={axisY}>0%</text>
      <text x={width / 2} y={axisY} textAnchor="middle">50%</text>
      <text x={width} y={axisY} textAnchor="end">100%</text>
    </g>
  </svg>
}

export function OverallVoteChart({ votes }: { votes: WeightedVotes }) {
  const [ref, width] = usePlotWidth()
  return <div ref={ref} className="physical-arts-overall-chart">
    {votes.count > 0 && <VoteBreakdownPlot votes={votes} width={width} screen />}
  </div>
}

export function GraphExportVoteBreakdown({ votes, title }: { votes: WeightedVotes; title: string }) {
  return <div className="graph-export-vote-data">
    <div className="graph-export-vote-total">有効票 {VOTE_NUMBER.format(votes.count)}票</div>
    {votes.count > 0 && <svg width="100%" height="24" role="img" aria-label="属性別の得票率">
      <desc>{ADVANTAGE_OUTCOMES.map(({ key, label }) => label + ' ' + votePercentage(votes[key], votes.count)).join('、')}</desc>
      <VoteShareStrip votes={votes} barY={0} barHeight={24} />
    </svg>}
    <table className="damage-two-table graph-export-vote-table" aria-label={title}>
      <thead><tr><th scope="col">{ADVANTAGE_LEGEND}</th><th scope="col">得票数（票）</th><th scope="col">得票率</th></tr></thead>
      <VoteOutcomeRows votes={votes} showSwatches />
    </table>
  </div>
}

export function createGraphExportVoteBreakdownImage({ title, titleContent, votes, conditions, filenameParts, showTable }: {
  title: string
  titleContent?: DamageCalculatorThreeAttributeChartImageSnapshot['titleContent']
  votes: WeightedVotes
  conditions: readonly string[]
  filenameParts: readonly string[]
  showTable: boolean
}): DamageCalculatorThreeAttributeChartImageSnapshot {
  const total = VOTE_NUMBER.format(votes.count)
  const plotHeight = PLOT_HEIGHT + CALLOUT_HEIGHT
  return {
    title,
    titleContent,
    conditions: showTable ? [] : [`有効票 ${total}票`],
    filenameParts,
    footerNote: [conditions.join('・'), fractionalVoteNote([votes], showTable ? 'votes' : 'rate')].filter(Boolean).join('\n'),
    outputWidth: VOTE_EXPORT_WIDTH,
    naturalChartHeight: showTable ? plotHeight + TABLE_BLOCK_HEIGHT : plotHeight,
    axisTitle: '',
    className: showTable ? 'graph-export-vote-image has-vote-table' : 'graph-export-vote-image',
    legend: null,
    chart: ({ width }) => <div className="graph-export-vote-image-content">
      {votes.count > 0 ? <VoteBreakdownPlot votes={votes} width={width} />
        : <div className="graph-export-vote-empty" style={{ minHeight: PLOT_HEIGHT }}>対象なし</div>}
      {showTable && <table className="damage-two-table graph-export-vote-table" aria-label={title}>
        <colgroup><col /><col /><col /></colgroup>
        <thead><tr><th scope="col">判定</th><th scope="col">得票数（票）</th><th scope="col">得票率</th></tr></thead>
        <VoteOutcomeRows votes={votes} />
        <tfoot><tr><th scope="row">有効票</th><td data-table-image-number>{total}</td>
          <td data-table-image-number>{votes.count > 0 ? '100%' : '—'}</td></tr></tfoot>
      </table>}
    </div>,
  }
}
