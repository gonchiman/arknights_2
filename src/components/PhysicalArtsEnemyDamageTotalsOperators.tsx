import { useMemo, useState, type CSSProperties, type ReactNode, type Ref } from 'react'
import { DAMAGE_THREE_OUTPUT_KIND_LABELS } from '../lib/damageCalculatorThreeComparison'
import { DAMAGE_THREE_STATISTIC_COLORS } from '../lib/damageThreeAdvantageChart'
import type { EnemyDamageTotalsListState, EnemyDamageTotalsSkillListState, EnemyDamageTotalsTableImageSource } from '../lib/graphExportDraft'
import { PROFESSION_ORDER } from '../lib/operatorFilters'
import { createOperatorNameMatcher, EMPTY_OPERATOR_FILTERS, matchesOperatorAttributes, type FilterState } from '../lib/operatorSearchFilters'
import { getPhysicalArtsEnemyDamageUnitLabel } from '../lib/physicalArtsEnemyDamage'
import {
  getEnemyDamageTotalsOperatorStages, summarizeEnemyDamageTotalsOperators, summarizeEnemyDamageTotalsSkills,
  type EnemyDamageTotalsOperatorRow, type EnemyDamageTotalsSkillRow,
} from '../lib/physicalArtsEnemyDamageOperatorSummary'
import type { EnemyDamageTotalsArchive, EnemyDamageTotalsOperator } from '../lib/physicalArtsEnemyDamageTotals'
import { PHYSICAL_ARTS_ENEMY_DAMAGE_TOTALS_V2 } from '../lib/physicalArtsEnemyDamageTotalsV2'
import { PHYSICAL_ARTS_ENEMY_DAMAGE_TOTALS_V3 } from '../lib/physicalArtsEnemyDamageTotalsV3'
import { isRelativeDamageOutputSelection, RELATIVE_DAMAGE_OUTPUT_OPTIONS } from '../lib/physicalArtsRelativeDamageOutput'
import { VOTE_PAGE_SIZE, VoteListFilters, VoteListPagination } from './PhysicalArtsVoteTables'
import { TableSortHeader, type TableSort } from './TableSortHeader'

const NUMBER = new Intl.NumberFormat('ja-JP', { maximumFractionDigits: 2 })
const SIGNED_NUMBER = new Intl.NumberFormat('ja-JP', { maximumFractionDigits: 2, signDisplay: 'exceptZero' })
const SIGNED_PERCENT = new Intl.NumberFormat('ja-JP', {
  style: 'percent', maximumFractionDigits: 1, minimumFractionDigits: 1, signDisplay: 'exceptZero',
})
const NAMES = new Intl.Collator('ja', { numeric: true })
const SUMMARY_LABEL = 'オペレーター別の合計ダメージ'
const SKILL_SUMMARY_LABEL = 'スキル別の合計ダメージ'
const DETAIL_LABEL = 'スキル・段階別の合計ダメージ'
const OPERATOR_LABEL = 'オペレーター'
const SKILL_INDEX_LABEL = 'S番号'
const SKILL_NAME_LABEL = 'スキル名'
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
const OUTPUT_KIND_LABEL = '出力型'
const OPERATOR_ASCENDING_KEYS = ['name'] as const
const SKILL_ASCENDING_KEYS = ['name', 'skillIndex', 'skillName'] as const

type SortKey = EnemyDamageTotalsListState['sortKey']
type SkillSortKey = EnemyDamageTotalsSkillListState['sortKey']
type OutputKind = EnemyDamageTotalsListState['outputKind']
type OperatorStage = ReturnType<typeof getEnemyDamageTotalsOperatorStages>[number]
type Values = Pick<EnemyDamageTotalsOperatorRow, 'physicalTotal' | 'artsTotal' | 'difference' | 'relativeDifference'>

export function getEnemyDamageTotalsListUnitLabel(kind: OutputKind) {
  return kind === 'ALL' ? '各段階の出力1回分' : getPhysicalArtsEnemyDamageUnitLabel(kind)
}

