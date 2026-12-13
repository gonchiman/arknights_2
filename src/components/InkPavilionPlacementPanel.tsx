import { useMemo, useState, type ReactNode } from 'react'
import type { OperatorPlacementPosition, PlayableOperatorRecord } from '../lib/arknightsData'
import { inkPavilion } from '../lib/inkPavilion'
import { getInkPavilionAttackCoverage } from '../lib/inkPavilionAttackRange'
import {
  canPlaceInkPavilionOperator, getInkPavilionPlacementStorage, INK_PAVILION_PLACEMENT_DIRECTIONS,
  placeInkPavilionOperator, readInkPavilionPlacementPlan, removeInkPavilionPlacement, setInkPavilionPlacementDirection,
  setInkPavilionPlacementSkill, writeInkPavilionPlacementPlan, type InkPavilionAttackRangeView,
  type InkPavilionPlacement, type PlacementDirection,
} from '../lib/inkPavilionPlacement'
import { getSkillLevelLabel } from '../lib/skillJsonAnalysis'
import { formatTdCell } from '../lib/tdCoordinates'
import type { SkillRecord } from '../types/skill'
import { PageViewSwitch } from './PageViewSwitch'
import './InkPavilionPlacementPanel.css'

const { grid } = inkPavilion.detail
const columns = grid[0].length
const coordinates = grid.flatMap((tiles, row) => tiles.map((_, col) => ({
  row, col, address: formatTdCell(columns, row, col),
})))
const directionDisplay: Record<PlacementDirection, { label: string; arrow: string }> = {
  up: { label: '上', arrow: '↑' },
  right: { label: '右', arrow: '→' },
  down: { label: '下', arrow: '↓' },
  left: { label: '左', arrow: '←' },
}
const positionLabels: Record<OperatorPlacementPosition, string> = {
  MELEE: '地上',
  RANGED: '高台',
  ALL: '地上・高台',
}

function searchText(value: string) {
  return value.normalize('NFKC').trim().toLocaleLowerCase('ja')
}

interface PlacementViewProps {
  skills: readonly SkillRecord[]
  visible: boolean
  attackRangeView: InkPavilionAttackRangeView
  selectedOperatorId?: string | null
  onSelectOperator: (operatorId: string | null) => void
  renderBoard: (overlay?: ReactNode, placements?: readonly InkPavilionPlacement[], legend?: ReactNode) => ReactNode
}

function AttackRangeOverlay({ counts, label }: { counts: number[][]; label: string }) {
  let outline = ''
  const labels: string[] = []
  const tiles = coordinates.map(({ row, col, address }) => {
    const count = counts[row][col]
    if (!count) return null
    labels.push(count === 1 ? address : `${address}（${count}人）`)
    // Trace only the perimeter, including holes inside non-rectangular ranges.
    if (!counts[row - 1]?.[col]) outline += `M${col} ${row}h1`
    if (!counts[row][col + 1]) outline += `M${col + 1} ${row}v1`
    if (!counts[row + 1]?.[col]) outline += `M${col} ${row + 1}h1`
    if (!counts[row][col - 1]) outline += `M${col} ${row}v1`
    return <rect key={address} x={col + 0.025} y={row + 0.025} width=".95" height=".95" data-count={count} />
  })
  return <svg className="ink-attack-range" viewBox={`0 0 ${columns} ${grid.length}`} role="img"
    aria-label={`${label}　${labels.join('、')}`}>
    {tiles}
    <path d={outline} fill="none" strokeWidth={2} strokeLinecap="square" vectorEffect="non-scaling-stroke" />
  </svg>
}

export function InkPavilionPlacementPanel({ operators, loading, error, onRetry, ...view }: PlacementViewProps & {
  operators: readonly PlayableOperatorRecord[]
  loading: boolean
  error: string | null
  onRetry: () => void
}) {
  if (loading || error) return <div className={view.visible ? 'ink-placement-layout' : undefined}>
    {view.renderBoard()}
    {view.visible && (loading
      ? <p className="map-empty" role="status">オペレーターを読み込み中…</p>
      : <div className="map-load-state" role="alert">
          <span>{error}</span>
          <button type="button" className="button secondary" onClick={onRetry}>再読み込み</button>
        </div>)}
  </div>
  return <PlacementEditor operators={operators} {...view} />
}

