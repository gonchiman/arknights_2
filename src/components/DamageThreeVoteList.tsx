import { useId, useMemo, useRef, useState, type ReactNode } from 'react'
import type { EnemyOperatorVoteSummary, EnemySkillVoteSummary } from '../lib/damageThreeEnemySpawnAdvantage'
import { getVoteListRows, nextVoteSort, VOTE_LIST_GROUPS as GROUPS, VOTE_PAGE_SIZE, voteSortLabel,
  type VoteColumn, type VoteListGroup, type VoteSort } from '../lib/damageThreeVoteList'
import { STANDARD_PAGE_TITLES } from '../lib/navigation'
import { ComparisonTableImageDialog, type ComparisonTableImageSnapshot } from './ComparisonTableImageDialog'
import { getDamageThreeStatisticsImageConditions, type StatisticsImageConditions } from './createDamageThreeStatisticsChartImage'
import { VOTE_DISPLAY_UNITS, VOTE_NUMBER, type VoteDisplayUnit } from './DamageThreeOperatorVoteTables'
import { VoteTable } from './DamageThreeVoteTable'
import { ENEMY_ANALYSES, ENEMY_COMPARISON_TITLE } from './enemyComparisonViews'
import { OutputImageSaveButton } from './OutputImageSaveButton'
import { PageOutputHeader } from './PageLayout'
import { PageViewSwitch, viewLabel } from './PageViewSwitch'

export type { VoteListGroup } from '../lib/damageThreeVoteList'

export function getVoteListSegments(group: VoteListGroup) {
  return [ENEMY_COMPARISON_TITLE, viewLabel(ENEMY_ANALYSES, 'operatorVotes'), viewLabel(GROUPS, group) + 'の得票一覧']
}

interface Props {
  operators: readonly EnemyOperatorVoteSummary[] | null
  imageConditions: StatisticsImageConditions
  spawnCount: number
  group: VoteListGroup
  onGroupChange: (group: VoteListGroup) => void
  renderDetail: (operator: EnemyOperatorVoteSummary, skill: EnemySkillVoteSummary | undefined, close: () => void) => ReactNode
}

export function DamageThreeVoteList(props: Props) {
  const [unit, setUnit] = useState<VoteDisplayUnit>('votes')
  const { group, onGroupChange, imageConditions } = props
  const context = [group, imageConditions.aggregationVersion, imageConditions.scope, imageConditions.comparisonPolicy, imageConditions.filters]
  return <div className="dc3-operator-votes dc3-vote-list">
    <div className="dc3-matrix-display-options">
      <div className="dc3-matrix-option-group"><span className="dc3-matrix-option-label">一覧の単位</span>
        <PageViewSwitch views={GROUPS} selected={group} label="一覧の単位" onChange={onGroupChange} /></div>
      <div className="dc3-matrix-option-group"><span className="dc3-matrix-option-label">表示する値</span>
        <PageViewSwitch views={VOTE_DISPLAY_UNITS} selected={unit} label="表示する値" onChange={setUnit} /></div>
    </div>
    <VoteListResults key={JSON.stringify(context)} {...props} unit={unit} />
  </div>
}

function VoteListResults({ group, unit, operators, spawnCount, imageConditions, renderDetail }: Props & { unit: VoteDisplayUnit }) {
  const [page, setPage] = useState(0)
  const [sort, setSort] = useState<VoteSort>({ key: 'operator', direction: 'asc' })
  const [selected, setSelected] = useState<string | null>(null)
  const trigger = useRef<HTMLButtonElement | null>(null)
  const detailsId = useId()
  const [snapshot, setSnapshot] = useState<ComparisonTableImageSnapshot | null>(null)
  const segments = getVoteListSegments(group)
  const title = segments[2]
  const rows = useMemo(() => getVoteListRows(operators ?? [], group, unit, sort), [operators, group, sort, unit])
  const activePage = Math.min(page, Math.max(0, Math.ceil(rows.length / VOTE_PAGE_SIZE) - 1))
  const start = activePage * VOTE_PAGE_SIZE
  const pageRows = rows.slice(start, start + VOTE_PAGE_SIZE)
  const range = (start + 1) + '–' + (start + pageRows.length) + ' / ' + rows.length + '件'

  function changePage(next: number) {
    setPage(next)
    setSelected(null)
  }
  function onSort(key: VoteColumn) {
    setSort(nextVoteSort(sort, key))
    changePage(0)
  }
  function openImage() {
    const { source, settings } = getDamageThreeStatisticsImageConditions(imageConditions)
    const sortLabel = voteSortLabel(group, unit, sort)
    const conditions = [viewLabel(VOTE_DISPLAY_UNITS, unit), ...source, 'スキル単位', ...settings, sortLabel]
    setSnapshot({ title, filenameConditions: [...conditions, `${start + 1}–${start + pageRows.length}件目`],
      conditions: [...conditions, `出現回数 ${VOTE_NUMBER.format(spawnCount)}`, range],
      defaultOutput: { width: 1920, aspect: { preset: '16:9', width: '16', height: '9' } },
      table: <VoteTable rows={pageRows} group={group} title={title} unit={unit} /> })
  }
  return <>
    <PageOutputHeader segments={segments} actions={pageRows.length > 0 && <OutputImageSaveButton onClick={openImage} />}>
      <div className="dc3-matrix-table-heading">
        <h2>{title}</h2>
        {pageRows.length > 0 && <nav aria-label={title + 'のページ切り替え'}>
          <span aria-live="polite">{range}</span>
          {rows.length > VOTE_PAGE_SIZE && <>
            <button type="button" className="button secondary" disabled={activePage === 0} onClick={() => changePage(activePage - 1)}>前へ</button>
            <button type="button" className="button secondary" disabled={start + VOTE_PAGE_SIZE >= rows.length} onClick={() => changePage(activePage + 1)}>次へ</button>
          </>}
        </nav>}
      </div>
    </PageOutputHeader>
    {pageRows.length ? <div className="damage-two-table-wrap" role="region" tabIndex={0} aria-label={title}>
      <VoteTable rows={pageRows} group={group} title={title} unit={unit} sorting={{ sort, onSort }} detail={{ selected, detailsId,
        toggle: (row, button) => {
          trigger.current = button
          setSelected(selected === row.id ? null : row.id)
        },
        render: row => renderDetail(row.operator, row.skill, () => {
          setSelected(null)
          trigger.current?.focus()
        }),
      }} />
    </div> : <p role="status">{operators === null ? '得票を集計中…' : '物理・術の両方を比較できるスキルはありません。'}</p>}
    {snapshot && <ComparisonTableImageDialog snapshot={snapshot} onClose={() => setSnapshot(null)}
      parentLocation={[STANDARD_PAGE_TITLES['damage-three-skill-attribute-matrix'], ...segments]} />}
  </>
}
