import { useId } from 'react'
import { getBarChartBarWidth } from '../lib/barChartPresentation'
import { createZeroBasedValueAxis } from '../lib/chartValueAxis'
import { DAMAGE_THREE_STATISTIC_COLORS } from '../lib/damageThreeAdvantageChart'
import {
  SKILL_DAMAGE_RATE_BIN_WIDTH, SKILL_DAMAGE_RATE_MAX, SKILL_DAMAGE_RATE_MIN, type SkillDamageRateHistogram,
} from '../lib/skillDamageRateHistogram'
import { createAdaptiveLinearTicks, createValueScale } from '../lib/statisticsChartScale'
import './SkillDamageRateHistogram.css'

export const SKILL_DAMAGE_RATE_TITLE = '差率の分布'
export const SKILL_DAMAGE_RATE_AXIS_LABEL = '差率（小さい側のダメージが基準）'

const NUMBER = new Intl.NumberFormat('ja-JP')
const X_SCALE = createValueScale(SKILL_DAMAGE_RATE_MIN, SKILL_DAMAGE_RATE_MAX, 0, 100, 'LINEAR')
const X_TICKS = createAdaptiveLinearTicks(SKILL_DAMAGE_RATE_MIN, SKILL_DAMAGE_RATE_MAX, 6)
const BAR_WIDTH = getBarChartBarWidth('interval', X_SCALE.position(SKILL_DAMAGE_RATE_MIN + SKILL_DAMAGE_RATE_BIN_WIDTH))

function formatPercent(value: number) {
  const sign = value < 0 ? '−' : value > 0 ? '+' : ''
  return `${sign}${NUMBER.format(Math.abs(value))}%`
}

export function SkillDamageRateHistogramChart({ result, image = false }: {
  result: SkillDamageRateHistogram
  image?: boolean
}) {
  const descriptionId = useId()
  if (result.skillCount === 0) return <p role="status">該当するスキルがありません。</p>

  const axis = createZeroBasedValueAxis(Math.max(4, ...result.bins.map(bin => bin.count)))
  const labelThreshold = Math.max(1, Math.round(axis.maximum / 3))
  const details = [
    `同値 ${NUMBER.format(result.ties)}件`,
    result.below > 0 && `${formatPercent(SKILL_DAMAGE_RATE_MIN)}未満 ${NUMBER.format(result.below)}件`,
    result.above > 0 && `${formatPercent(SKILL_DAMAGE_RATE_MAX)}以上 ${NUMBER.format(result.above)}件`,
    result.unavailable > 0 && `算出対象外 ${NUMBER.format(result.unavailable)}件`,
  ].filter(detail => typeof detail === 'string')
  const intervals = result.bins.map(({ lower, upper, count }) =>
    `${formatPercent(lower)}${lower === 0 ? '超' : '以上'}から${formatPercent(upper)}未満 ${NUMBER.format(count)}スキル`)
  const population = `対象 ${NUMBER.format(result.skillCount)}スキル`
  const binWidth = `階級幅 ${SKILL_DAMAGE_RATE_BIN_WIDTH}ポイント`

  return <div className="skill-damage-rate-histogram" data-image={image || undefined} role="img"
    aria-label={SKILL_DAMAGE_RATE_TITLE} aria-describedby={descriptionId}>
    <span id={descriptionId} hidden>
      {[population, binWidth, SKILL_DAMAGE_RATE_AXIS_LABEL, '左が術優勢、右が物理優勢', ...details, ...intervals].join('。')}
    </span>
    <div className="skill-damage-rate-meta" aria-hidden="true">
      <span>{population}</span><span>{binWidth}</span>
    </div>
    <div className="skill-damage-rate-directions" aria-hidden="true">
      <div>スキル数</div>
      <div className="skill-damage-rate-sides">
        <span style={{ color: DAMAGE_THREE_STATISTIC_COLORS.arts }}>術が高い</span>
        <span style={{ color: DAMAGE_THREE_STATISTIC_COLORS.physical }}>物理が高い</span>
      </div>
    </div>
    <div className="skill-damage-rate-track" aria-hidden="true">
      {axis.ticks.map(value => <span className="skill-damage-rate-gridline" key={value}
        style={{ bottom: `${value / axis.maximum * 100}%` }}><span>{NUMBER.format(value)}</span></span>)}
      {result.bins.map(({ lower, upper, count }) => <div className="skill-damage-rate-bar" key={lower}
        data-lower={lower} data-count={count} style={{
          left: `${X_SCALE.position((lower + upper) / 2)}%`,
          width: `${BAR_WIDTH}%`,
          height: `${count / axis.maximum * 100}%`,
          backgroundColor: upper <= 0 ? DAMAGE_THREE_STATISTIC_COLORS.arts : DAMAGE_THREE_STATISTIC_COLORS.physical,
        }}>
        {count >= labelThreshold && <span className="skill-damage-rate-value">{NUMBER.format(count)}</span>}
      </div>)}
      <span className="skill-damage-rate-zero" style={{ left: `${X_SCALE.position(0)}%` }} />
    </div>
    <div className="skill-damage-rate-ticks" aria-hidden="true">
      {X_TICKS.map((value, index) => <span key={value} data-wide-only={index % 2 === 1 || undefined}
        style={{ left: `${X_SCALE.position(value)}%` }}>{formatPercent(value)}</span>)}
    </div>
    <div className="skill-damage-rate-axis-title" aria-hidden="true">{SKILL_DAMAGE_RATE_AXIS_LABEL}</div>
    <div className="skill-damage-rate-meta" aria-hidden="true">
      {details.map(detail => <span key={detail}>{detail}</span>)}
    </div>
  </div>
}
