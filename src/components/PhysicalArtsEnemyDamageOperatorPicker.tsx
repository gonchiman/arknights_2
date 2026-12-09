import { useMemo, useRef, useState } from 'react'
import { getProfessionLabel, PROFESSION_ORDER } from '../lib/operatorFilters'
import { createOperatorNameMatcher, EMPTY_OPERATOR_FILTERS, matchesOperatorAttributes, type FilterState } from '../lib/operatorSearchFilters'
import type { SkillRecord } from '../types/skill'
import { FilterResetButton, Filters } from './Filters'
import { GoldenglowDetailModal } from './GoldenglowDetailModal'
import './PhysicalArtsEnemyDamageOperatorPicker.css'

const PICKER_PAGE_SIZE = 15
const OPERATOR_NAME_ORDER = new Intl.Collator('ja', { numeric: true })
const PROFESSION_OPTIONS = PROFESSION_ORDER.map(value => ({ value, label: getProfessionLabel(value) }))

export function PhysicalArtsEnemyDamageOperatorPicker({
  operators, operatorAppellations, selectedOperatorId, parentLocation, onSelect, onClose,
}: {
  operators: readonly SkillRecord[]
  operatorAppellations: ReadonlyMap<string, string>
  selectedOperatorId?: string
  parentLocation: readonly string[]
  onSelect: (id: string) => void
  onClose: () => void
}) {
  const [filters, setFilters] = useState(EMPTY_OPERATOR_FILTERS)
  const [limit, setLimit] = useState(PICKER_PAGE_SIZE)
  const searchRef = useRef<HTMLInputElement>(null)
  const candidates = useMemo(() => {
    const matchesName = createOperatorNameMatcher(filters.query)
    return operators.filter(row => matchesOperatorAttributes(row, filters)
      && matchesName(row.operatorName, operatorAppellations.get(row.operatorId)))
      .sort((left, right) => Number(right.operatorId === selectedOperatorId) - Number(left.operatorId === selectedOperatorId)
        || OPERATOR_NAME_ORDER.compare(left.operatorName, right.operatorName)
        || OPERATOR_NAME_ORDER.compare(left.operatorId, right.operatorId))
  }, [operators, operatorAppellations, selectedOperatorId, filters])

  function changeFilters(value: FilterState) {
    setFilters(value)
    setLimit(PICKER_PAGE_SIZE)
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
    <Filters value={filters} professionOptions={PROFESSION_OPTIONS} onChange={changeFilters}
      showSearch={false} showNameInitial={false} headingLabel={null} />
    {candidates.length ? <ul className="physical-arts-damage-candidates" aria-label="候補">
      {candidates.slice(0, limit).map(operator => <li key={operator.operatorId}>
        <button type="button" aria-current={operator.operatorId === selectedOperatorId ? 'true' : undefined}
          onClick={() => onSelect(operator.operatorId)}>
          <strong>{operator.operatorName}</strong>
          <small>{operator.professionLabel} · ★{operator.rarity}</small>
        </button>
      </li>)}
    </ul> : <p role="status">該当するオペレーターはいません。</p>}
    {limit < candidates.length && <button type="button" className="button secondary" onClick={() => setLimit(current => current + PICKER_PAGE_SIZE)}>
      さらに表示
    </button>}
  </GoldenglowDetailModal>
}