function PlacementEditor({ operators, skills, visible, renderBoard, attackRangeView, selectedOperatorId, onSelectOperator }: PlacementViewProps & {
  operators: readonly PlayableOperatorRecord[]
}) {
  const skillsByOperator = useMemo(() => {
    const grouped = new Map<string, SkillRecord[]>()
    for (const row of skills) {
      const entries = grouped.get(row.operatorId)
      if (entries) entries.push(row)
      else grouped.set(row.operatorId, [row])
    }
    for (const entries of grouped.values()) entries.sort((a, b) => a.skillIndex - b.skillIndex)
    return grouped
  }, [skills])
  const [storage] = useState(getInkPavilionPlacementStorage)
  const [plan, setPlan] = useState(() => readInkPavilionPlacementPlan(storage, operators, skillsByOperator))
  // Default to the first saved placement, but respect an explicit deselection.
  const selectedId = selectedOperatorId === undefined ? plan[0]?.operatorId ?? null : selectedOperatorId
  const [query, setQuery] = useState('')
  const [saveFailed, setSaveFailed] = useState(false)
  const [announcement, setAnnouncement] = useState('')
  const roster = useMemo(() => operators.filter(operator => operator.placementPosition)
    .map(operator => ({ operator, nameKey: searchText(operator.operatorName) }))
    .sort((left, right) => left.operator.operatorName.localeCompare(right.operator.operatorName, 'ja')), [operators])
  const operatorsById = useMemo(() => new Map(operators.map(operator => [operator.operatorId, operator])), [operators])
  const selected = selectedId ? operatorsById.get(selectedId) : undefined
  const placed = new Map(plan.map(entry => [entry.operatorId, entry]))
  const selectedPlacement = selectedId ? placed.get(selectedId) : undefined
  const choices = selectedId ? skillsByOperator.get(selectedId) ?? [] : []
  const selectedSkill = choices.find(row => row.skillId === selectedPlacement?.skillId)
  const skillViews = [['', '通常'] as const, ...choices.map(row => [row.skillId, `S${row.skillIndex}`] as const)]
  const { counts, unavailable, selectedRange } = useMemo(() => getInkPavilionAttackCoverage(
    plan, operatorsById, visible ? attackRangeView : 'none', selectedId, skillsByOperator,
  ), [plan, operatorsById, visible, attackRangeView, selectedId, skillsByOperator])
  const rangeSummary = !selectedRange ? '範囲未確認'
    : selectedSkill && selectedRange.sameAsNormal ? '通常と同じ'
      : selectedRange.normalCount === null || selectedRange.count === selectedRange.normalCount
        ? `${selectedRange.count}マス` : `${selectedRange.normalCount} → ${selectedRange.count}マス`
  const skillLevelCount = selectedSkill?.skillLevels.length ?? 0
  const skillLabel = selectedSkill
    ? selectedSkill.skillName + (selectedSkill.skillId === 'skchr_svrash_2' ? '（防御時）' : '')
    : '通常攻撃'
  const hasRange = counts.some(row => row.some(count => count > 0))
  const showAll = attackRangeView === 'all'
  const legend = visible && <>
    {hasRange && <span><i className="ink-attack-range-key" />{showAll ? '攻撃範囲（1人）' : '攻撃範囲'}</span>}
    {hasRange && showAll && plan.length - unavailable > 1 && <span>
      <i className="ink-attack-range-key overlap" />{plan.length - unavailable > 2 ? '2人以上' : '2人'}
    </span>}
    {showAll && unavailable > 0 && <span role="status">範囲未確認 {unavailable}人</span>}
    {hasRange && selected && <span><i className="ink-placement-candidate-key" />{selectedPlacement ? '移動候補' : '配置候補'}</span>}
  </>
  const byCell = new Map(plan.map(entry => [entry.row * columns + entry.col, entry]))
  const nameQuery = searchText(query)
  const matches = roster.filter(({ nameKey }) => nameKey.includes(nameQuery))

  function updatePlan(next: InkPavilionPlacement[], message: string) {
    if (next === plan) return
    setPlan(next)
    setSaveFailed(!writeInkPavilionPlacementPlan(storage, next))
    setAnnouncement(message)
  }

  return <div className={visible ? 'ink-placement-layout' : undefined}>
    {renderBoard(visible ? <div className="ink-placement-cells" role="group" aria-label="配置マス"
        style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${grid.length}, minmax(0, 1fr))` }}>
        {hasRange && <AttackRangeOverlay counts={counts}
          label={showAll ? '全員の攻撃範囲' : selectedSkill ? `${skillLabel}の範囲` : '通常攻撃範囲'} />}
        {coordinates.map(({ row, col, address }) => {
          const key = row * columns + col
          const placement = byCell.get(key)
          const occupant = placement && operatorsById.get(placement.operatorId)
          const style = { gridRow: row + 1, gridColumn: col + 1 }
          if (placement && occupant) return <button key={key} type="button" style={style}
            className="ink-placement-marker" aria-pressed={selectedId === placement.operatorId}
            aria-label={`${occupant.operatorName}、${address}、${directionDisplay[placement.direction].label}向き`}
            onClick={() => onSelectOperator(placement.operatorId)}>
            <span className="ink-placement-marker-label" aria-hidden="true">
              <span className="ink-placement-marker-arrow">{directionDisplay[placement.direction].arrow}</span>
              <span className="ink-placement-marker-name">{occupant.operatorName}</span>
            </span>
          </button>
          if (!selected || !canPlaceInkPavilionOperator(plan, selected, row, col)) return null
          const action = selectedPlacement ? '移動' : '配置'
          return <button key={key} type="button" className="ink-placement-candidate" style={style}
            aria-label={`${address}に${action}`}
            onClick={() => updatePlan(placeInkPavilionOperator(plan, selected, row, col),
              `${selected.operatorName}を${address}に${action}しました`)} />
        })}
      </div> : undefined, plan, legend)}
    {visible && <section className="ink-placement-roster" aria-label="オペレーター">
      {plan.length > 0 && <div className="ink-placed">
        <div className="ink-placed-heading">配置済み</div>
        <ul className="ink-placement-options ink-placed-list" aria-label="配置済みのオペレーター">
          {plan.map(entry => {
            const operator = operatorsById.get(entry.operatorId)
            const skill = skillsByOperator.get(entry.operatorId)?.find(row => row.skillId === entry.skillId)
            return operator && <li key={entry.operatorId}><button type="button" aria-pressed={entry.operatorId === selectedId}
              onClick={() => onSelectOperator(entry.operatorId)}>
              <span>{operator.operatorName}</span>
              {attackRangeView !== 'none' && <span>{skill ? `S${skill.skillIndex}` : '通常'}</span>}
              <span>{formatTdCell(columns, entry.row, entry.col)}</span>
            </button></li>
          })}
        </ul>
      </div>}
      {selected && <div className="ink-placement-selection">
        <div className="ink-placement-selection-name">
          <strong>{selected.operatorName}</strong>
          <span>{selectedPlacement ? formatTdCell(columns, selectedPlacement.row, selectedPlacement.col)
            : selected.placementPosition && positionLabels[selected.placementPosition]}</span>
          <button type="button" className="button secondary" onClick={() => onSelectOperator(null)}>選択解除</button>
        </div>
        {selectedPlacement && attackRangeView !== 'none' && <>
          {choices.length > 0 && <PageViewSwitch label="攻撃範囲の切り替え" views={skillViews}
            selected={selectedPlacement.skillId ?? ''} onChange={id => {
              const skill = choices.find(row => row.skillId === id)
              updatePlan(setInkPavilionPlacementSkill(plan, selected.operatorId, id || null),
                `${selected.operatorName}を${skill?.skillName ?? '通常攻撃'}に変更しました`)
            }} />}
          <div className="ink-placement-skill" aria-live="polite" aria-atomic="true">
            <span>{skillLabel}</span>
            <span className="ink-placement-phase">
              {selected.operatorProfile.phases.length > 0 && `昇進${selected.operatorProfile.phases.length - 1}・`}
              {skillLevelCount > 0 && `${getSkillLevelLabel(skillLevelCount - 1, skillLevelCount)}・`}{rangeSummary}
            </span>
          </div>
        </>}
        {selectedPlacement && <div className="ink-placement-actions">
          <div className="page-view-switch" role="group" aria-label="向き">
            {INK_PAVILION_PLACEMENT_DIRECTIONS.map(direction => <button type="button" key={direction}
              aria-pressed={selectedPlacement.direction === direction} aria-label={`${directionDisplay[direction].label}向き`}
              className={selectedPlacement.direction === direction ? 'active' : ''}
              onClick={() => updatePlan(setInkPavilionPlacementDirection(plan, selected.operatorId, direction),
                `${selected.operatorName}を${directionDisplay[direction].label}向きに変更しました`)}>
              {directionDisplay[direction].arrow}
            </button>)}
          </div>
          <button type="button" className="button secondary"
            onClick={() => {
              updatePlan(removeInkPavilionPlacement(plan, selected.operatorId), `${selected.operatorName}の配置を解除しました`)
              onSelectOperator(null)
            }}>配置解除</button>
        </div>}
      </div>}
      {saveFailed && <p className="map-empty" role="alert">配置を保存できませんでした。</p>}
      <p className="visually-hidden" role="status">{announcement}</p>
      <div className="ink-placement-roster-header">
        <label htmlFor="ink-placement-search">オペレーター</label>
        <input id="ink-placement-search" type="search" placeholder="名前で検索"
          value={query} onChange={event => setQuery(event.currentTarget.value)} />
      </div>
      {matches.length ? <ul className="ink-placement-options" aria-label="オペレーター一覧">
        {matches.map(({ operator }) => {
          const placement = placed.get(operator.operatorId)
          const position = operator.placementPosition
          return <li key={operator.operatorId}><button type="button" aria-pressed={operator.operatorId === selectedId}
            onClick={() => onSelectOperator(operator.operatorId)}>
            <span>{operator.operatorName}</span><span>{placement ? formatTdCell(columns, placement.row, placement.col)
              : position && positionLabels[position]}</span>
          </button></li>
        })}
      </ul> : <p className="map-empty" role="status">該当するオペレーターがいません。</p>}
    </section>}
  </div>
}
