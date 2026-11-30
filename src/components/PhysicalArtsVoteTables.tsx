import { useMemo, useRef, useState } from 'react'
import { ADVANTAGE_OUTCOMES, DAMAGE_THREE_STATISTIC_COLORS } from '../lib/damageThreeAdvantageChart'
import type { EnemyOperatorVoteSummary, WeightedVotes } from '../lib/damageThreeEnemySpawnAdvantage'
import { VOTE_PAGE_SIZE } from '../lib/damageThreeVoteList'
import { matchesOperatorName } from '../lib/operatorSearchFilters'
import { OperatorVotesTable, VoteCells, VOTE_DISPLAY_UNITS, VOTE_NUMBER, votePercentage, type VoteDisplayUnit } from './DamageThreeOperatorVoteTables'
import { PageViewSwitch } from './PageViewSwitch'
import './DamageCalculatorTwo.css'
import './DamageThreeSkillAttributeMatrixPage.css'
import './DamageThreeOperatorVotes.css'
import './PhysicalArtsVoteTables.css'

export { VOTE_PAGE_SIZE }
const names = new Intl.Collator('ja', { numeric: true })

export function VoteOutcomeRows({ votes, showSwatches = false }: { votes: WeightedVotes; showSwatches?: boolean }) {
  return <tbody>{ADVANTAGE_OUTCOMES.map(({ key, series, label }) => <tr key={key}>
    <th scope="row">{showSwatches && <span className="physical-arts-vote-swatch" aria-hidden="true"
      style={{ backgroundColor: DAMAGE_THREE_STATISTIC_COLORS[series] }} />}
      {showSwatches || key === 'ties' ? label : label + '優勢'}</th>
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

function OperatorListTable({ rows, unit, onSelect }: {
  rows: readonly EnemyOperatorVoteSummary[]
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
        data-operator-id={operatorId} aria-label={operatorName + 'のスキル別の得票'} onClick={() => onSelect(operatorId)}>
        {operatorName}
      </button> : operatorName}</th>
      <VoteCells votes={votes} unit={unit} />
    </tr>)}
    {!rows.length && <tr><td colSpan={5} className="physical-arts-votes-empty" role="status">該当するオペレーターはいません。</td></tr>}
    </tbody>
  </table>
}

export function useOperatorVoteBrowser(operators: readonly EnemyOperatorVoteSummary[]) {
  const [query, setQuery] = useState('')
  const [requestedPage, setPage] = useState(0)
  const [unit, setUnit] = useState<VoteDisplayUnit>('votes')
  const [selectedId, select] = useState<string | null>(null)
  const matches = useMemo(() => operators.filter(row => matchesOperatorName(row.operatorName, query))
    .sort((a, b) => names.compare(a.operatorName, b.operatorName) || names.compare(a.operatorId, b.operatorId)), [operators, query])
  const selectedOperator = matches.find(row => row.operatorId === selectedId)
  const pageCount = Math.ceil(matches.length / VOTE_PAGE_SIZE)
  const page = Math.min(requestedPage, Math.max(0, pageCount - 1))
  const start = page * VOTE_PAGE_SIZE
  const visible = matches.slice(start, start + VOTE_PAGE_SIZE)
  const rangeLabel = matches.length ? `${start + 1}–${start + visible.length} / ${matches.length}人` : '0人'

  function changeQuery(value: string) {
    setQuery(value)
    setPage(0)
    select(null)
  }
  function imageTableForPage(index: number) {
    const first = index * VOTE_PAGE_SIZE
    return <OperatorListTable rows={matches.slice(first, first + VOTE_PAGE_SIZE)} unit={unit} />
  }
  const imageTable = selectedOperator ? <OperatorVotesTable operator={selectedOperator} unit={unit} />
    : <OperatorListTable rows={matches} unit={unit} />
  return { selectedOperator, query, changeQuery, unit, setUnit, select, page, setPage, pageCount,
    totalMatches: matches.length, visible, visibleCount: visible.length, rangeLabel, imageTable, imageTableForPage }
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

export function OperatorVoteBrowser({ browser }: { browser: ReturnType<typeof useOperatorVoteBrowser> }) {
  const { selectedOperator, unit, setUnit, select, query, changeQuery } = browser
  const root = useRef<HTMLDivElement>(null)
  const backButton = useRef<HTMLButtonElement>(null)
  function openOperator(operatorId: string) {
    select(operatorId)
    requestAnimationFrame(() => backButton.current?.focus())
  }
  function returnToList() {
    const operatorId = selectedOperator?.operatorId
    select(null)
    if (operatorId) requestAnimationFrame(() => {
      root.current?.querySelector<HTMLButtonElement>(`button[data-operator-id="${CSS.escape(operatorId)}"]`)?.focus()
    })
  }
  return <div className="dc3-operator-votes physical-arts-vote-browser" ref={root}>
    <div className="physical-arts-vote-toolbar">
      {selectedOperator ? <div className="dc3-vote-view-heading">
        <button type="button" className="button secondary" ref={backButton} onClick={returnToList}>一覧に戻る</button>
        <h2>{selectedOperator.operatorName} / スキル別の得票</h2>
      </div> : <input type="search" aria-label="オペレーター名で検索" placeholder="オペレーター名で検索"
        value={query} onChange={event => changeQuery(event.target.value)} />}
      <PageViewSwitch label="表示する値" views={VOTE_DISPLAY_UNITS} selected={unit} onChange={setUnit} />
    </div>
    <div className="damage-two-table-wrap" role="region" tabIndex={0} aria-label={selectedOperator ? 'スキル別の得票' : 'オペレーター別の得票'}>
      {selectedOperator ? <OperatorVotesTable operator={selectedOperator} unit={unit} />
        : <OperatorListTable rows={browser.visible} unit={unit} onSelect={openOperator} />}
    </div>
    {!selectedOperator && <VoteListPagination title="オペレーター別の得票" browser={browser} />}
  </div>
}
