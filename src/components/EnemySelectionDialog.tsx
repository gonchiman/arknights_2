import { useMemo, useRef, useState } from 'react'
import { getEnemyCountWeight, type EnemyHistogramCounts } from '../lib/enemyHistogramCounts'
import { sortEnemyRows } from '../lib/enemyTableSort'
import type { EnemyRecord } from '../types/enemy'
import { GoldenglowDetailModal } from './GoldenglowDetailModal'
import { formatEnemyDamageValue } from './PhysicalArtsEnemyDamageChart'
import { TableSortHeader, type TableSort } from './TableSortHeader'
import './PhysicalArtsPicker.css'

const PICKER_PAGE_SIZE = 15
const ENEMY_INDEX_ORDER = new Intl.Collator('ja', { numeric: true })
const ENEMY_PICKER_COLUMNS = [
  ['name', '敵名'], ['index', '図鑑番号'], ['defense', '防御力'], ['resistance', '術耐性'], ['spawns', '出現回数'],
] as const
type EnemyPickerColumn = (typeof ENEMY_PICKER_COLUMNS)[number][0]

export function enemySelectionLabel(enemy: EnemyRecord) {
  return enemy.index ? `${enemy.name}（${enemy.index}）` : enemy.name
}

export function formatEnemySelectionStat(value: number | null) {
  return value !== null && Number.isFinite(value) ? formatEnemyDamageValue(value) : '—'
}

export function EnemySelectionDialog({ selectedId, counts, findOptions, canSelectEnemy, parentLocation, onSelect, onClose }: {
  selectedId?: string
  counts: EnemyHistogramCounts
  findOptions: (query: string) => EnemyRecord[]
  canSelectEnemy: (enemy: EnemyRecord) => boolean
  parentLocation: readonly string[]
  onSelect: (id: string) => void
  onClose: () => void
}) {
  const [query, setQuery] = useState('')
  const [limit, setLimit] = useState(PICKER_PAGE_SIZE)
  const [sort, setSort] = useState<TableSort<EnemyPickerColumn> | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const options = useMemo(() => {
    const candidates = findOptions(query)
    if (!sort) return candidates

    const direction = sort.direction === 'asc' ? 1 : -1
    if (sort.key === 'spawns') return candidates.sort((left, right) => (
      getEnemyCountWeight(left.id, 'SPAWNS', counts) - getEnemyCountWeight(right.id, 'SPAWNS', counts)
    ) * direction)
    if (sort.key === 'index') return candidates.sort((left, right) => {
      if (!left.index) return right.index ? 1 : 0
      if (!right.index) return -1
      return ENEMY_INDEX_ORDER.compare(left.index, right.index) * direction
    })
    return sortEnemyRows(candidates, { key: sort.key, direction: sort.direction })
  }, [counts, findOptions, query, sort])
  const visible = options.slice(0, limit)

  function changeSort(key: EnemyPickerColumn) {
    setSort(current => ({
      key,
      direction: current?.key === key
        ? (current.direction === 'asc' ? 'desc' : 'asc')
        : (key === 'name' || key === 'index' ? 'asc' : 'desc'),
    }))
  }

  return <GoldenglowDetailModal title="敵を選択" closeLabel="敵を選択を閉じる" className="physical-arts-damage-picker"
    parentLocation={parentLocation} onClose={onClose} initialFocusRef={input}>
    <label className="physical-arts-damage-search"><span>敵名・図鑑番号・内部ID</span>
      <input ref={input} type="search" value={query} onChange={event => {
        setQuery(event.currentTarget.value)
        setLimit(PICKER_PAGE_SIZE)
      }} />
    </label>
    <table className="physical-arts-damage-picker-table" aria-label="敵の候補">
      <colgroup>
        <col /><col className="physical-arts-damage-picker-value-column" />
        <col className="physical-arts-damage-enemy-stat-column" span={2} /><col className="physical-arts-damage-picker-value-column" />
      </colgroup>
      <thead><tr>{ENEMY_PICKER_COLUMNS.map(([key, label]) => <TableSortHeader key={key} label={label}
        sortKey={key} sort={sort} onSort={changeSort}
        className={key === 'name' || key === 'index' ? undefined : 'physical-arts-damage-picker-number'} />)}</tr></thead>
      <tbody>
        {visible.length ? visible.map(candidate => {
          const isCurrent = candidate.id === selectedId
          const canSelect = canSelectEnemy(candidate)
          const selectionLabel = `${enemySelectionLabel(candidate)}を選択`
          return <tr key={candidate.id} className={isCurrent ? 'is-selected' : undefined} aria-disabled={!canSelect}
            onClick={canSelect ? () => onSelect(candidate.id) : undefined}>
            <th scope="row" className="physical-arts-damage-picker-name">
              <button type="button" aria-current={isCurrent ? 'true' : undefined} disabled={!canSelect}
                aria-label={canSelect ? selectionLabel : `${selectionLabel}（防御力または術耐性を比較に使用できません）`}>
                {candidate.name}
              </button>
            </th>
            <td>{candidate.index || '—'}</td>
            <td className="physical-arts-damage-picker-number">{formatEnemySelectionStat(candidate.stats.defense)}</td>
            <td className="physical-arts-damage-picker-number">{formatEnemySelectionStat(candidate.stats.magicResistance)}</td>
            <td className="physical-arts-damage-picker-number">{formatEnemySelectionStat(getEnemyCountWeight(candidate.id, 'SPAWNS', counts))}</td>
          </tr>
        }) : <tr><td className="physical-arts-damage-picker-empty" colSpan={ENEMY_PICKER_COLUMNS.length}>
          <span role="status">該当する敵はいません。</span>
        </td></tr>}
      </tbody>
    </table>
    {limit < options.length && <button type="button" className="button secondary" onClick={() => setLimit(limit + PICKER_PAGE_SIZE)}>
      さらに表示
    </button>}
  </GoldenglowDetailModal>
}
