import { useMemo, useState, type ReactNode } from 'react'
import type { OperatorPlacementPosition, PlayableOperatorRecord } from '../lib/arknightsData'
import { inkPavilion } from '../lib/inkPavilion'
import { getInkPavilionAttackCoverage } from '../lib/inkPavilionAttackRange'
import {
  addInkPavilionMember, canPlaceInkPavilionOperator, getInkPavilionPlacementStorage, INK_PAVILION_PLACEMENT_DIRECTIONS,
  isInkPavilionPlaced, placeInkPavilionOperator, readInkPavilionPlacementPlan, removeInkPavilionMember,
  removeInkPavilionPlacement, setInkPavilionPlacementDirection, setInkPavilionPlacementSkill, writeInkPavilionPlacementPlan,
  type InkPavilionAttackRangeView, type InkPavilionPlacement, type InkPavilionSquadMember, type PlacementDirection,
} from '../lib/inkPavilionPlacement'
import { createOperatorNameMatcher } from '../lib/operatorSearchFilters'
import { getSkillLevelLabel } from '../lib/skillJsonAnalysis'
import { formatTdCell } from '../lib/tdCoordinates'
import type { SkillRecord } from '../types/skill'
import { PageOutputHeader } from './PageLayout'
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

const SQUAD_LABEL = '編成'
const SEARCH_PAGE_SIZE = 3
const SQUAD_PAGE_SIZE = 6

function memberPage(squad: readonly InkPavilionSquadMember[], operatorId: string | null) {
  const index = squad.findIndex(member => member.operatorId === operatorId)
  return Math.floor(Math.max(0, index) / SQUAD_PAGE_SIZE)
}

function RosterPages({ label, total, page, size, onChange }: {
  label: string
  total: number
  page: number
  size: number
  onChange: (page: number) => void
}) {
  if (total <= size) return null
  const start = page * size
  return <nav className="ink-roster-pages" aria-label={label + 'のページ切り替え'}>
    <button type="button" className="button secondary" disabled={page === 0} onClick={() => onChange(page - 1)}>前へ</button>
    <span aria-live="polite">{start + 1}–{Math.min(start + size, total)} / {total}</span>
    <button type="button" className="button secondary" disabled={start + size >= total} onClick={() => onChange(page + 1)}>次へ</button>
  </nav>
}

function OperatorSearch({ operators, members, query, onQuery, onAdd }: {
  operators: readonly PlayableOperatorRecord[]
  members: ReadonlySet<string>
  query: string | null
  onQuery: (value: string | null) => void
  onAdd: (operator: PlayableOperatorRecord) => void
}) {
  const [page, setPage] = useState(0)
  const roster = useMemo(() => operators.filter(operator => operator.placementPosition)
    .sort((a, b) => a.operatorName.localeCompare(b.operatorName, 'ja')), [operators])
  const matches = useMemo(() => {
    if (query === null) return []
    const match = createOperatorNameMatcher(query)
    return roster.filter(operator => match(operator.operatorName))
  }, [roster, query])
  const start = page * SEARCH_PAGE_SIZE
  function search(value: string) {
    setPage(0)
    onQuery(value)
  }

  return <div className="ink-placement-search">
    <div className="ink-placement-roster-header">
      <div>
        <label htmlFor="ink-placement-search">オペレーター検索</label>
        {query !== null && <button type="button" className="button secondary" onClick={() => onQuery(null)}>閉じる</button>}
      </div>
      <input id="ink-placement-search" type="search" placeholder="名前で検索" autoComplete="off"
        value={query ?? ''} aria-controls="ink-search-results"
        onFocus={() => { if (query === null) search('') }}
        onChange={event => search(event.currentTarget.value)}
        onKeyDown={event => {
          if (event.nativeEvent.isComposing) return
          if (event.key === 'Escape') {
            event.preventDefault()
            onQuery(null)
            event.currentTarget.blur()
          } else if (event.key === 'Enter' && matches.length === 1 && !members.has(matches[0].operatorId)) {
            onAdd(matches[0])
            event.currentTarget.blur()
          }
        }} />
    </div>
    <div id="ink-search-results" hidden={query === null}>
      {matches.length ? <ul className="ink-placement-options" aria-label="オペレーター一覧">
        {matches.slice(start, start + SEARCH_PAGE_SIZE).map(operator => {
          const added = members.has(operator.operatorId)
          return <li key={operator.operatorId}><button type="button" disabled={added} onClick={() => onAdd(operator)}
            aria-label={operator.operatorName + (added ? '、編成済み' : 'を編成に追加')}>
            <span>{operator.operatorName}</span>
            <span>{operator.placementPosition && positionLabels[operator.placementPosition]}</span>
            <span className="ink-add-label">{added ? '編成済み' : '＋ 追加'}</span>
          </button></li>
        })}
      </ul> : <p className="ink-roster-empty" role="status">該当なし</p>}
      <RosterPages label="検索結果" total={matches.length} page={page} size={SEARCH_PAGE_SIZE} onChange={setPage} />
    </div>
  </div>
}

