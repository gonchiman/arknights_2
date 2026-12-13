import { useMemo, useState, type ReactNode } from 'react'
import type { OperatorPlacementPosition, PlayableOperatorRecord } from '../lib/arknightsData'
import { inkPavilion } from '../lib/inkPavilion'
import {
  canPlaceInkPavilionOperator, getInkPavilionPlacementStorage, INK_PAVILION_PLACEMENT_DIRECTIONS,
  placeInkPavilionOperator, readInkPavilionPlacementPlan, removeInkPavilionPlacement, setInkPavilionPlacementDirection,
  writeInkPavilionPlacementPlan, type InkPavilionPlacement, type PlacementDirection,
} from '../lib/inkPavilionPlacement'
import { formatTdCell } from '../lib/tdCoordinates'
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
  visible: boolean
  renderBoard: (overlay?: ReactNode, placements?: readonly InkPavilionPlacement[]) => ReactNode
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

function PlacementEditor({ operators, visible, renderBoard }: PlacementViewProps & {
  operators: readonly PlayableOperatorRecord[]
}) {
  const [storage] = useState(getInkPavilionPlacementStorage)
  const [plan, setPlan] = useState(() => readInkPavilionPlacementPlan(storage, operators))
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [saveFailed, setSaveFailed] = useState(false)
  const [announcement, setAnnouncement] = useState('')
  const roster = useMemo(() => operators.filter(operator => operator.placementPosition)
    .map(operator => ({ operator, nameKey: searchText(operator.operatorName) }))
    .sort((left, right) => left.operator.operatorName.localeCompare(right.operator.operatorName, 'ja')), [operators])
  const operatorsById = useMemo(() => new Map(operators.map(operator => [operator.operatorId, operator])), [operators])
  const selected = selectedId ? operatorsById.get(selectedId) : undefined
  const selectedPlacement = plan.find(entry => entry.operatorId === selectedId)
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
        {coordinates.map(({ row, col, address }) => {
          const key = row * columns + col
          const placement = byCell.get(key)
          const occupant = placement && operatorsById.get(placement.operatorId)
          const style = { gridRow: row + 1, gridColumn: col + 1 }
          if (placement && occupant) return <button key={key} type="button" style={style}
            className="ink-placement-marker" aria-pressed={selectedId === placement.operatorId}
            aria-label={`${occupant.operatorName}、${address}、${directionDisplay[placement.direction].label}向き`}
            onClick={() => setSelectedId(placement.operatorId)}>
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
      </div> : undefined, plan)}
    {visible && <section className="ink-placement-roster" aria-label="オペレーター">
      <div className="ink-placement-roster-header">
        <label htmlFor="ink-placement-search">オペレーター</label>
        <input id="ink-placement-search" type="search" placeholder="名前で検索"
          value={query} onChange={event => setQuery(event.currentTarget.value)} />
      </div>
      {selected && <div className="ink-placement-selection">
        <div className="ink-placement-selection-name">
          <strong>{selected.operatorName}</strong>
          <span>{selectedPlacement ? formatTdCell(columns, selectedPlacement.row, selectedPlacement.col)
            : selected.placementPosition && positionLabels[selected.placementPosition]}</span>
          <button type="button" className="button secondary" onClick={() => setSelectedId(null)}>選択解除</button>
        </div>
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
              setSelectedId(null)
            }}>配置解除</button>
        </div>}
      </div>}
      {saveFailed && <p className="map-empty" role="alert">配置を保存できませんでした。</p>}
      <p className="visually-hidden" role="status">{announcement}</p>
      {matches.length ? <ul className="ink-placement-options" aria-label="オペレーター一覧">
        {matches.map(({ operator }) => {
          const placement = plan.find(entry => entry.operatorId === operator.operatorId)
          const position = operator.placementPosition
          return <li key={operator.operatorId}><button type="button" aria-pressed={operator.operatorId === selectedId}
            onClick={() => setSelectedId(operator.operatorId)}>
            <span>{operator.operatorName}</span><span>{placement ? formatTdCell(columns, placement.row, placement.col)
              : position && positionLabels[position]}</span>
          </button></li>
        })}
      </ul> : <p className="map-empty" role="status">該当するオペレーターがいません。</p>}
    </section>}
  </div>
}
