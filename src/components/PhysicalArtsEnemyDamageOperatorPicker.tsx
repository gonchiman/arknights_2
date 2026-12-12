import { useMemo, useRef, useState } from 'react'
import { getProfessionLabel, PROFESSION_ORDER } from '../lib/operatorFilters'
import { getOperatorReleaseDateJp } from '../lib/operatorReleaseDates'
import {
  buildSubProfessionOptions, createOperatorNameMatcher, EMPTY_OPERATOR_FILTERS, getRecentOperatorRows, hasActiveOperatorFilters,
  matchesOperatorAttributes, type FilterState,
} from '../lib/operatorSearchFilters'
import type { SkillRecord } from '../types/skill'
import { DamageChoiceButtons } from './DamageChoiceButtons'
import { FilterResetButton, Filters } from './Filters'
import { GoldenglowDetailModal } from './GoldenglowDetailModal'
import { TableSortHeader, type TableSort } from './TableSortHeader'
import { useRecentOperators } from './useRecentOperators'
import './PhysicalArtsPicker.css'
import './PhysicalArtsEnemyDamageOperatorPicker.css'

const PICKER_PAGE_SIZE = 15
const OPERATOR_NAME_ORDER = new Intl.Collator('ja', { numeric: true })
const PROFESSION_OPTIONS = PROFESSION_ORDER.map(value => ({ value, label: getProfessionLabel(value) }))
const PROFESSION_RANK = new Map<string, number>(PROFESSION_ORDER.map((profession, index) => [profession, index]))
const COLUMNS = [
  ['name', 'オペレーター名'], ['profession', '職業'], ['rarity', 'レアリティ'], ['releaseDateJp', '日本版実装日'],
] as const
type OperatorPickerColumn = (typeof COLUMNS)[number][0]
export type PhysicalArtsOperatorPickerRow = Pick<SkillRecord,
  'operatorId' | 'operatorName' | 'profession' | 'professionLabel' | 'rarity' | 'nameInitial' | 'subProfessionId' | 'subProfessionName'
>