interface PlacementViewProps {
  placementPath: readonly string[]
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

function PlacementEditor({ operators, skills, visible, renderBoard, placementPath, attackRangeView, selectedOperatorId, onSelectOperator }: PlacementViewProps & {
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
  const [squad, setSquad] = useState(() => readInkPavilionPlacementPlan(storage, operators, skillsByOperator))
  const plan = useMemo(() => squad.filter(isInkPavilionPlaced), [squad])
  const members = new Set(squad.map(member => member.operatorId))
  // Default to the first saved placement, but respect an explicit deselection.
  const selectedId = selectedOperatorId === undefined ? plan[0]?.operatorId ?? null : selectedOperatorId
  const [query, setQuery] = useState<string | null>(null)
  const [page, setPage] = useState(() => memberPage(squad, selectedId))
  const squadPage = Math.min(page, Math.max(0, Math.ceil(squad.length / SQUAD_PAGE_SIZE) - 1))
  const first = squadPage * SQUAD_PAGE_SIZE
  const [saveFailed, setSaveFailed] = useState(false)
  const [announcement, setAnnouncement] = useState('')
  const operatorsById = useMemo(() => new Map(operators.map(operator => [operator.operatorId, operator])), [operators])
  const selected = selectedId && members.has(selectedId) ? operatorsById.get(selectedId) : undefined
  const selectedPlacement = plan.find(entry => entry.operatorId === selectedId)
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
    {selected && <span><i className="ink-placement-candidate-key" />{selectedPlacement ? '移動候補' : '配置候補'}</span>}
  </>
  const byCell = new Map(plan.map(entry => [entry.row * columns + entry.col, entry]))

  function updateSquad(next: InkPavilionSquadMember[], message: string) {
    if (next === squad) return
    setSquad(next)
    setQuery(null)
    setSaveFailed(!writeInkPavilionPlacementPlan(storage, next))
    setAnnouncement(message)
  }

  function selectMember(operatorId: string) {
    setQuery(null)
    setPage(memberPage(squad, operatorId))
    onSelectOperator(operatorId)
  }

  function addMember(operator: PlayableOperatorRecord) {
    const next = addInkPavilionMember(squad, operator)
    if (next === squad) return
    updateSquad(next, `${operator.operatorName}を編成に追加しました`)
    setPage(Math.floor((next.length - 1) / SQUAD_PAGE_SIZE))
    onSelectOperator(null)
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
            onClick={() => selectMember(placement.operatorId)}>
            <span className="ink-placement-marker-label" aria-hidden="true">
              <span className="ink-placement-marker-arrow">{directionDisplay[placement.direction].arrow}</span>
              <span className="ink-placement-marker-name">{occupant.operatorName}</span>
            </span>
          </button>
          if (!selected || !canPlaceInkPavilionOperator(plan, selected, row, col)) return null
          const action = selectedPlacement ? '移動' : '配置'
          return <button key={key} type="button" className="ink-placement-candidate" style={style}
            aria-label={`${address}に${action}`}
            onClick={() => updateSquad(placeInkPavilionOperator(squad, selected, row, col),
              `${selected.operatorName}を${address}に${action}しました`)} />
        })}
      </div> : undefined, plan, legend)}
    {visible && <section className="ink-placement-roster" aria-label="オペレーター">
      <OperatorSearch operators={operators} members={members} query={query} onQuery={setQuery} onAdd={addMember} />
      <PageOutputHeader band="section" segments={[...placementPath, SQUAD_LABEL]}>
        <h2>{SQUAD_LABEL}<span className="ink-squad-count">{squad.length}人　配置済み {plan.length}人</span></h2>
      </PageOutputHeader>
      {squad.length ? <ul className="ink-placement-options ink-squad-list" aria-label="編成メンバー">
        {squad.slice(first, first + SQUAD_PAGE_SIZE).map(member => {
          const operator = operatorsById.get(member.operatorId)
          if (!operator?.placementPosition) return null
          const placed = isInkPavilionPlaced(member)
          const skill = skillsByOperator.get(member.operatorId)?.find(row => row.skillId === member.skillId)
          const status = placed ? formatTdCell(columns, member.row, member.col) : '未配置'
          return <li key={member.operatorId}><button type="button" aria-pressed={member.operatorId === selectedId}
            onClick={() => selectMember(member.operatorId)}>
            <span>{operator.operatorName}</span>
            <span>{placed && attackRangeView !== 'none' ? skill ? `S${skill.skillIndex}` : '通常'
              : positionLabels[operator.placementPosition]}</span>
            <span className={placed ? undefined : 'ink-squad-pending'}>{status}</span>
          </button></li>
        })}
      </ul> : <p className="ink-roster-empty">編成なし</p>}
      <RosterPages label={SQUAD_LABEL} total={squad.length} page={squadPage} size={SQUAD_PAGE_SIZE} onChange={setPage} />
      {selected && query === null && <div className="ink-placement-selection">
        <div className="ink-placement-selection-name">
          <strong>{selected.operatorName}</strong>
          <button type="button" className="button secondary" onClick={() => onSelectOperator(null)}>選択解除</button>
        </div>
        {selectedPlacement && attackRangeView !== 'none' && <>
          {choices.length > 0 && <PageViewSwitch label="攻撃範囲の切り替え" views={skillViews}
            selected={selectedPlacement.skillId ?? ''} onChange={id => {
              const skill = choices.find(row => row.skillId === id)
              updateSquad(setInkPavilionPlacementSkill(squad, selected.operatorId, id || null),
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
              onClick={() => updateSquad(setInkPavilionPlacementDirection(squad, selected.operatorId, direction),
                `${selected.operatorName}を${directionDisplay[direction].label}向きに変更しました`)}>
              {directionDisplay[direction].arrow}
            </button>)}
          </div>
          <button type="button" className="button secondary" onClick={() => {
            updateSquad(removeInkPavilionPlacement(squad, selected.operatorId), `${selected.operatorName}の配置を解除しました`)
            selectMember(selected.operatorId)
          }}>配置解除</button>
        </div>}
        {!selectedPlacement && <div className="ink-placement-actions">
          <span className="ink-squad-pending">{selected.placementPosition && positionLabels[selected.placementPosition]}・未配置</span>
          <button type="button" className="button secondary" onClick={() => {
            updateSquad(removeInkPavilionMember(squad, selected.operatorId), `${selected.operatorName}を編成から外しました`)
            onSelectOperator(null)
          }}>編成から外す</button>
        </div>}
      </div>}
      {saveFailed && <p className="map-empty" role="alert">編成・配置を保存できませんでした。</p>}
      <p className="visually-hidden" role="status">{announcement}</p>
    </section>}
  </div>
}
