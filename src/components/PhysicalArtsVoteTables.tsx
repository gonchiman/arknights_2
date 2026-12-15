import { useMemo, useState, type ReactNode, type Ref } from 'react'
import { ADVANTAGE_OUTCOMES, DAMAGE_THREE_STATISTIC_COLORS } from '../lib/damageThreeAdvantageChart'
import type { EnemyOperatorVoteSummary, WeightedVotes } from '../lib/damageThreeEnemySpawnAdvantage'
import { VOTE_PAGE_SIZE } from '../lib/damageThreeVoteList'
import type { OperatorVoteTableRow, VoteReturnView } from '../lib/graphExportDraft'
import { getProfessionLabel, PROFESSION_ORDER } from '../lib/operatorFilters'
import { createOperatorNameMatcher, EMPTY_OPERATOR_FILTERS, getRecentOperatorRows, matchesOperatorAttributes, type FilterState } from '../lib/operatorSearchFilters'
import type { SkillRecord } from '../types/skill'
import { VoteCells, VOTE_DISPLAY_UNITS, VOTE_NUMBER, votePercentage, type VoteDisplayUnit } from './DamageThreeOperatorVoteTables'
import { FilterResetButton, Filters } from './Filters'
import { PageOutputHeader } from './PageLayout'
import { PageViewSwitch } from './PageViewSwitch'
import { useRecentOperators } from './useRecentOperators'
import './DamageCalculatorTwo.css'
import './DamageThreeSkillAttributeMatrixPage.css'
import './DamageThreeOperatorVotes.css'
import './PhysicalArtsVoteTables.css'

export { VOTE_PAGE_SIZE }
const names = new Intl.Collator('ja', { numeric: true })
const professionOptions = PROFESSION_ORDER.map(value => ({ value, label: getProfessionLabel(value) }))
const FILTER_TITLE = '絞り込み'

export function VoteOutcomeRows({ votes, showSwatches = false, shortLabels = showSwatches }: {
  votes: WeightedVotes
  showSwatches?: boolean
  shortLabels?: boolean
}) {
  return <tbody>{ADVANTAGE_OUTCOMES.map(({ key, series, label }) => <tr key={key}>
    <th scope="row">{showSwatches && <span className="physical-arts-vote-swatch" aria-hidden="true"
      style={{ backgroundColor: DAMAGE_THREE_STATISTIC_COLORS[series] }} />}
      {shortLabels || key === 'ties' ? label : label + '優勢'}</th>
    <td data-table-image-number>{VOTE_NUMBER.format(votes[key])}</td>
    <td data-table-image-number>{votePercentage(votes[key], votes.count)}</td>
  </tr>)}</tbody>
}

export function OverallVoteTable({ votes }: { votes: WeightedVotes }) {
  return <table className="damage-two-table physical-arts-overall-table" aria-label="全体の優勢率">
    <colgroup><col /><col /><col /></colgroup>
    <thead><tr><th scope="col">判定</th><th scope="col">票数</th><th scope="col">割合</th></tr></thead>
    <VoteOutcomeRows votes={votes} />
    <tfoot><tr><th scope="row">有効票</th><td data-table-image-number>{VOTE_NUMBER.format(votes.count)}</td>
      <td data-table-image-number>{votes.count > 0 ? '100%' : '—'}</td></tr></tfoot>
  </table>
}

export function OperatorListTable({ rows, unit, onSelect }: {
  rows: readonly OperatorVoteTableRow[]
  unit: VoteDisplayUnit
  onSelect?: (operatorId: string) => void
}) {
  return <table className="damage-two-table dc3-statistics-table physical-arts-operator-list" aria-label="オペレーター別の得票">
    <colgroup><col /><col /><col /><col /><col /></colgroup>
    <thead><tr>
      <th scope="col">オペレーター</th>
      {ADVANTAGE_OUTCOMES.map(({ key, label }) => <th key={key} scope="col">{unit === 'votes' ? label + '（票）' : label}</th>)}
      <th scope="col">合計（票）</th>
    </tr></thead>
    <tbody>{rows.map(({ operatorId, operatorName, votes }) => <tr key={operatorId}>
      <th scope="row">{onSelect ? <button type="button" className="text-button dc3-matrix-status-button"
        data-operator-id={operatorId} aria-haspopup="dialog" aria-label={operatorName + 'のスキル別の得票'}
        onClick={() => onSelect(operatorId)}>
        {operatorName}
      </button> : operatorName}</th>
      <VoteCells votes={votes} unit={unit} />
    </tr>)}
    {!rows.length && <tr><td colSpan={5} className="physical-arts-votes-empty" role="status">該当するオペレーターはいません。</td></tr>}
    </tbody>
  </table>
}

