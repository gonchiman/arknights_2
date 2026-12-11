import { DAMAGE_THREE_STATISTIC_COLORS } from '../lib/damageThreeAdvantageChart'
import { RELATIVE_DAMAGE_MARGIN_BIN_WIDTH, type RelativeDamageMarginResult } from '../lib/physicalArtsRelativeDamageMargin'
import { getRelativeDamageOutputLabel, type RelativeDamageOutputSelection } from '../lib/physicalArtsRelativeDamageOutput'
import { createAdaptiveLinearTicks, createValueScale } from '../lib/statisticsChartScale'
import { VOTE_NUMBER, votePercentage } from './DamageThreeOperatorVoteTables'
import './DamageCalculatorTwo.css'
import './PhysicalArtsRelativeDamageMargin.css'

const X_TICKS = createAdaptiveLinearTicks(-100, 100, 4)
const X_SCALE = createValueScale(-100, 100, 0, 100, 'LINEAR')
const RATE_NUMBER = new Intl.NumberFormat('ja-JP', { maximumFractionDigits: 1 })
const AXIS_LABEL = '相対ダメージ差（%）'
const AXIS_DETAIL = '大きい方のダメージを基準'

function signedPercent(value: number) {
  const sign = value < 0 ? '−' : value > 0 ? '+' : ''
  return `${sign}${RATE_NUMBER.format(Math.abs(value))}%`
}

export function RelativeDamageMarginPlot({ result, outputKind, operatorName, skillLabel, image = false }: {
  result: RelativeDamageMarginResult
  outputKind: RelativeDamageOutputSelection
  operatorName?: string
  skillLabel?: string
  image?: boolean
}) {
  if (!result.totalVotes) return <p role="status">ダメージを比較できるスキルがありません。</p>

  const rate = (votes: number) => votes / result.totalVotes * 100
  const largest = Math.max(...result.bins.map(bin => rate(bin.votes)), 0)
  const step = [1, 2, 5, 10, 20, 25].find(candidate => candidate * 4 >= largest) ?? 25
  const maximum = step * 4
  const yTicks = createAdaptiveLinearTicks(0, maximum, 4)
  const tieRate = votePercentage(result.ties, result.totalVotes)
  const subject = [operatorName, skillLabel].filter(Boolean).join(' ')
  const outputLabel = getRelativeDamageOutputLabel(outputKind)
  const scope = subject ? `${subject}の${outputLabel}` : outputLabel
  const summary = `${scope}の${AXIS_LABEL}。${AXIS_DETAIL}。左が術優勢、右が物理優勢。同じは${tieRate}。各区間が有効票に占める割合。`
  const bins = result.bins.map(bin => `${signedPercent(bin.lower)}から${signedPercent(bin.upper)}は${votePercentage(bin.votes, result.totalVotes)}`)

  return <div className="relative-damage-margin-plot" data-image={image} role="img" aria-label={`${summary}${bins.join('、')}。`}>
    <div className="relative-damage-margin-plot-meta" aria-hidden="true">
      <span>有効票に占める割合（%）</span><span>階級幅 {RELATIVE_DAMAGE_MARGIN_BIN_WIDTH}ポイント</span>
    </div>
    <div className="relative-damage-margin-directions" aria-hidden="true">
      <span style={{ color: DAMAGE_THREE_STATISTIC_COLORS.arts }}>術優勢</span>
      <span>同じ {tieRate}</span>
      <span style={{ color: DAMAGE_THREE_STATISTIC_COLORS.physical }}>物理優勢</span>
    </div>
    <div className="relative-damage-margin-track" aria-hidden="true">
      {yTicks.map(value => <span className="relative-damage-margin-gridline" key={value}
        style={{ bottom: `${value / maximum * 100}%` }}><span>{RATE_NUMBER.format(value)}</span></span>)}
      {result.bins.map(bin => <span className="relative-damage-margin-bar" key={bin.lower} style={{
        left: `${X_SCALE.position(bin.lower)}%`,
        width: `${X_SCALE.position(bin.upper) - X_SCALE.position(bin.lower)}%`,
        height: `${rate(bin.votes) / maximum * 100}%`,
        color: bin.upper <= 0 ? DAMAGE_THREE_STATISTIC_COLORS.arts : DAMAGE_THREE_STATISTIC_COLORS.physical,
      }} />)}
    </div>
    <div className="relative-damage-margin-ticks" aria-hidden="true">
      {X_TICKS.map(value => <span key={value} style={{ left: `${X_SCALE.position(value)}%` }}>
        {signedPercent(value)}
      </span>)}
    </div>
    <div className="relative-damage-margin-axis-title" aria-hidden="true">
      <span>{AXIS_LABEL}</span><small>{AXIS_DETAIL}</small>
    </div>
  </div>
}

export function RelativeDamageMarginTable({ result, operatorName, skillLabel }: {
  result: RelativeDamageMarginResult
  operatorName?: string
  skillLabel?: string
}) {
  const rows = [
    { label: '物理優勢', ...result.physical },
    { label: '術優勢', ...result.arts },
  ]
  const formatDifference = (value: number | null) => value === null ? '—' : `${RATE_NUMBER.format(value)}%`
  const subject = [operatorName, skillLabel].filter(Boolean).join(' ')

  return <div className="relative-damage-margin-table">
    <table className="damage-two-table" aria-label={`${subject ? `${subject}の` : ''}優勢側ごとの相対ダメージ差の統計`}>
      <thead><tr>
        <th scope="col">優勢側</th><th scope="col">票数</th><th scope="col">中央値</th><th scope="col">90パーセンタイル</th>
      </tr></thead>
      <tbody>{rows.map(row => <tr key={row.label}>
        <th scope="row">{row.label}</th><td>{VOTE_NUMBER.format(row.votes)}</td>
        <td>{formatDifference(row.median)}</td><td>{formatDifference(row.p90)}</td>
      </tr>)}</tbody>
    </table>
  </div>
}
