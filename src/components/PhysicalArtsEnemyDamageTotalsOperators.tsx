import { useMemo, useState, type CSSProperties, type Ref } from 'react'
import { DAMAGE_THREE_OUTPUT_KIND_LABELS } from '../lib/damageCalculatorThreeComparison'
import { DAMAGE_THREE_STATISTIC_COLORS } from '../lib/damageThreeAdvantageChart'
import type { EnemyDamageTotalsListState, EnemyDamageTotalsTableImageSource } from '../lib/graphExportDraft'
import { PROFESSION_ORDER } from '../lib/operatorFilters'
import { createOperatorNameMatcher, EMPTY_OPERATOR_FILTERS, matchesOperatorAttributes, type FilterState } from '../lib/operatorSearchFilters'
import { getPhysicalArtsEnemyDamageUnitLabel } from '../lib/physicalArtsEnemyDamage'
import {
  getEnemyDamageTotalsOperatorStages, summarizeEnemyDamageTotalsOperators, type EnemyDamageTotalsOperatorRow,
} from '../lib/physicalArtsEnemyDamageOperatorSummary'
import type { EnemyDamageTotalsArchive } from '../lib/physicalArtsEnemyDamageTotals'
import { PHYSICAL_ARTS_ENEMY_DAMAGE_TOTALS_V2 } from '../lib/physicalArtsEnemyDamageTotalsV2'
import { isRelativeDamageOutputKind } from '../lib/physicalArtsRelativeDamageMargin'
import { VOTE_PAGE_SIZE, VoteListFilters, VoteListPagination } from './PhysicalArtsVoteTables'
import { TableSortHeader, type TableSort } from './TableSortHeader'

const NUMBER = new Intl.NumberFormat('ja-JP', { maximumFractionDigits: 2 })
const SIGNED_NUMBER = new Intl.NumberFormat('ja-JP', { maximumFractionDigits: 2, signDisplay: 'exceptZero' })
const SIGNED_PERCENT = new Intl.NumberFormat('ja-JP', {
  style: 'percent', maximumFractionDigits: 1, minimumFractionDigits: 1, signDisplay: 'exceptZero',
})
const NAMES = new Intl.Collator('ja', { numeric: true })
const SUMMARY_LABEL = 'オペレーター別の合計ダメージ'
const DETAIL_LABEL = 'スキル・段階別の合計ダメージ'
const DAMAGE_COLUMNS = [
  { key: 'physicalTotal', label: '物理', series: 'physical' },
  { key: 'artsTotal', label: '術', series: 'arts' },
] as const
const DAMAGE_SWATCHES = {
  '--damage-totals-physical': DAMAGE_THREE_STATISTIC_COLORS.physical,
  '--damage-totals-arts': DAMAGE_THREE_STATISTIC_COLORS.arts,
} as CSSProperties
const DIFFERENCE_LABEL = '差（物理 − 術）'
const RATE_LABEL = '差率'

type SortKey = EnemyDamageTotalsListState['sortKey']
type OutputKind = EnemyDamageTotalsListState['outputKind']
type OperatorStage = ReturnType<typeof getEnemyDamageTotalsOperatorStages>[number]
type Values = Pick<EnemyDamageTotalsOperatorRow, 'physicalTotal' | 'artsTotal' | 'difference' | 'relativeDifference'>

function formatDifference(value: number) {
  if (value !== 0 && Math.abs(value) < 0.005) return value > 0 ? '+（0.005未満）' : '−（0.005未満）'
  return SIGNED_NUMBER.format(value)
}

function formatRate(value: number | null) {
  if (value === null) return '—'
  if (value !== 0 && Math.abs(value) < 0.0005) return value > 0 ? '+（0.1%未満）' : '−（0.1%未満）'
  return SIGNED_PERCENT.format(value)
}

function compareNames(a: EnemyDamageTotalsOperatorRow, b: EnemyDamageTotalsOperatorRow) {
  return NAMES.compare(a.operator.operatorName, b.operator.operatorName)
    || NAMES.compare(a.operator.operatorId, b.operator.operatorId)
}

function compareOperators(a: EnemyDamageTotalsOperatorRow, b: EnemyDamageTotalsOperatorRow, sort: TableSort<SortKey>) {
  const order = sort.direction === 'asc' ? 1 : -1
  if (sort.key === 'name') return order * compareNames(a, b)
  const left = a[sort.key]
  const right = b[sort.key]
  if (left === null) return right === null ? compareNames(a, b) : 1
  if (right === null) return -1
  return order * (left - right) || compareNames(a, b)
}