export function useVoteListFilters(operators: readonly EnemyOperatorVoteSummary[], skills: readonly SkillRecord[],
  initial?: Extract<VoteReturnView, { tab: 'operators' | 'skills' }>) {
  const [filters, setFilters] = useState<FilterState>(() => ({
    ...EMPTY_OPERATOR_FILTERS,
    query: initial?.query ?? '',
    profession: initial?.profession ?? 'ALL',
    rarity: initial?.rarity ?? 'ALL',
  }))
  const { profession, rarity } = filters
  const [operatorId, setOperatorId] = useState(initial?.operatorId)
  const [requestedPage, setRequestedPage] = useState(initial?.page ?? 0)
  const [selectedId, select] = useState<string | null>(initial?.selectedId ?? null)
  const { recentOperatorIds, rememberOperator } = useRecentOperators()
  const filteredOperators = useMemo(() => {
    if (profession === 'ALL' && rarity === 'ALL') return operators
    const attributes = { ...EMPTY_OPERATOR_FILTERS, profession, rarity }
    const ids = new Set(skills.filter(skill => matchesOperatorAttributes(skill, attributes)).map(skill => skill.operatorId))
    return operators.filter(operator => ids.has(operator.operatorId))
  }, [operators, skills, profession, rarity])
  const recent = useMemo(() => getRecentOperatorRows(filteredOperators, recentOperatorIds), [filteredOperators, recentOperatorIds])

  function setPage(value: number) {
    setRequestedPage(value)
    select(null)
  }

  function changeFilters(value: FilterState, nextOperatorId = value.query === filters.query ? operatorId : undefined) {
    setOperatorId(nextOperatorId)
    setFilters(value)
    setPage(0)
  }

  return { filters, changeFilters, filteredOperators, operatorId, recent, rememberOperator,
    requestedPage, setPage, selectedId, select }
}

export function useOperatorVoteBrowser(operators: readonly EnemyOperatorVoteSummary[], skills: readonly SkillRecord[],
  operatorAppellations: ReadonlyMap<string, string>,
  initial?: Extract<VoteReturnView, { tab: 'operators' }>) {
  const list = useVoteListFilters(operators, skills, initial)
  const { filters, filteredOperators, operatorId, requestedPage, selectedId } = list
  const [unit, setUnit] = useState<VoteDisplayUnit>(initial?.unit ?? 'votes')
  const matches = useMemo(() => {
    if (operatorId !== undefined) return filteredOperators.filter(row => row.operatorId === operatorId)
    const matchesName = createOperatorNameMatcher(filters.query)
    return filteredOperators.filter(row => matchesName(row.operatorName, operatorAppellations.get(row.operatorId)))
      .sort((a, b) => names.compare(a.operatorName, b.operatorName) || names.compare(a.operatorId, b.operatorId))
  }, [filteredOperators, operatorAppellations, filters.query, operatorId])
  const pageCount = Math.ceil(matches.length / VOTE_PAGE_SIZE)
  const page = Math.min(requestedPage, Math.max(0, pageCount - 1))
  const start = page * VOTE_PAGE_SIZE
  const visible = matches.slice(start, start + VOTE_PAGE_SIZE)
  const selectedOperator = visible.find(row => row.operatorId === selectedId)
  const rangeLabel = matches.length ? `${start + 1}–${start + visible.length} / ${matches.length}人` : '0人'

  return { ...list, selectedOperator, unit, setUnit, page, pageCount,
    totalMatches: matches.length, visible, visibleCount: visible.length, rangeLabel, matches }
}