function formatDifference(value: number) {
  if (value !== 0 && Math.abs(value) < 0.005) return value > 0 ? '+（0.005未満）' : '−（0.005未満）'
  return SIGNED_NUMBER.format(value)
}

function formatRate(value: number | null) {
  if (value === null) return '—'
  if (value !== 0 && Math.abs(value) < 0.0005) return value > 0 ? '+（0.1%未満）' : '−（0.1%未満）'
  return SIGNED_PERCENT.format(value)
}

function compareNames(a: EnemyDamageTotalsOperator, b: EnemyDamageTotalsOperator) {
  return NAMES.compare(a.operatorName, b.operatorName) || NAMES.compare(a.operatorId, b.operatorId)
}

function compareNumbers(left: number | null, right: number | null, order: number) {
  if (left === null) return right === null ? 0 : 1
  if (right === null) return -1
  return order * (left - right)
}

function compareOperators(a: EnemyDamageTotalsOperatorRow, b: EnemyDamageTotalsOperatorRow, sort: TableSort<SortKey>) {
  const order = sort.direction === 'asc' ? 1 : -1
  if (sort.key === 'name') return order * compareNames(a.operator, b.operator)
  return compareNumbers(a[sort.key], b[sort.key], order) || compareNames(a.operator, b.operator)
}

function compareSkills(a: EnemyDamageTotalsSkillRow, b: EnemyDamageTotalsSkillRow, sort: TableSort<SkillSortKey>) {
  const order = sort.direction === 'asc' ? 1 : -1
  let comparison: number
  switch (sort.key) {
    case 'name': comparison = order * NAMES.compare(a.operator.operatorName, b.operator.operatorName); break
    case 'skillName': comparison = order * NAMES.compare(a.skill.name, b.skill.name); break
    case 'skillIndex': comparison = order * (a.skill.index - b.skill.index); break
    default: comparison = compareNumbers(a[sort.key], b[sort.key], order)
  }
  return comparison || compareNames(a.operator, b.operator)
    || a.skill.index - b.skill.index || NAMES.compare(a.skill.key, b.skill.key)
}

type ListContentState<Key> = Omit<EnemyDamageTotalsListState, 'operatorId' | 'sortKey' | 'scrollLeft'> & { sortKey: Key }

function useDamageTotalsListControls<Key extends string>(
  ascendingKeys: readonly [Key, ...Key[]], defaultKind: OutputKind, initial?: ListContentState<Key>,
) {
  const [kind, setKind] = useState<OutputKind>(initial?.outputKind ?? defaultKind)
  const [filters, setFilters] = useState<FilterState>(() => ({
    ...EMPTY_OPERATOR_FILTERS,
    query: initial?.query ?? '',
    profession: initial?.profession ?? 'ALL',
    rarity: initial?.rarity ?? 'ALL',
  }))
  const [sort, setSort] = useState<TableSort<Key>>({
    key: initial?.sortKey ?? ascendingKeys[0],
    direction: initial?.sortDirection === 'descending' ? 'desc' : 'asc',
  })
  const [requestedPage, setPage] = useState(initial?.page ?? 0)
  function changeKind(value: string) {
    if (!isRelativeDamageOutputSelection(value)) return
    setKind(value)
    setPage(0)
  }

  function changeFilters(value: FilterState) {
    setFilters(value)
    setPage(0)
  }

  function changeSort(key: Key) {
    setSort(current => ({
      key,
      direction: current.key === key ? current.direction === 'asc' ? 'desc' : 'asc' : ascendingKeys.includes(key) ? 'asc' : 'desc',
    }))
    setPage(0)
  }

  function getContentState(page: number): ListContentState<Key> {
    return {
      query: filters.query,
      profession: PROFESSION_ORDER.find(value => value === filters.profession),
      rarity: filters.rarity === 'ALL' ? undefined : filters.rarity,
      outputKind: kind,
      page,
      sortKey: sort.key,
      sortDirection: sort.direction === 'asc' ? 'ascending' : 'descending',
    }
  }

  return { kind, filters, sort, requestedPage, changeKind, changeFilters, changeSort, setPage, getContentState }
}

