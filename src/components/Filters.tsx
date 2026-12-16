import { getProfessionColor, OPERATOR_INITIAL_LABELS } from '../lib/operatorFilters'
import { hasActiveOperatorFilters, type FilterState } from '../lib/operatorSearchFilters'
import { OPERATOR_INITIALS } from '../types/skill'
import type { CSSProperties, ReactNode, Ref } from 'react'

export type { FilterState } from '../lib/operatorSearchFilters'

const RARITIES = [6, 5, 4, 3, 2, 1] as const

export interface FilterOption {
  value: string
  label: string
}

interface Props {
  value: FilterState
  professionOptions: readonly FilterOption[]
  subProfessionOptions?: FilterOption[]
  onChange: (next: FilterState) => void
  onReset?: () => void
  searchPlaceholder?: string
  searchLabel?: string
  searchType?: 'text' | 'search'
  searchRef?: Ref<HTMLInputElement>
  searchFirst?: boolean
  afterSearch?: ReactNode
  rarityFirst?: boolean
  showNameInitial?: boolean
  showSearch?: boolean
  headingLabel?: string | null
}

export function FilterResetButton({ value, onReset }: { value: FilterState; onReset: () => void }) {
  return <button type="button" className="filter-reset-button" disabled={!hasActiveOperatorFilters(value)} onClick={onReset}>
    条件をリセット
  </button>
}

export function Filters({
  value,
  professionOptions,
  subProfessionOptions,
  onChange,
  onReset,
  searchPlaceholder = 'オペレーター名・スキル名・説明文で検索',
  searchLabel = '文字検索',
  searchType = 'text',
  searchRef,
  searchFirst = false,
  afterSearch,
  rarityFirst = false,
  showNameInitial = true,
  showSearch = true,
  headingLabel = '検索条件',
}: Props) {
  const reset = onReset && <FilterResetButton value={value} onReset={onReset} />
  const search = showSearch && (
    <label className="search-filter">
      <span className="initial-filter-label">{searchLabel}</span>
      <input
        ref={searchRef}
        type={searchType}
        className="search"
        value={value.query}
        onChange={(event) => onChange({ ...value, query: event.target.value })}
        placeholder={searchPlaceholder}
      />
    </label>
  )

  const changeProfession = (profession: string | 'ALL') => onChange({
    ...value,
    profession,
    subProfession: profession === value.profession ? value.subProfession : 'ALL',
  })

  const rarityFilter = (
    <div className="initial-filter rarity-filter" role="group" aria-label="レアリティ">
      <span className="initial-filter-label">レアリティ</span>
      <button
        type="button"
        className={`initial-button ${value.rarity === 'ALL' ? 'active' : ''}`}
        aria-pressed={value.rarity === 'ALL'}
        onClick={() => onChange({ ...value, rarity: 'ALL' })}
      >
        すべて
      </button>
      {RARITIES.map((rarity) => (
        <button
          type="button"
          className={`initial-button ${value.rarity === rarity ? 'active' : ''}`}
          aria-pressed={value.rarity === rarity}
          onClick={() => onChange({ ...value, rarity })}
          key={rarity}
        >
          ★{rarity}
        </button>
      ))}
    </div>
  )

  return (
    <div className="filters">
      {searchFirst ? <div className="filters-search-first">{search}{reset}</div> : headingLabel !== null && <div className="filters-heading">
        {headingLabel && <span>{headingLabel}</span>}
        {reset}
      </div>}
      {searchFirst && afterSearch}
      {showNameInitial && <div className="initial-filter" role="group" aria-label="オペレーター名の頭文字">
        <span className="initial-filter-label">頭文字</span>
        <button
          type="button"
          className={`initial-button ${value.nameInitial === 'ALL' ? 'active' : ''}`}
          aria-pressed={value.nameInitial === 'ALL'}
          onClick={() => onChange({ ...value, nameInitial: 'ALL' })}
        >
          すべて
        </button>
        {OPERATOR_INITIALS.map((initial) => (
          <button
            type="button"
            className={`initial-button ${value.nameInitial === initial ? 'active' : ''}`}
            aria-pressed={value.nameInitial === initial}
            onClick={() => onChange({ ...value, nameInitial: initial })}
            key={initial}
          >
            {OPERATOR_INITIAL_LABELS[initial]}
          </button>
        ))}
      </div>}
      {rarityFirst && rarityFilter}
      <div className="initial-filter profession-filter" role="group" aria-label="職業">
        <span className="initial-filter-label">職業</span>
        <button
          type="button"
          className={`initial-button ${value.profession === 'ALL' ? 'active' : ''}`}
          aria-pressed={value.profession === 'ALL'}
          onClick={() => changeProfession('ALL')}
        >
          すべて
        </button>
        {professionOptions.map((option) => (
          <button
            type="button"
            className={`initial-button profession-button ${value.profession === option.value ? 'active' : ''}`}
            aria-pressed={value.profession === option.value}
            onClick={() => changeProfession(option.value)}
            style={getProfessionButtonStyle(option.value)}
            key={option.value}
          >
            {option.label}
          </button>
        ))}
      </div>
      {subProfessionOptions && (
        <div
          className="initial-filter subprofession-filter"
          role={value.profession === 'ALL' ? undefined : 'group'}
          aria-label={value.profession === 'ALL' ? undefined : '職分'}
        >
          <span className="initial-filter-label">職分</span>
          {value.profession === 'ALL' ? (
            <span className="subprofession-filter-hint">職業を選択すると職分を選べます</span>
          ) : (
            <>
              <button
                type="button"
                className={`initial-button ${value.subProfession === 'ALL' ? 'active' : ''}`}
                aria-pressed={value.subProfession === 'ALL'}
                onClick={() => onChange({ ...value, subProfession: 'ALL' })}
              >
                すべて
              </button>
              {subProfessionOptions.map((option) => (
                <button
                  type="button"
                  className={`initial-button ${value.subProfession === option.value ? 'active' : ''}`}
                  aria-pressed={value.subProfession === option.value}
                  onClick={() => onChange({ ...value, subProfession: option.value })}
                  key={option.value}
                >
                  {option.label}
                </button>
              ))}
            </>
          )}
        </div>
      )}
      {!rarityFirst && rarityFilter}
      {!searchFirst && <>{search}{afterSearch}</>}
    </div>
  )
}

function getProfessionButtonStyle(profession: string): CSSProperties | undefined {
  const color = getProfessionColor(profession)
  if (!color) return undefined
  return {
    '--profession-color': color.main,
  } as CSSProperties
}