export function VoteListPagination({ title, browser }: {
  title: string
  browser: Pick<ReturnType<typeof useOperatorVoteBrowser>, 'page' | 'pageCount' | 'rangeLabel'> & { setPage: (page: number) => void }
}) {
  const { page, setPage, pageCount, rangeLabel } = browser
  return <div className="dc3-matrix-table-heading physical-arts-vote-pages">
    <nav aria-label={title + 'のページ切り替え'}>
      <span aria-live="polite">{rangeLabel}</span>
      {pageCount > 1 && <>
        <button type="button" className="button secondary" disabled={page === 0} onClick={() => setPage(page - 1)}>前へ</button>
        <button type="button" className="button secondary" disabled={page + 1 >= pageCount} onClick={() => setPage(page + 1)}>次へ</button>
      </>}
    </nav>
  </div>
}

export function VoteListFilters({ tabLabel, filters, changeFilters, searchLabel, searchPlaceholder, beforeFilters, afterSearch, rarityFirst }: {
  tabLabel: string
  filters: FilterState
  changeFilters: (value: FilterState) => void
  searchLabel: string
  searchPlaceholder: string
  beforeFilters?: ReactNode
  afterSearch?: ReactNode
  rarityFirst?: boolean
}) {
  return <section className="physical-arts-vote-filters" aria-label={FILTER_TITLE}>
    <PageOutputHeader band="section" segments={[tabLabel, FILTER_TITLE]}
      actions={<FilterResetButton value={filters} onReset={() => changeFilters(EMPTY_OPERATOR_FILTERS)} />}>
      <h2>{FILTER_TITLE}</h2>
    </PageOutputHeader>
    {beforeFilters}
    <Filters value={filters} professionOptions={professionOptions} onChange={changeFilters}
      afterSearch={afterSearch} rarityFirst={rarityFirst}
      showNameInitial={false} searchFirst searchType="search" searchLabel={searchLabel} searchPlaceholder={searchPlaceholder} />
  </section>
}

export function VoteBrowserFilters({ browser, tabLabel, searchLabel, searchPlaceholder }: {
  browser: ReturnType<typeof useVoteListFilters>
  tabLabel: string
  searchLabel: string
  searchPlaceholder: string
}) {
  const { filters, changeFilters, recent, rememberOperator } = browser
  return <VoteListFilters tabLabel={tabLabel} filters={filters} changeFilters={changeFilters}
    searchLabel={searchLabel} searchPlaceholder={searchPlaceholder} rarityFirst
    afterSearch={recent.length > 0 && <div className="initial-filter" role="group" aria-label="最近選んだオペレーター">
      <span className="initial-filter-label">最近の選択</span>
      {recent.map(({ operatorId, operatorName }) => {
        const active = browser.operatorId === operatorId
        return <button key={operatorId} type="button" className={active ? 'initial-button active' : 'initial-button'}
          aria-pressed={active} onClick={() => {
            if (active) {
              changeFilters({ ...filters, query: '' })
            } else {
              rememberOperator(operatorId)
              changeFilters({ ...filters, query: operatorName }, operatorId)
            }
          }}>{operatorName}</button>
      })}
    </div>} />
}

export function OperatorVoteBrowser({ browser, tabLabel, tableRef }: {
  browser: ReturnType<typeof useOperatorVoteBrowser>
  tabLabel: string
  tableRef?: Ref<HTMLDivElement>
}) {
  const { unit, setUnit, select, rememberOperator } = browser
  return <div className="dc3-operator-votes physical-arts-vote-browser">
    <VoteBrowserFilters tabLabel={tabLabel} browser={browser}
      searchLabel="名前検索" searchPlaceholder="オペレーター名で検索" />
    <div className="physical-arts-vote-toolbar">
      <PageViewSwitch label="表示する値" views={VOTE_DISPLAY_UNITS} selected={unit} onChange={setUnit} />
      <VoteListPagination title={tabLabel} browser={browser} />
    </div>
    <div className="damage-two-table-wrap" ref={tableRef} role="region" tabIndex={0} aria-label="オペレーター別の得票">
      <OperatorListTable rows={browser.visible} unit={unit} onSelect={id => {
        rememberOperator(id)
        select(id)
      }} />
    </div>
  </div>
}
