import { Fragment } from 'react'
import type { EnemyStatLevelResult as StatLevelResult } from '../lib/enemyStatLevel'
import './EnemyStatLevelResult.css'

const comparisons = [
  { key: 'lower', label: '低い' },
  { key: 'equal', label: '同じ' },
  { key: 'higher', label: '高い' },
] as const
const axisTicks = [0, 25, 50, 75, 100] as const
const number = new Intl.NumberFormat('ja-JP', { maximumFractionDigits: 3 })
const percent = new Intl.NumberFormat('ja-JP', { style: 'percent', maximumFractionDigits: 1 })

function formatShare(share: number | undefined) {
  if (share === undefined) return '—'
  return share > 0 && share < 0.001 ? '<0.1%' : percent.format(share)
}

export function enemyStatLevelCountLabel(total: number) {
  return `有効出現回数 ${number.format(total)}`
}

export function EnemyStatLevelLegend({ image = false }: { image?: boolean }) {
  return <ul className={image ? 'chart-image-frame-legend-list enemy-stat-level-legend' : 'enemy-stat-level-legend'}
    aria-label="選択した値より低い・同じ・高いの凡例">
    {comparisons.map(({ key, label }) => <li key={key} className={image ? 'chart-image-frame-legend-item' : undefined}>
      <span className={image ? 'chart-image-frame-legend-swatch enemy-stat-level-swatch' : 'enemy-stat-level-swatch'}
        data-comparison={key} aria-hidden="true" />{label}
    </li>)}
  </ul>
}

export function EnemyStatLevelResult({ result, aggregationVersion }: {
  result: StatLevelResult
  aggregationVersion?: string
}) {
  return <div className="enemy-stat-level-result">
    {aggregationVersion && <div className="enemy-stat-level-keyline">
      <EnemyStatLevelLegend />
      <span>敵集計 {aggregationVersion} · {enemyStatLevelCountLabel(result.total)}</span>
    </div>}
    <div className="enemy-stat-level-chart">
      {result.rows.map(({ key, label, distribution }) => <Fragment key={key}>
        <span className="enemy-stat-level-label" aria-hidden={distribution ? true : undefined}>{label}</span>
        {distribution ? <div className="enemy-stat-level-bar" role="img"
          aria-label={`${label}の出現割合、${comparisons.map(({ key, label }) => `${label} ${formatShare(distribution[key].share)}`).join('、')}`}>
          {comparisons.map(({ key }) => <span key={key} className="enemy-stat-level-segment"
            data-comparison={key} style={{ width: `${distribution[key].share * 100}%` }} />)}
        </div> : <span className="enemy-stat-level-missing">基礎値なし</span>}
      </Fragment>)}
      <div className="enemy-stat-level-axis" aria-hidden="true">
        {axisTicks.map(value => <span key={value}>{value}%</span>)}
      </div>
    </div>
    <table className="enemy-stat-level-table" aria-label="基礎値、評価、選択した値より低い・同じ・高い敵の出現割合">
      <colgroup><col className="enemy-stat-level-metric-column" /><col className="enemy-stat-level-value-column" />
        <col className="enemy-stat-level-rating-column" />
        {comparisons.map(({ key }) => <col key={key} className="enemy-stat-level-comparison-column" />)}
      </colgroup>
      <thead><tr>
        <th scope="col">指標</th>
        <th scope="col" className="enemy-stat-level-number">基礎値</th>
        <th scope="col" className="enemy-stat-level-rating">評価</th>
        {comparisons.map(({ key, label }) => <th key={key} scope="col" className="enemy-stat-level-number">{label}</th>)}
      </tr></thead>
      <tbody>{result.rows.map(({ key, label, value, rating, distribution }) => <tr key={key}>
        <th scope="row">{label}</th>
        <td className="enemy-stat-level-number">{value === null ? '—' : number.format(value)}</td>
        <td className="enemy-stat-level-rating">{rating ?? '—'}</td>
        {comparisons.map(({ key }) => <td key={key} className="enemy-stat-level-number">{formatShare(distribution?.[key].share)}</td>)}
      </tr>)}</tbody>
    </table>
  </div>
}
