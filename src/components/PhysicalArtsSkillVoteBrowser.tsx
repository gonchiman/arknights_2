import { useId, useMemo, useState } from 'react'
import type { EnemyOperatorVoteSummary } from '../lib/damageThreeEnemySpawnAdvantage'
import { getVoteListRows, nextVoteSort, VOTE_PAGE_SIZE, voteSortLabel, type VoteColumn, type VoteSort } from '../lib/damageThreeVoteList'
import { VOTE_DISPLAY_UNITS, type VoteDisplayUnit } from './DamageThreeOperatorVoteTables'
import { VoteTable } from './DamageThreeVoteTable'
import { PageViewSwitch } from './PageViewSwitch'
import { PhysicalArtsSingleSkillVoteDetail } from './PhysicalArtsSingleSkillVoteDetail'
import { VoteListPagination } from './PhysicalArtsVoteTables'

const TITLE = 'スキル別の得票'
const SEARCH_LABEL = 'オペレーター名・スキル名・S番号で検索'

export function useSkillVoteBrowser(operators: readonly EnemyOperatorVoteSummary[]) {
  const [query, setQuery] = useState('')
  const [unit, setUnit] = useState<VoteDisplayUnit>('rate')
  const [sort, setSort] = useState<VoteSort>({ key: 'physicalWins', direction: 'desc' })
  const [requestedPage, setRequestedPage] = useState(0)
  const [selectedId, setSelectedId] = useState<string | null>(null)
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
  const imageTable = <VoteTable rows={matches} group="skill" title={TITLE} unit={unit} />
  function imageTableForPage(index: number) {
    return <VoteTable rows={rowsForPage(index)} group="skill" title={TITLE} unit={unit} />
  }
  return { query, changeQuery, unit, changeUnit, sort, onSort, sortLabel: voteSortLabel('skill', unit, sort),
    page, setPage, pageCount, totalMatches: matches.length, visible, selected, toggleDetail, rangeLabel, imageTable, imageTableForPage }
}

export function SkillVoteBrowser({ browser, conditions }: {
  browser: ReturnType<typeof useSkillVoteBrowser>
  conditions: readonly string[]
}) {
  const detailsId = useId()
  const { query, changeQuery, unit, changeUnit, sort, onSort } = browser
  return <div className="dc3-operator-votes dc3-vote-list physical-arts-vote-browser">
    <div className="physical-arts-vote-toolbar">
      <input className="physical-arts-skill-search" type="search" aria-label={SEARCH_LABEL} placeholder={SEARCH_LABEL}
        value={query} onChange={event => changeQuery(event.target.value)} />
      <PageViewSwitch label="表示する値" views={VOTE_DISPLAY_UNITS} selected={unit} onChange={changeUnit} />
    </div>
    <div className="damage-two-table-wrap" role="region" tabIndex={0} aria-label={TITLE}>
      <VoteTable rows={browser.visible} group="skill" title={TITLE} unit={unit} sorting={{ sort, onSort }}
        detail={{ selected: browser.selected?.id ?? null, detailsId, toggle: row => browser.toggleDetail(row.id),
          render: row => <PhysicalArtsSingleSkillVoteDetail row={row} conditions={conditions} /> }}
        emptyMessage="該当するスキルはありません。" />
    </div>
    <VoteListPagination title={TITLE} browser={browser} />
  </div>
}
