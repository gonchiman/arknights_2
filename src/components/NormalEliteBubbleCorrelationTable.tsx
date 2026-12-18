import { BUBBLE_GROUPS, bubbleRangeLabel } from '../lib/normalEliteBubbles'
import type { BubbleCorrelationSection } from '../lib/normalEliteBubbleCorrelation'
import { NORMAL_ELITE_UNITS } from '../lib/normalEliteStatsTable'
import { viewLabel } from './PageViewSwitch'
import './DamageCalculatorTwo.css'
import './NormalEliteBubbleCorrelationTable.css'

export const BUBBLE_CORRELATION_TITLE = '防御力と術耐性の相関係数'
export const BUBBLE_CORRELATION_METHOD = 'ピアソンの相関係数 r'

const number = new Intl.NumberFormat('ja-JP')
const coefficient = new Intl.NumberFormat('ja-JP', {
  signDisplay: 'exceptZero', minimumFractionDigits: 3, maximumFractionDigits: 3,
})

function CorrelationTable({ section, units, image }: {
  section: BubbleCorrelationSection
  units: ReadonlyArray<typeof NORMAL_ELITE_UNITS[number]>
  image: boolean
}) {
  const label = [BUBBLE_CORRELATION_TITLE, bubbleRangeLabel(section.limit), ...units.map(([, name]) => name)].join('・')
  const table = <table aria-label={label} className={`damage-two-table bubble-correlation-table${image ? ' graph-export-data-table' : ''}`}>
    <colgroup><col /></colgroup>
    {units.map(([key]) => <colgroup key={key}><col /><col /></colgroup>)}
    <thead>
      <tr>
        <th scope="col" rowSpan={2}>敵区分</th>
        {units.map(([key, name]) => <th key={key} scope="colgroup" colSpan={2}>{name}で集計</th>)}
      </tr>
      <tr>{units.flatMap(([key, name]) => [
        <th key={key} scope="col">{name}</th>, <th key={key + '-r'} scope="col">相関係数 r</th>,
      ])}</tr>
    </thead>
    <tbody>{section.rows.map(row => <tr key={row.group} className={row.group === 'combined' ? 'bubble-correlation-total' : undefined}>
      <th scope="row">{row.group === 'combined' ? '合算' : viewLabel(BUBBLE_GROUPS, row.group)}</th>
      {units.flatMap(([key]) => {
        const count = key === 'SPAWNS' ? row.spawns : row.types
        const r = key === 'SPAWNS' ? row.spawnR : row.typeR
        return [
          <td key={key} data-numeric data-table-image-number={image || undefined}>{number.format(count)}</td>,
          <td key={key + '-r'} data-numeric data-table-image-number={image || undefined}>{r === null ? '—' : coefficient.format(r)}</td>,
        ]
      })}
    </tr>)}</tbody>
  </table>
  return image ? table : <div className="damage-two-table-wrap" role="region" tabIndex={0} aria-label={label}>{table}</div>
}

export function BubbleCorrelationTables({ sections, image = false }: {
  sections: readonly BubbleCorrelationSection[]
  image?: boolean
}) {
  return <div className="bubble-correlations">
    {!image && <h2>{BUBBLE_CORRELATION_TITLE}</h2>}
    {sections.map(section => <section key={section.limit} aria-label={bubbleRangeLabel(section.limit)}>
      <h3>{bubbleRangeLabel(section.limit)}</h3>
      <div className="bubble-correlation-wide">
        <CorrelationTable section={section} units={NORMAL_ELITE_UNITS} image={image} />
      </div>
      {!image && <div className="bubble-correlation-narrow">
        {NORMAL_ELITE_UNITS.map(unit => <CorrelationTable key={unit[0]} section={section} units={[unit]} image={false} />)}
      </div>}
    </section>)}
    {!image && <div className="normal-elite-counts"><span>{BUBBLE_CORRELATION_METHOD}</span></div>}
  </div>
}