function paginateDamageTotals<Row>(matches: readonly Row[], requestedPage: number, unit: string) {
  const pageCount = Math.ceil(matches.length / VOTE_PAGE_SIZE)
  const page = Math.min(requestedPage, Math.max(0, pageCount - 1))
  const start = page * VOTE_PAGE_SIZE
  const rows = matches.slice(start, start + VOTE_PAGE_SIZE)
  const range = `${start + 1}–${start + rows.length}`
  const rangeLabel = rows.length ? `${range} / ${matches.length}${unit}` : `0${unit}`
  const imageRangeLabel = rows.length < matches.length ? `${range}行目 / 全${matches.length}行` : undefined
  return { rows, page, pageCount, rangeLabel, imageRangeLabel }
}

export function useEnemyDamageTotalsOperatorList(archive: EnemyDamageTotalsArchive, initial?: EnemyDamageTotalsListState) {
  const { getContentState, requestedPage, ...controls } = useDamageTotalsListControls<SortKey>(
    OPERATOR_ASCENDING_KEYS, PHYSICAL_ARTS_ENEMY_DAMAGE_TOTALS_V2.defaultOutputKind, initial,
  )
  const { kind, filters, sort } = controls
  const summary = useMemo(() => summarizeEnemyDamageTotalsOperators(archive, kind), [archive, kind])
  const matches = useMemo(() => {
    const matchesName = createOperatorNameMatcher(filters.query)
    return summary.filter(({ operator }) => matchesOperatorAttributes(operator, filters)
      && matchesName(operator.operatorName, operator.appellation)).sort((a, b) => compareOperators(a, b, sort))
  }, [summary, filters, sort])
  const pagination = paginateDamageTotals(matches, requestedPage, '人')
  function getState(scrollLeft: number, operatorId?: string): EnemyDamageTotalsListState {
    return { ...getContentState(pagination.page), scrollLeft, operatorId }
  }
  return { ...controls, ...pagination, getState }
}

export function useEnemyDamageTotalsSkillList(archive: EnemyDamageTotalsArchive, initial?: EnemyDamageTotalsSkillListState) {
  const { getContentState, requestedPage, ...controls } = useDamageTotalsListControls<SkillSortKey>(
    SKILL_ASCENDING_KEYS, PHYSICAL_ARTS_ENEMY_DAMAGE_TOTALS_V3.defaultOutputKind, initial,
  )
  const { kind, filters, sort } = controls
  const summary = useMemo(() => summarizeEnemyDamageTotalsSkills(archive, kind), [archive, kind])
  const matches = useMemo(() => {
    const matchesName = createOperatorNameMatcher(filters.query)
    return summary.filter(({ operator, skill }) => matchesOperatorAttributes(operator, filters)
      && matchesName(`${operator.operatorName} S${skill.index} ${skill.name}`, operator.appellation))
      .sort((a, b) => compareSkills(a, b, sort))
  }, [summary, filters, sort])
  const pagination = paginateDamageTotals(matches, requestedPage, '件')
  function getState(scrollLeft: number, skillId?: string): EnemyDamageTotalsSkillListState {
    return { ...getContentState(pagination.page), scrollLeft, skillId }
  }
  return { ...controls, ...pagination, matches, getState }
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
    columns: [{ label: OPERATOR_LABEL }, { label: '対象スキル数', numeric: true },
      ...DAMAGE_COLUMNS.map(column => ({ label: column.label + '（スキル平均）', numeric: true, swatch: column.series })),
      { label: DIFFERENCE_LABEL, numeric: true }, { label: RATE_LABEL, numeric: true }],
    rows: rows.map(row => [row.operator.operatorName, ...operatorCells(row)]),
    rangeLabel,
  }
}

export function getEnemyDamageTotalsSkillListImage(
  rows: readonly EnemyDamageTotalsSkillRow[], rangeLabel?: string,
): EnemyDamageTotalsTableImageSource {
  return {
    columns: [{ label: OPERATOR_LABEL }, { label: SKILL_INDEX_LABEL }, { label: SKILL_NAME_LABEL },
      ...DAMAGE_COLUMNS.map(column => ({ label: column.label + '（段階平均）', numeric: true, swatch: column.series })),
      { label: DIFFERENCE_LABEL, numeric: true }, { label: RATE_LABEL, numeric: true }],
    rows: rows.map(row => [row.operator.operatorName, `S${row.skill.index}`, row.skill.name, ...damageCells(row)]),
    rangeLabel,
  }
}

