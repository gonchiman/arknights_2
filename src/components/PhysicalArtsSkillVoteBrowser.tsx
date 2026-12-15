import { useMemo, useState, type Ref } from 'react'
import type { EnemyOperatorVoteSummary } from '../lib/damageThreeEnemySpawnAdvantage'
import type { SkillVoteTableRow, VoteReturnView } from '../lib/graphExportDraft'
import { getVoteListRows, nextVoteSort, VOTE_PAGE_SIZE, voteSortLabel, type VoteColumn, type VoteSort } from '../lib/damageThreeVoteList'
import type { SkillRecord } from '../types/skill'
import { VOTE_DISPLAY_UNITS, type VoteDisplayUnit } from './DamageThreeOperatorVoteTables'
import { VoteTable } from './DamageThreeVoteTable'
import { PageViewSwitch } from './PageViewSwitch'
import { useVoteListFilters, VoteBrowserFilters, VoteListPagination } from './PhysicalArtsVoteTables'

export function useSkillVoteBrowser(operators: readonly EnemyOperatorVoteSummary[], skills: readonly SkillRecord[],
  initial?: Extract<VoteReturnView, { tab: 'skills' }>) {
  const list = useVoteListFilters(operators, skills, initial)
  const { filters, filteredOperators, operatorId, requestedPage, setPage, selectedId } = list
  const [unit, setUnit] = useState<VoteDisplayUnit>(initial?.unit ?? 'rate')
  const [sort, setSort] = useState<VoteSort>(initial?.sort ?? { key: 'physicalWins', direction: 'desc' })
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
  return { ...list, unit, changeUnit, sort, onSort, sortLabel: voteSortLabel('skill', unit, sort),
    page, pageCount, totalMatches: matches.length, visible, selected, rangeLabel, getExportRows }
}

export function SkillVoteBrowser({ browser, tabLabel, tableRef }: {
  browser: ReturnType<typeof useSkillVoteBrowser>
  tabLabel: string
  tableRef?: Ref<HTMLDivElement>
}) {
  const { unit, changeUnit, sort, onSort, rememberOperator } = browser
  return <div className="dc3-operator-votes dc3-vote-list physical-arts-vote-browser">
    <VoteBrowserFilters tabLabel={tabLabel} browser={browser}
      searchLabel="スキル検索" searchPlaceholder="オペレーター名・スキル名・S番号" />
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
