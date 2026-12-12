import { Fragment } from 'react'
import { DAMAGE_THREE_STATISTIC_COLORS } from '../lib/damageThreeAdvantageChart'
import { createAdaptiveLinearTicks } from '../lib/statisticsChartScale'
import './PhysicalArtsEnemyDamageChart.css'

const DAMAGE_NUMBER = new Intl.NumberFormat('ja-JP', { maximumFractionDigits: 3 })

export function formatEnemyDamageValue(value: number) {
  return DAMAGE_NUMBER.format(value)
}

export function PhysicalArtsEnemyDamageChart({ physical, arts, unitLabel, showValues = true, formatTick = formatEnemyDamageValue }: {
  physical: number
  arts: number
  unitLabel: string
  showValues?: boolean
  formatTick?: (value: number) => string
}) {
  const largest = Math.max(1, physical, arts)
  const roughStep = largest / 4
  const magnitude = 10 ** Math.floor(Math.log10(roughStep))
  const step = ([1, 2, 5, 10].find(multiple => multiple * magnitude >= roughStep) ?? 10) * magnitude
  const intervals = Math.ceil(largest / step)
  const maximum = Number.isFinite(step * intervals) ? step * intervals : largest
  const labels = createAdaptiveLinearTicks(0, 1, intervals).map(position => {
    return {
      position: `${position * 100}%`,
      value: formatTick(position * maximum),
      edge: position === 0 ? 'start' : position === 1 ? 'end' : undefined,
    }
  })
  const bars = [
    { key: 'physical', label: '物理', value: physical, formatted: formatEnemyDamageValue(physical) },
    { key: 'arts', label: '術', value: arts, formatted: formatEnemyDamageValue(arts) },
  ] as const
  const accessibleSummary = `${unitLabel}、${bars.map(bar => `${bar.label} ${bar.formatted}`).join('、')}`
  return <div className="physical-arts-enemy-damage-chart" role="img" aria-label={accessibleSummary}>
    <div className="physical-arts-enemy-damage-plot" data-show-values={showValues} aria-hidden="true">
      {bars.map(bar => <Fragment key={bar.key}>
        <span>{bar.label}</span>
        <div className="physical-arts-enemy-damage-track">
          {labels.map(tick => <span className="physical-arts-enemy-damage-gridline" key={tick.position}
            data-edge={tick.edge} style={{ left: tick.position }} />)}
          <span className="physical-arts-enemy-damage-bar" data-attribute={bar.key}
            style={{ width: `${(bar.value / maximum) * 100}%`, backgroundColor: DAMAGE_THREE_STATISTIC_COLORS[bar.key] }} />
        </div>
        {showValues && <strong className="physical-arts-enemy-damage-value">{bar.formatted}</strong>}
      </Fragment>)}
      <div className="physical-arts-enemy-damage-ticks">
        {labels.map(tick => <span key={tick.position} data-edge={tick.edge} style={{ left: tick.position }}>{tick.value}</span>)}
      </div>
    </div>
  </div>
}