export function getEnemyDamageTotalsDetailImage(
  rows: readonly OperatorStage[], includeOutputKind: boolean,
): EnemyDamageTotalsTableImageSource {
  return {
    columns: [{ label: '番号' }, { label: 'スキル名' }, { label: '段階' },
      ...(includeOutputKind ? [{ label: OUTPUT_KIND_LABEL }] : []),
      ...DAMAGE_COLUMNS.map(column => ({ label: column.label + '合計', numeric: true, swatch: column.series })),
      { label: DIFFERENCE_LABEL, numeric: true }, { label: RATE_LABEL, numeric: true }],
    rows: rows.map(row => [`S${row.skill.index}`, row.skill.name, row.stage.label,
      ...(includeOutputKind ? [DAMAGE_THREE_OUTPUT_KIND_LABELS[row.stage.kind]] : []), ...damageCells(row)]),
  }
}

type Browser = ReturnType<typeof useEnemyDamageTotalsOperatorList>
type SkillBrowser = ReturnType<typeof useEnemyDamageTotalsSkillList>

function DamageTotalsListTools({ browser, tabLabel, conditions, searchLabel, searchPlaceholder, showPagination = true }: {
  browser: Pick<Browser, 'filters' | 'changeFilters' | 'kind' | 'changeKind' | 'page' | 'pageCount' | 'rangeLabel' | 'setPage'>
  tabLabel: string
  conditions: string
  searchLabel: string
  searchPlaceholder: string
  showPagination?: boolean
}) {
  return <>
    <VoteListFilters tabLabel={tabLabel} filters={browser.filters} changeFilters={browser.changeFilters}
      searchLabel={searchLabel} searchPlaceholder={searchPlaceholder} beforeFilters={
        <label className="physical-arts-damage-totals-kind">
          <span className="initial-filter-label">{OUTPUT_KIND_LABEL}</span>
          <select value={browser.kind} onChange={event => browser.changeKind(event.target.value)}>
            {RELATIVE_DAMAGE_OUTPUT_OPTIONS.map(kind => <option key={kind} value={kind}>
              {kind === 'ALL' ? '全体' : DAMAGE_THREE_OUTPUT_KIND_LABELS[kind]}
            </option>)}
          </select>
        </label>
      } />
    <div className="physical-arts-vote-toolbar">
      <div className="physical-arts-damage-meta">
        <div>{conditions}</div>
        <div>比較単位　{getEnemyDamageTotalsListUnitLabel(browser.kind)}</div>
      </div>
      {showPagination && <VoteListPagination title={tabLabel} browser={browser} />}
    </div>
  </>
}

