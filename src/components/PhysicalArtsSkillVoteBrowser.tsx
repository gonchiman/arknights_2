import { useMemo, useState, type Ref } from 'react'
import type { EnemyOperatorVoteSummary } from '../lib/damageThreeEnemySpawnAdvantage'
import type { SkillVoteTableRow, VoteReturnView } from '../lib/graphExportDraft'
import { getVoteListRows, nextVoteSort, VOTE_PAGE_SIZE, voteSortLabel, type VoteColumn, type VoteSort } from '../lib/damageThreeVoteList'
import { getRecentOperatorRows, type FilterState } from '../lib/operatorSearchFilters'
import type { SkillRecord } from '../types/skill'
import { VOTE_DISPLAY_UNITS, type VoteDisplayUnit } from './DamageThreeOperatorVoteTables'
import { VoteTable } from './DamageThreeVoteTable'
import { PageViewSwitch } from './PageViewSwitch'
import { useVoteListFilters, VoteListFilters, VoteListPagination } from './PhysicalArtsVoteTables'
import { useRecentOperators } from './useRecentOperators'

export function useSkillVoteBrowser(operators: readonly EnemyOperatorVoteSummary[], skills: readonly SkillRecord[],
  initial?: Extract<VoteReturnView, { tab: 'skills' }>) {
  const { filters, setFilters, filteredOperators } = useVoteListFilters(operators, skills, initial)
  const [operatorId, setOperatorId] = useState(initial?.operatorId)
  const [unit, setUnit] = useState<VoteDisplayUnit>(initial?.unit ?? 'rate')
  const [sort, setSort] = useState<VoteSort>(initial?.sort ?? { key: 'physicalWins', direction: 'desc' })
  const [requestedPage, setRequestedPage] = useState(initial?.page ?? 0)
  const [selectedId, select] = useState<string | null>(initial?.selectedId ?? null)
  const matches = useMemo(() => getVoteListRows(filteredOperators, 'skill', unit, sort, filters.query, operatorId),
    [filteredOperators, unit, sort, filters.query, operatorId])
  const pageCount = Math.ceil(matches.length / VOTE_PAGE_SIZE)
  const page = Math.max(0, Math.min(requestedPage, pageCount - 1))

  function rowsForPage(index: number) {
    const start = index * VOTE_PAGE_SIZE
    return matches.slice(start, start + VOTE_PAGE_SIZE)
  }
  const visible = rowsForPage(page)
  const selected = visible.find(row => row.id === selectedId)
  const start = page * VOTE_PAGE_SIZE
  const rangeLabel = matches.length ? `${start + 1}–${start + visible.length} / ${matches.length}件` : '0件'

  function setPage(value: number) {
    setRequestedPage(value)
    select(null)
  }
  function changeFilters(value: FilterState, nextOperatorId = value.query === filters.query ? operatorId : undefined) {
    setOperatorId(nextOperatorId)
    setFilters(value)
    setPage(0)
  }
  function changeUnit(value: VoteDisplayUnit) {
    setUnit(value)
    setPage(0)
  }
  function onSort(key: VoteColumn) {
    setSort(current => nextVoteSort(current, key))
    setPage(0)
  }
  function getExportRows(): SkillVoteTableRow[] {
    return matches.flatMap(({ id, operator, skill, votes }) => skill ? [{
      id, operator: { operatorName: operator.operatorName }, skill: { skillIndex: skill.skillIndex, skillName: skill.skillName }, votes,
    }] : [])
  }
  return { filters, changeFilters, filteredOperators, operatorId, unit, changeUnit, sort, onSort, sortLabel: voteSortLabel('skill', unit, sort),
    page, setPage, pageCount, totalMatches: matches.length, visible, selected, select, rangeLabel, getExportRows }
}

export function SkillVoteBrowser({ browser, tabLabel, tableRef }: {
  browser: ReturnType<typeof useSkillVoteBrowser>
  tabLabel: string
  tableRef?: Ref<HTMLDivElement>
}) {
  const { filters, changeFilters, filteredOperators, unit, changeUnit, sort, onSort } = browser
  const { recentOperatorIds, rememberOperator } = useRecentOperators()
  const recent = useMemo(() => getRecentOperatorRows(filteredOperators, recentOperatorIds), [filteredOperators, recentOperatorIds])
  return <div className="dc3-operator-votes dc3-vote-list physical-arts-vote-browser">
    <VoteListFilters tabLabel={tabLabel} filters={filters} changeFilters={changeFilters}
      searchLabel="スキル検索" searchPlaceholder="オペレーター名・スキル名・S番号で検索"
      beforeFilters={recent.length > 0 && <div className="initial-filter" role="group" aria-label="最近選んだオペレーター">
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
    <div className="physical-arts-vote-toolbar">
      <PageViewSwitch label="表示する値" views={VOTE_DISPLAY_UNITS} selected={unit} onChange={changeUnit} />
      <VoteListPagination title={tabLabel} browser={browser} />
    </div>
    <div ref={tableRef} className="damage-two-table-wrap" role="region" tabIndex={0} aria-label={tabLabel}>
      <VoteTable rows={browser.visible} group="skill" title={tabLabel} unit={unit} sorting={{ sort, onSort }}
        onOpenSkillDetail={row => {
          rememberOperator(row.operator.operatorId)
          browser.select(row.id)
        }}
        emptyMessage="該当するスキルはありません。" />
    </div>
  </div>
}
