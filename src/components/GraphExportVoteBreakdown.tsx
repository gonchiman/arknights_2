import { ADVANTAGE_LEGEND, ADVANTAGE_OUTCOMES } from '../lib/damageThreeAdvantageChart'
import { placeChartEndLabels } from '../lib/comparisonChartEndLabels'
import type { WeightedVotes } from '../lib/damageThreeEnemySpawnAdvantage'
import type { DamageCalculatorThreeAttributeChartImageSnapshot } from './DamageCalculatorThreeAttributeChartImageDialog'
import { VoteShareStrip } from './DamageThreeEnemyAdvantageViews'
import { fractionalVoteNote, VOTE_NUMBER, votePercentage } from './DamageThreeOperatorVoteTables'
import { VOTE_EXPORT_WIDTH } from './GraphExportVoteTable'
import { VoteOutcomeRows } from './PhysicalArtsVoteTables'
import { useBarChartTextWidths } from './useBarChartTextWidths'
import './GraphExportVoteBreakdown.css'

const BAR_HEIGHT = 88
const LABEL_SIZE = 20
const RATE_SIZE = 28
const CALLOUT_SIZE = 12
const AXIS_OFFSET = 19
const CALLOUT_HEIGHT = 25
const AXIS_PADDING = 6
const PLOT_HEIGHT = BAR_HEIGHT + AXIS_OFFSET + AXIS_PADDING
// Space for the five rows, the gap above the table, and the inset below the title.
const TABLE_BLOCK_HEIGHT = 242

function VoteBreakdownImagePlot({ votes, width }: { votes: WeightedVotes; width: number }) {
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
    const labelWidth = Math.max(measure(segment.label) * LABEL_SIZE / 11, measure(segment.rate) * RATE_SIZE / 11)
    return { ...segment, size, center, inside: size >= labelWidth + 8 }
  }).filter(mark => mark.size > 0)
  const outside = marks.filter(mark => !mark.inside)
  const calloutWidth = Math.max(0, ...outside.map(mark => measure(mark.callout) * CALLOUT_SIZE / 11))
  const callouts = placeChartEndLabels(outside.map(mark => ({ id: mark.key, y: mark.center })),
    calloutWidth / 2 + 2, width - calloutWidth / 2 - 2, calloutWidth + 8)
  const axisY = BAR_HEIGHT + AXIS_OFFSET + (callouts.length ? CALLOUT_HEIGHT : 0)

  return <svg width={width} height={axisY + AXIS_PADDING} role="img" aria-label="属性別の得票率"
    fill="#444" fontSize={11} style={{ fontVariantNumeric: 'tabular-nums' }}>
    <desc>{segments.map(segment => segment.callout).join('、')}</desc>
    <g aria-hidden="true">
      <VoteShareStrip votes={votes} barY={0} barHeight={BAR_HEIGHT} />
      {marks.map(mark => {
        const callout = callouts.find(label => label.id === mark.key)
        return callout ? <g key={mark.key} textAnchor="middle">
          <line x1={mark.center} y1={BAR_HEIGHT} x2={callout.y} y2={BAR_HEIGHT + 8} stroke="#777" />
          <text x={callout.y} y={BAR_HEIGHT + 22} fontSize={CALLOUT_SIZE}>{mark.callout}</text>
        </g> : <g key={mark.key} textAnchor="middle" dominantBaseline="central"
          fill={mark.series === 'tie' ? '#222' : '#fff'} fontWeight="600">
          <text x={mark.center} y={28} fontSize={LABEL_SIZE}>{mark.label}</text>
          <text x={mark.center} y={57} fontSize={RATE_SIZE}>{mark.rate}</text>
        </g>
      })}
      <text x={0} y={axisY}>0%</text>
      <text x={width / 2} y={axisY} textAnchor="middle">50%</text>
      <text x={width} y={axisY} textAnchor="end">100%</text>
    </g>
  </svg>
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

export function createGraphExportVoteBreakdownImage({ title, votes, conditions, filenameParts, showTable }: {
  title: string
  votes: WeightedVotes
  conditions: readonly string[]
  filenameParts: readonly string[]
  showTable: boolean
}): DamageCalculatorThreeAttributeChartImageSnapshot {
  const total = VOTE_NUMBER.format(votes.count)
  const plotHeight = PLOT_HEIGHT + CALLOUT_HEIGHT
  return {
    title,
    conditions: showTable ? [] : [`有効票 ${total}票`],
    filenameParts,
    footerNote: [conditions.join('・'), fractionalVoteNote([votes], showTable ? 'votes' : 'rate')].filter(Boolean).join('\n'),
    outputWidth: VOTE_EXPORT_WIDTH,
    naturalChartHeight: showTable ? plotHeight + TABLE_BLOCK_HEIGHT : plotHeight,
    axisTitle: '',
    className: showTable ? 'graph-export-vote-image has-vote-table' : 'graph-export-vote-image',
    legend: null,
    chart: ({ width }) => <div className="graph-export-vote-image-content">
      {votes.count > 0 ? <VoteBreakdownImagePlot votes={votes} width={width} />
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