export function EnemyDamageTotalsOperatorList({ browser, tabLabel, conditions, tableRef, onSelect }: {
  browser: Browser
  tabLabel: string
  conditions: string
  tableRef: Ref<HTMLDivElement>
  onSelect: (operatorId: string) => void
}) {
  const sortProps = { sort: browser.sort, onSort: browser.changeSort }
  return <>
    <DamageTotalsListTools browser={browser} tabLabel={tabLabel} conditions={conditions}
      searchLabel="オペレーター名" searchPlaceholder="オペレーター名で検索" />
    <div ref={tableRef} className="damage-two-table-wrap" role="region" aria-label={SUMMARY_LABEL} tabIndex={0}>
      <table className="damage-two-table physical-arts-damage-totals-list-table physical-arts-damage-totals-operator-table"
        aria-label={SUMMARY_LABEL} style={DAMAGE_SWATCHES}>
        <colgroup><col /><col /></colgroup><colgroup><col /><col /></colgroup><colgroup><col /><col /></colgroup>
        <thead>
          <tr>
            <TableSortHeader {...sortProps} sortKey="name" label={OPERATOR_LABEL} rowSpan={2} />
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

export function EnemyDamageTotalsSkillResults({ browser, tabLabel, conditions, tableRef, onSelect, viewHeader, histogram }: {
  browser: SkillBrowser
  tabLabel: string
  conditions: string
  tableRef: Ref<HTMLDivElement>
  onSelect: (skillId: string) => void
  viewHeader: ReactNode
  histogram?: ReactNode
}) {
  const sortProps = { sort: browser.sort, onSort: browser.changeSort }
  return <>
    <DamageTotalsListTools browser={browser} tabLabel={tabLabel} conditions={conditions} showPagination={false}
      searchLabel="スキル検索" searchPlaceholder="オペレーター名・スキル名・S番号で検索" />
    {viewHeader}
    {histogram ?? <>
      <VoteListPagination title={tabLabel} browser={browser} />
      <div ref={tableRef} className="damage-two-table-wrap" role="region" aria-label={SKILL_SUMMARY_LABEL} tabIndex={0}>
        <table className="damage-two-table physical-arts-damage-totals-list-table physical-arts-damage-totals-skill-table"
          aria-label={SKILL_SUMMARY_LABEL} style={DAMAGE_SWATCHES}>
          <colgroup><col /><col /><col /></colgroup><colgroup><col /><col /></colgroup><colgroup><col /><col /></colgroup>
          <thead>
            <tr>
              <TableSortHeader {...sortProps} sortKey="name" label={OPERATOR_LABEL} rowSpan={2} />
              <TableSortHeader {...sortProps} sortKey="skillIndex" label={SKILL_INDEX_LABEL} rowSpan={2} />
              <TableSortHeader {...sortProps} sortKey="skillName" label={SKILL_NAME_LABEL} rowSpan={2} />
              <th scope="colgroup" colSpan={2}>合計ダメージ（段階平均）</th>
              <TableSortHeader {...sortProps} sortKey="difference" label={DIFFERENCE_LABEL} rowSpan={2} />
              <TableSortHeader {...sortProps} sortKey="relativeDifference" label={RATE_LABEL} rowSpan={2} />
            </tr>
            <tr>{DAMAGE_COLUMNS.map(column =>
              <TableSortHeader key={column.key} {...sortProps} sortKey={column.key} label={column.label}
                className={`physical-arts-damage-totals-column-${column.series}`} />)}</tr>
          </thead>
          <tbody>
            {browser.rows.map(row => <tr key={row.skill.key}>
              <th scope="row">{row.operator.operatorName}</th>
              <td>S{row.skill.index}</td>
              <td><button type="button" className="text-button dc3-matrix-status-button"
                data-damage-totals-skill={row.skill.key} aria-haspopup="dialog"
                aria-label={`${row.operator.operatorName} S${row.skill.index} ${row.skill.name}の段階別内訳`}
                onClick={() => onSelect(row.skill.key)}>
                {row.skill.name}
              </button></td>
              {damageCells(row).map((value, index) => <td key={index}>{value}</td>)}
            </tr>)}
            {!browser.rows.length && <tr><td colSpan={7} role="status">該当するスキルはありません。</td></tr>}
          </tbody>
        </table>
      </div>
    </>}
  </>
}

export function EnemyDamageTotalsStageTable({ rows, includeOutputKind, onSelect }: {
  rows: readonly OperatorStage[]
  includeOutputKind: boolean
  onSelect: (entryId: string) => void
}) {
  return <div className="damage-two-table-wrap" role="region" aria-label={DETAIL_LABEL} tabIndex={0}>
    <table className="damage-two-table physical-arts-damage-totals-stage-table" aria-label={DETAIL_LABEL}
      data-with-output-kind={includeOutputKind || undefined}>
      <thead><tr>
        <th scope="col">番号</th><th scope="col">スキル名</th><th scope="col">段階</th>
        {includeOutputKind && <th scope="col">{OUTPUT_KIND_LABEL}</th>}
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
        {includeOutputKind && <td>{DAMAGE_THREE_OUTPUT_KIND_LABELS[row.stage.kind]}</td>}
        {damageCells(row).map((value, index) => <td key={index}>{value}</td>)}
      </tr>)}</tbody>
    </table>
  </div>
}