export function useEnemyDamageTotalsOperatorList(archive: EnemyDamageTotalsArchive, initial?: EnemyDamageTotalsListState) {
  const [kind, setKind] = useState<OutputKind>(initial?.outputKind ?? PHYSICAL_ARTS_ENEMY_DAMAGE_TOTALS_V2.defaultOutputKind)
  const [filters, setFilters] = useState<FilterState>(() => ({
    ...EMPTY_OPERATOR_FILTERS,
    query: initial?.query ?? '',
    profession: initial?.profession ?? 'ALL',
    rarity: initial?.rarity ?? 'ALL',
  }))
  const [sort, setSort] = useState<TableSort<SortKey>>({
    key: initial?.sortKey ?? 'name',
    direction: initial?.sortDirection === 'descending' ? 'desc' : 'asc',
  })
  const [requestedPage, setPage] = useState(initial?.page ?? 0)
  const summary = useMemo(() => summarizeEnemyDamageTotalsOperators(archive, kind), [archive, kind])
  const matches = useMemo(() => {
    const matchesName = createOperatorNameMatcher(filters.query)
    return summary.filter(({ operator }) => matchesOperatorAttributes(operator, filters)
      && matchesName(operator.operatorName, operator.appellation)).sort((a, b) => compareOperators(a, b, sort))
  }, [summary, filters, sort])
  const pageCount = Math.ceil(matches.length / VOTE_PAGE_SIZE)
  const page = Math.min(requestedPage, Math.max(0, pageCount - 1))
  const start = page * VOTE_PAGE_SIZE
  const rows = matches.slice(start, start + VOTE_PAGE_SIZE)
  const range = `${start + 1}–${start + rows.length}`
  const rangeLabel = rows.length ? `${range} / ${matches.length}人` : '0人'
  const imageRangeLabel = rows.length < matches.length ? `${range}行目 / 全${matches.length}行` : undefined

  function changeKind(value: string) {
    if (!isRelativeDamageOutputKind(value)) return
    setKind(value)
    setPage(0)
  }

  function changeFilters(value: FilterState) {
    setFilters(value)
    setPage(0)
  }

  function changeSort(key: SortKey) {
    setSort(current => ({
      key,
      direction: current.key === key ? current.direction === 'asc' ? 'desc' : 'asc' : key === 'name' ? 'asc' : 'desc',
    }))
    setPage(0)
  }

  function getState(scrollLeft: number, operatorId?: string): EnemyDamageTotalsListState {
    return {
      query: filters.query,
      profession: PROFESSION_ORDER.find(value => value === filters.profession),
      rarity: filters.rarity === 'ALL' ? undefined : filters.rarity,
      outputKind: kind,
      page,
      sortKey: sort.key,
      sortDirection: sort.direction === 'asc' ? 'ascending' : 'descending',
      scrollLeft,
      operatorId,
    }
  }

  return { kind, filters, sort, rows, page, pageCount, rangeLabel, imageRangeLabel,
    changeKind, changeFilters, changeSort, setPage, getState }
}

function damageCells(row: Values) {
  return [...DAMAGE_COLUMNS.map(column => NUMBER.format(row[column.key])), formatDifference(row.difference),
    formatRate(row.relativeDifference)]
}

function operatorCells(row: EnemyDamageTotalsOperatorRow) {
  return [NUMBER.format(row.skillCount), ...damageCells(row)]
}

export function getEnemyDamageTotalsListImage(
  rows: readonly EnemyDamageTotalsOperatorRow[], rangeLabel?: string,
): EnemyDamageTotalsTableImageSource {
  return {
    columns: [{ label: 'オペレーター' }, { label: '対象スキル数', numeric: true },
      ...DAMAGE_COLUMNS.map(column => ({ label: column.label + '（スキル平均）', numeric: true, swatch: column.series })),
      { label: DIFFERENCE_LABEL, numeric: true }, { label: RATE_LABEL, numeric: true }],
    rows: rows.map(row => [row.operator.operatorName, ...operatorCells(row)]),
    rangeLabel,
  }
}

export function getEnemyDamageTotalsDetailImage(rows: readonly OperatorStage[]): EnemyDamageTotalsTableImageSource {
  return {
    columns: [{ label: '番号' }, { label: 'スキル名' }, { label: '段階' },
      ...DAMAGE_COLUMNS.map(column => ({ label: column.label + '合計', numeric: true, swatch: column.series })),
      { label: DIFFERENCE_LABEL, numeric: true }, { label: RATE_LABEL, numeric: true }],
    rows: rows.map(row => [`S${row.skill.index}`, row.skill.name, row.stage.label, ...damageCells(row)]),
  }
}

type Browser = ReturnType<typeof useEnemyDamageTotalsOperatorList>

