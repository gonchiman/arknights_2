import { useId, useMemo, useState, type Ref } from 'react'
import type { EnemyOperatorVoteSummary } from '../lib/damageThreeEnemySpawnAdvantage'
import type { GraphExportDocument, SkillVoteTableRow, VoteReturnView } from '../lib/graphExportDraft'
import { getVoteListRows, nextVoteSort, VOTE_PAGE_SIZE, voteSortLabel, type VoteColumn, type VoteSort } from '../lib/damageThreeVoteList'
import { VOTE_DISPLAY_UNITS, type VoteDisplayUnit } from './DamageThreeOperatorVoteTables'
import { VoteTable } from './DamageThreeVoteTable'
import { PageViewSwitch } from './PageViewSwitch'
import { PhysicalArtsSingleSkillVoteDetail } from './PhysicalArtsSingleSkillVoteDetail'
import { VoteListPagination } from './PhysicalArtsVoteTables'

const TITLE = 'スキル別の得票'
const SEARCH_LABEL = 'オペレーター名・スキル名・S番号で検索'

export function useSkillVoteBrowser(operators: readonly EnemyOperatorVoteSummary[], initial?: Extract<VoteReturnView, { tab: 'skills' }>) {
  const [query, setQuery] = useState(initial?.query ?? '')
  const [unit, setUnit] = useState<VoteDisplayUnit>(initial?.unit ?? 'rate')
  const [sort, setSort] = useState<VoteSort>(initial?.sort ?? { key: 'physicalWins', direction: 'desc' })
  const [requestedPage, setRequestedPage] = useState(initial?.page ?? 0)
  const [selectedId, setSelectedId] = useState<string | null>(initial?.selectedId ?? null)
  const matches = useMemo(() => getVoteListRows(operators, 'skill', unit, sort, query), [operators, unit, sort, query])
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
    setSelectedId(null)
  }
  function toggleDetail(id: string) {
    setSelectedId(current => current === id ? null : id)
  }
  function changeQuery(value: string) {
    setQuery(value)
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
  return { query, changeQuery, unit, changeUnit, sort, onSort, sortLabel: voteSortLabel('skill', unit, sort),
    page, setPage, pageCount, totalMatches: matches.length, visible, selected, toggleDetail, rangeLabel, getExportRows }
}

export function SkillVoteBrowser({ browser, conditions, tableRef, onExport }: {
  browser: ReturnType<typeof useSkillVoteBrowser>
  conditions: readonly string[]
  tableRef?: Ref<HTMLDivElement>
  onExport: (document: GraphExportDocument) => void
}) {
  const detailsId = useId()
  const { query, changeQuery, unit, changeUnit, sort, onSort } = browser
  return <div className="dc3-operator-votes dc3-vote-list physical-arts-vote-browser">
    <div className="physical-arts-vote-toolbar">
      <input className="physical-arts-skill-search" type="search" aria-label={SEARCH_LABEL} placeholder={SEARCH_LABEL}
        value={query} onChange={event => changeQuery(event.target.value)} />
      <PageViewSwitch label="表示する値" views={VOTE_DISPLAY_UNITS} selected={unit} onChange={changeUnit} />
    </div>
    <div ref={tableRef} className="damage-two-table-wrap" role="region" tabIndex={0} aria-label={TITLE}>
      <VoteTable rows={browser.visible} group="skill" title={TITLE} unit={unit} sorting={{ sort, onSort }}
        detail={{ selected: browser.selected?.id ?? null, detailsId, toggle: row => browser.toggleDetail(row.id),
          render: row => <PhysicalArtsSingleSkillVoteDetail row={row} conditions={conditions} onExport={onExport} /> }}
        emptyMessage="該当するスキルはありません。" />
    </div>
    <VoteListPagination title={TITLE} browser={browser} />
  </div>
}
