import { ADVANTAGE_LEGEND, ADVANTAGE_OUTCOMES } from '../lib/damageThreeAdvantageChart'
import { placeChartEndLabels } from '../lib/comparisonChartEndLabels'
import type { WeightedVotes } from '../lib/damageThreeEnemySpawnAdvantage'
import { VoteShareStrip } from './DamageThreeEnemyAdvantageViews'
import { VOTE_NUMBER, votePercentage } from './DamageThreeOperatorVoteTables'
import { VoteOutcomeRows } from './PhysicalArtsVoteTables'
import { useBarChartTextWidths } from './useBarChartTextWidths'
import './GraphExportVoteBreakdown.css'

const BAR_HEIGHT = 72
const LABEL_SIZE = 14
const RATE_SIZE = 24
const CALLOUT_SIZE = 12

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
  const axisY = BAR_HEIGHT + (callouts.length ? 40 : 17)

  return <svg width={width} height={axisY + 5} role="img" aria-label="属性別の得票率"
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
          <text x={mark.center} y={23} fontSize={LABEL_SIZE}>{mark.label}</text>
          <text x={mark.center} y={48} fontSize={RATE_SIZE}>{mark.rate}</text>
        </g>
      })}
      <text x={0} y={axisY}>0%</text>
      <text x={width} y={axisY} textAnchor="end">100%</text>
    </g>
  </svg>
}

export function GraphExportVoteBreakdown({ votes, title, exportWidth }: { votes: WeightedVotes; title: string; exportWidth?: number }) {
  return <div className="graph-export-vote-data">
    {exportWidth === undefined && <div className="graph-export-vote-total">有効票 {VOTE_NUMBER.format(votes.count)}票</div>}
    {votes.count > 0 && (exportWidth === undefined
      ? <svg width="100%" height="24" role="img" aria-label="属性別の得票率">
        <desc>{ADVANTAGE_OUTCOMES.map(({ key, label }) => label + ' ' + votePercentage(votes[key], votes.count)).join('、')}</desc>
        <VoteShareStrip votes={votes} barY={0} barHeight={24} />
      </svg>
      : <VoteBreakdownImagePlot votes={votes} width={exportWidth} />)}
    <table className="damage-two-table graph-export-vote-table" aria-label={title}>
      <thead><tr><th scope="col">{ADVANTAGE_LEGEND}</th><th scope="col">得票数（票）</th><th scope="col">得票率</th></tr></thead>
      <VoteOutcomeRows votes={votes} showSwatches={exportWidth === undefined} shortLabels />
    </table>
  </div>
}