export function EnemyDamageTotalsOperatorList({ browser, tabLabel, conditions, tableRef, onSelect }: {
  browser: Browser
  tabLabel: string
  conditions: string
  tableRef: Ref<HTMLDivElement>
  onSelect: (operatorId: string) => void
}) {
  const sortProps = { sort: browser.sort, onSort: browser.changeSort }
  return <>
    <VoteListFilters tabLabel={tabLabel} filters={browser.filters} changeFilters={browser.changeFilters}
      searchLabel="オペレーター名" searchPlaceholder="オペレーター名で検索" beforeFilters={
        <label className="physical-arts-damage-totals-kind">
          <span className="initial-filter-label">出力型</span>
          <select value={browser.kind} onChange={event => browser.changeKind(event.target.value)}>
            {Object.entries(DAMAGE_THREE_OUTPUT_KIND_LABELS).map(([kind, label]) => <option key={kind} value={kind}>{label}</option>)}
          </select>
        </label>
      } />
    <div className="physical-arts-vote-toolbar">
      <div className="physical-arts-damage-meta">
        <div>{conditions}</div>
        <div>比較単位　{getPhysicalArtsEnemyDamageUnitLabel(browser.kind)}</div>
      </div>
      <VoteListPagination title={tabLabel} browser={browser} />
    </div>
    <div ref={tableRef} className="damage-two-table-wrap" role="region" aria-label={SUMMARY_LABEL} tabIndex={0}>
      <table className="damage-two-table physical-arts-damage-totals-operator-table" aria-label={SUMMARY_LABEL} style={DAMAGE_SWATCHES}>
        <colgroup><col /><col /></colgroup><colgroup><col /><col /></colgroup><colgroup><col /><col /></colgroup>
        <thead>
          <tr>
            <TableSortHeader {...sortProps} sortKey="name" label="オペレーター" rowSpan={2} />
            <TableSortHeader {...sortProps} sortKey="skillCount" label="対象スキル数" rowSpan={2} />
            <th scope="colgroup" colSpan={2}>1スキルあたりの合計ダメージ</th>
            <TableSortHeader {...sortProps} sortKey="difference" label={DIFFERENCE_LABEL} rowSpan={2} />
            <TableSortHeader {...sortProps} sortKey="relativeDifference" label={RATE_LABEL} rowSpan={2} />
          </tr>
          <tr>{DAMAGE_COLUMNS.map(column =>
            <TableSortHeader key={column.key} {...sortProps} sortKey={column.key} label={column.label}
              className={`physical-arts-damage-totals-column-${column.series}`} />)}</tr>
        </thead>
        <tbody>
          {browser.rows.map(row => <tr key={row.operator.operatorId}>
            <th scope="row"><button type="button" className="text-button dc3-matrix-status-button"
              data-damage-totals-operator={row.operator.operatorId} aria-haspopup="dialog"
              aria-label={row.operator.operatorName + 'のスキル・段階別内訳'} onClick={() => onSelect(row.operator.operatorId)}>
              {row.operator.operatorName}
            </button></th>
            {operatorCells(row).map((value, index) => <td key={index}>{value}</td>)}
          </tr>)}
          {!browser.rows.length && <tr><td colSpan={6} role="status">該当するオペレーターはいません。</td></tr>}
        </tbody>
      </table>
    </div>
  </>
}

export function EnemyDamageTotalsStageTable({ rows, onSelect }: {
  rows: readonly OperatorStage[]
  onSelect: (entryId: string) => void
}) {
  return <div className="damage-two-table-wrap" role="region" aria-label={DETAIL_LABEL} tabIndex={0}>
    <table className="damage-two-table physical-arts-damage-totals-stage-table" aria-label={DETAIL_LABEL}>
      <thead><tr>
        <th scope="col">番号</th><th scope="col">スキル名</th><th scope="col">段階</th>
        {DAMAGE_COLUMNS.map(column => <th key={column.key} scope="col">
          <span className="physical-arts-damage-totals-swatch" aria-hidden="true"
            style={{ backgroundColor: DAMAGE_THREE_STATISTIC_COLORS[column.series] }} />{column.label}合計
        </th>)}
        <th scope="col">{DIFFERENCE_LABEL}</th><th scope="col">{RATE_LABEL}</th>
      </tr></thead>
      <tbody>{rows.map(row => <tr key={row.stage.key}>
        <th scope="row">S{row.skill.index}</th>
        <td>{row.skill.name}</td>
        <td><button type="button" className="text-button dc3-matrix-status-button"
          aria-label={`S${row.skill.index} ${row.skill.name} ${row.stage.label}の個別比較`}
          onClick={() => onSelect(row.stage.key)}>{row.stage.label}</button></td>
        {damageCells(row).map((value, index) => <td key={index}>{value}</td>)}
      </tr>)}</tbody>
    </table>
  </div>
}