export function PhysicalArtsEnemyDamageOperatorPicker({
  operators, operatorAppellations, selectedOperatorId, parentLocation, onSelect, onClose,
}: {
  operators: readonly PhysicalArtsOperatorPickerRow[]
  operatorAppellations: ReadonlyMap<string, string>
  selectedOperatorId?: string
  parentLocation: readonly string[]
  onSelect: (id: string) => void
  onClose: () => void
}) {
  const [filters, setFilters] = useState(EMPTY_OPERATOR_FILTERS)
  const [limit, setLimit] = useState(PICKER_PAGE_SIZE)
  const [sort, setSort] = useState<TableSort<OperatorPickerColumn> | null>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const { recentOperatorIds, rememberOperator } = useRecentOperators()
  const recentOperators = useMemo(() => getRecentOperatorRows(operators, recentOperatorIds), [operators, recentOperatorIds])
  const subProfessionOptions = useMemo(() => filters.profession === 'ALL'
    ? undefined : buildSubProfessionOptions(operators, filters.profession), [operators, filters.profession])
  const candidates = useMemo(() => {
    const matchesName = createOperatorNameMatcher(filters.query)
    const direction = sort?.direction === 'desc' ? -1 : 1
    return operators.filter(row => matchesOperatorAttributes(row, filters)
      && matchesName(row.operatorName, operatorAppellations.get(row.operatorId)))
      .sort((left, right) => {
        const byName = OPERATOR_NAME_ORDER.compare(left.operatorName, right.operatorName)
          || OPERATOR_NAME_ORDER.compare(left.operatorId, right.operatorId)
        if (!sort) return Number(right.operatorId === selectedOperatorId) - Number(left.operatorId === selectedOperatorId) || byName
        if (sort.key === 'name') return byName * direction
        if (sort.key === 'rarity') return (left.rarity - right.rarity) * direction || byName
        if (sort.key === 'releaseDateJp') {
          const leftDate = getOperatorReleaseDateJp(left.operatorId)
          const rightDate = getOperatorReleaseDateJp(right.operatorId)
          if (leftDate === null) return rightDate === null ? byName : 1
          if (rightDate === null) return -1
          return leftDate.localeCompare(rightDate) * direction || byName
        }
        const leftRank = PROFESSION_RANK.get(left.profession) ?? PROFESSION_ORDER.length
        const rightRank = PROFESSION_RANK.get(right.profession) ?? PROFESSION_ORDER.length
        return (leftRank - rightRank) * direction || byName
      })
  }, [operators, operatorAppellations, selectedOperatorId, filters, sort])

  function changeFilters(value: FilterState) {
    setFilters(value)
    setLimit(PICKER_PAGE_SIZE)
  }

  function selectOperator(operatorId: string) {
    rememberOperator(operatorId)
    onSelect(operatorId)
  }

  function changeSort(key: OperatorPickerColumn) {
    setSort(current => ({
      key,
      direction: current?.key === key
        ? (current.direction === 'asc' ? 'desc' : 'asc')
        : (key === 'rarity' || key === 'releaseDateJp' ? 'desc' : 'asc'),
    }))
  }

  return <GoldenglowDetailModal title="オペレーターを選択" closeLabel="オペレーター選択を閉じる"
    className="physical-arts-damage-picker physical-arts-damage-operator-picker" parentLocation={parentLocation}
    onClose={onClose} initialFocusRef={searchRef}>
    <div className="physical-arts-damage-operator-search">
      <label className="physical-arts-damage-search"><span>オペレーター名</span>
        <input type="search" ref={searchRef} value={filters.query} autoComplete="off"
          onChange={event => changeFilters({ ...filters, query: event.currentTarget.value })} />
      </label>
      <FilterResetButton value={filters} onReset={() => {
        changeFilters(EMPTY_OPERATOR_FILTERS)
        searchRef.current?.focus()
      }} />
    </div>
    <Filters value={filters} professionOptions={PROFESSION_OPTIONS} subProfessionOptions={subProfessionOptions} onChange={changeFilters}
      showSearch={false} showNameInitial={false} headingLabel={null} />
    {!hasActiveOperatorFilters(filters) && recentOperators.length > 0 && <DamageChoiceButtons
      title="最近選んだオペレーター" selectedId={selectedOperatorId}
      options={recentOperators.map(operator => ({ id: operator.operatorId, label: operator.operatorName }))}
      onSelect={selectOperator} />}
    <table className="physical-arts-damage-picker-table" aria-label="オペレーターの候補">
      <colgroup>
        <col /><col className="physical-arts-damage-operator-profession-column" />
        <col className="physical-arts-damage-picker-value-column" /><col className="physical-arts-damage-operator-date-column" />
      </colgroup>
      <thead><tr>{COLUMNS.map(([key, label]) => <TableSortHeader key={key} label={label}
        sortKey={key} sort={sort} onSort={changeSort}
        className={key === 'rarity' || key === 'releaseDateJp' ? 'physical-arts-damage-picker-number' : undefined} />)}</tr></thead>
      <tbody>
        {candidates.length ? candidates.slice(0, limit).map(operator => {
          const isCurrent = operator.operatorId === selectedOperatorId
          const releaseDate = getOperatorReleaseDateJp(operator.operatorId)
          return <tr key={operator.operatorId} className={isCurrent ? 'is-selected' : undefined}
            onClick={() => selectOperator(operator.operatorId)}>
            <th scope="row" className="physical-arts-damage-picker-name">
              <button type="button" aria-current={isCurrent ? 'true' : undefined} aria-label={`${operator.operatorName}を選択`}>
                {operator.operatorName}
              </button>
            </th>
            <td>{operator.professionLabel}</td>
            <td className="physical-arts-damage-picker-number">★{operator.rarity}</td>
            <td className="physical-arts-damage-picker-number">
              {releaseDate ? <time dateTime={releaseDate}>{releaseDate.replaceAll('-', '/')}</time> : '未確認'}
            </td>
          </tr>
        }) : <tr><td className="physical-arts-damage-picker-empty" colSpan={COLUMNS.length}>
          <span role="status">該当するオペレーターはいません。</span>
        </td></tr>}
      </tbody>
    </table>
    {limit < candidates.length && <button type="button" className="button secondary" onClick={() => setLimit(current => current + PICKER_PAGE_SIZE)}>
      さらに表示
    </button>}
  </GoldenglowDetailModal>
}
