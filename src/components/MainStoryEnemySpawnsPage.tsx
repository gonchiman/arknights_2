import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react'
import {
  findMainStorySpawnJump, getMainStorySpawnChapterRows, getMainStorySpawnRankMetric, getMainStorySpawnRows,
  getMainStorySpawnStatuses, getMainStorySpawnStatusRowsInRange, loadMainStorySpawnLists, loadMainStorySpawnStages,
  MAIN_STORY_SPAWN_AGGREGATION_VERSION,
  type MainStorySpawnChapterSort, type MainStorySpawnList, type MainStorySpawnSort,
  type MainStorySpawnSortKey, type MainStorySpawnStage,
} from '../lib/mainStoryEnemySpawns'
import { openGraphExport, readGraphExportDraft, type GraphExportMainStoryChapterDocument, type GraphExportMainStorySpawnListDocument,
  type MainStorySpawnReturnView } from '../lib/graphExportDraft'
import { EnemyDataContent } from './EnemyPageShared'
import { PageBreadcrumbs } from './PageBreadcrumbs'
import { HOME_LINK, STANDARD_PAGE_TITLES } from '../lib/navigation'
import { AnalysisTabPanel } from './AnalysisTabs'
import { PageLayout, PageOutputHeader, PageOutputTabs } from './PageLayout'
import { PageViewSwitch, TABLE_CHART_VIEWS, viewLabel, type TableChartView } from './PageViewSwitch'
import { CategoryGroupedBarChart } from './CategoryGroupedBarChart'
import { OpenImageOutputButton } from './OutputImageSaveButton'
import { getMainStoryChapterSpawnImageMetadata } from './mainStoryChapterSpawnImage'
import { MainStoryChapterSpawnTable, chapterSortLabels } from './MainStoryChapterSpawnTable'
import { createMainStoryChapterSpawnChart } from './MainStoryChapterSpawnChart'
import { COUNT_COLUMNS, DEFAULT_SORT, formatNumber, MainStorySpawnTable, nextSortDirection, STAGE_STATUS, STATS,
  UNIT_COLUMNS, VIEWS, type View } from './MainStorySpawnTable'
import './DamageCalculator.css'
import './EnemyAnalysis.css'
import './MainStoryEnemySpawnsPage.css'

const TITLE = STANDARD_PAGE_TITLES['main-enemy-spawns']
const PARENTS = [HOME_LINK]
const ADDRESS_PARENTS = PARENTS.map(parent => parent.label)
const TABS = [['list', '出現一覧'], ['chapters', '章別の出現回数']] as const
const CHAPTER_SORT_OPTIONS = [
  { key: 'chapter', direction: 'asc', label: '章の昇順' },
  { key: 'chapter', direction: 'desc', label: '章の降順' },
  { key: 'count', direction: 'desc', label: '回数が多い順' },
  { key: 'count', direction: 'asc', label: '回数が少ない順' },
] as const
const DATA_CONDITIONS = [`集計版 ${MAIN_STORY_SPAWN_AGGREGATION_VERSION}`, '通常環境', '基礎ステータス']
const PAGE_SIZE = 25
const NO_STAGES: MainStorySpawnStage[] = []
const NO_LISTS: MainStorySpawnList[] = []

type JumpKind = 'row' | 'rank' | 'stat'
type LoadResult<T> = { attempt: number } & ({ data: T; error?: never } | { data?: never; error: string })

function errorMessage(cause: unknown) {
  return cause instanceof Error ? cause.message : '出現データを読み込めませんでした。'
}

export function MainStoryEnemySpawnsPage({ exportReturn }: { exportReturn?: string }) {
  const [initial] = useState(() => {
    const draft = exportReturn ? readGraphExportDraft(exportReturn) : null
    return draft?.returnView.tab === 'main-story-spawns' ? draft.returnView : null
  })
  const [tab, setTab] = useState<typeof TABS[number][0]>(initial?.section ?? 'list')
  const [chapterView, setChapterView] = useState<TableChartView>(initial?.chapterView ?? 'table')
  const [chapterSort, setChapterSort] = useState<MainStorySpawnChapterSort>(initial?.chapterSort ?? { key: 'chapter', direction: 'asc' })
  const tabProps = { idPrefix: 'main-story-spawns', activeTab: tab }
  const [stageAttempt, setStageAttempt] = useState(0)
  const [stageLoad, setStageLoad] = useState<LoadResult<MainStorySpawnStage[]> | null>(null)
  const [listAttempt, setListAttempt] = useState(0)
  const [listLoad, setListLoad] = useState<(LoadResult<MainStorySpawnList[]> & {
    stages: readonly MainStorySpawnStage[]
  }) | null>(null)
  const [chapter, setChapter] = useState(initial?.chapter ?? '')
  const [stageId, setStageId] = useState(initial?.stageId ?? '')
  const [query, setQuery] = useState(initial?.query ?? '')
  const [view, setView] = useState<View>(initial?.view ?? 'units')
  const [sort, setSort] = useState<MainStorySpawnSort>(initial?.sort ?? DEFAULT_SORT)
  const [page, setPage] = useState(initial?.page ?? 0)
  const [exportFailed, setExportFailed] = useState(false)
  const outputButton = useRef<HTMLButtonElement>(null)
  const restoreFocus = useRef(Boolean(initial))
  const [jumpKind, setJumpKind] = useState<JumpKind>('row')
  const [jumpValue, setJumpValue] = useState('')
  const [jumpTarget, setJumpTarget] = useState<{ rowNumber: number } | null>(null)
  const [jumpFeedback, setJumpFeedback] = useState<{ message: string; invalid?: boolean } | null>(null)
  const jumpInput = useRef<HTMLInputElement>(null)
  const jumpRow = useRef<HTMLTableRowElement>(null)
  const jumpInputId = useId()
  const jumpFeedbackId = useId()

  useEffect(() => {
    const row = jumpRow.current
    if (!jumpTarget || !row) return
    row.focus({ preventScroll: true })
    row.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [jumpTarget])

  useEffect(() => {
    let active = true
    void loadMainStorySpawnStages().then(data => {
      if (active) setStageLoad({ attempt: stageAttempt, data })
    }).catch(cause => {
      if (active) setStageLoad({ attempt: stageAttempt, error: errorMessage(cause) })
    })
    return () => { active = false }
  }, [stageAttempt])

  const currentStageLoad = stageLoad?.attempt === stageAttempt ? stageLoad : null
  const stages = currentStageLoad?.data ?? NO_STAGES
  const chapters = useMemo(() => [...new Set(stages.map(item => item.chapter))], [stages])
  const chapterStages = useMemo(() => chapter === '' ? stages : stages.filter(item => item.chapter === Number(chapter)),
    [chapter, stages])
  const detailScope = useMemo(() => stageId === '' ? chapterStages : chapterStages.filter(item => item.id === stageId),
    [chapterStages, stageId])
  const scope = tab === 'chapters' ? stages : detailScope

  useEffect(() => {
    if (scope.length === 0) return
    let active = true
    void loadMainStorySpawnLists(scope).then(data => {
      if (active) setListLoad({ attempt: listAttempt, stages: scope, data })
    }).catch(cause => {
      if (active) setListLoad({ attempt: listAttempt, stages: scope, error: errorMessage(cause) })
    })
    return () => { active = false }
  }, [scope, listAttempt])

  const currentListLoad = listLoad?.stages === scope && listLoad.attempt === listAttempt ? listLoad : null
  const loadedLists = currentListLoad?.data ?? NO_LISTS
  const lists = tab === 'list' ? loadedLists : NO_LISTS
  const chapterRows = useMemo(() => tab === 'chapters' ? getMainStorySpawnChapterRows(loadedLists, query, chapterSort) : [],
    [tab, loadedLists, query, chapterSort])
  const chapterCount = chapterRows.reduce((sum, row) => sum + row.count, 0)
  const chapterConditions = {
    query, scopeLabel: '全章',
    sortLabel: `${chapterSortLabels[chapterSort.key]} ${chapterSort.direction === 'asc' ? '昇順' : '降順'}`,
    confirmedCount: chapterCount, stageCount: stages.length,
    partialStageCount: chapterRows.reduce((sum, row) => sum + row.partialStageCount, 0),
  }
  const chapterChart = chapterView === 'chart' && chapterRows.length > 0
    ? createMainStoryChapterSpawnChart({ rows: chapterRows, ...chapterConditions }) : null
  const offset = page * PAGE_SIZE
  const { rows, rowCount, confirmedCount, rankedRowCount } = useMemo(
    () => getMainStorySpawnRows(lists, query, view, offset, PAGE_SIZE, sort), [lists, query, view, offset, sort],
  )
  const statuses = getMainStorySpawnStatuses(lists, sort)
  const unconfirmed = statuses.filter(item => item.status === 'unconfirmed').length
  const unavailable = statuses.length - unconfirmed
  const statusRows = getMainStorySpawnStatusRowsInRange(statuses, offset, PAGE_SIZE, rowCount)
  const tableRowCount = rowCount + statuses.length
  const pageCount = Math.max(1, Math.ceil(tableRowCount / PAGE_SIZE))
  const columns = view === 'units' ? UNIT_COLUMNS : COUNT_COLUMNS
  const rankMetric = getMainStorySpawnRankMetric(sort)
  const rankLabel = STATS.find(([key]) => key === rankMetric)?.[1]
  const canJumpByStat = rankLabel !== undefined && rankedRowCount > 0
  const activeJumpKind = canJumpByStat ? jumpKind : 'row'
  const jumpLabel = activeJumpKind === 'row' ? '行番号' : activeJumpKind === 'rank' ? '順位' : rankLabel
  const maxJumpValue = activeJumpKind === 'row' ? tableRowCount : activeJumpKind === 'rank' ? rankedRowCount : undefined
  const loading = scope.length > 0 && currentListLoad === null
  const canExport = tab === 'chapters' ? chapterRows.length > 0 : tableRowCount > 0

  useEffect(() => {
    if (canExport && restoreFocus.current) {
      restoreFocus.current = false
      outputButton.current?.focus({ preventScroll: true })
    }
  }, [canExport])

  function clearJump() {
    setJumpTarget(null)
    setJumpFeedback(null)
  }

  function changePage(value: number) {
    setPage(value)
    clearJump()
  }

  function changeChapter(value: string) {
    setChapter(value)
    if (value !== '' && !stages.some(item => item.id === stageId && item.chapter === Number(value))) setStageId('')
    changePage(0)
  }

  function changeView(value: View) {
    const availableColumns = value === 'units' ? UNIT_COLUMNS : COUNT_COLUMNS
    setSort(current => availableColumns.some(([key]) => key === current.key) ? current : DEFAULT_SORT)
    setView(value)
    changePage(0)
  }

  function changeSort(key: MainStorySpawnSortKey) {
    if (sort.key !== key) setJumpValue('')
    setSort(current => ({ key, direction: nextSortDirection(key, current) }))
    changePage(0)
  }

  function changeJumpKind(value: JumpKind) {
    if (value === activeJumpKind) return
    setJumpKind(value)
    setJumpValue('')
    clearJump()
    jumpInput.current?.focus({ preventScroll: true })
  }

  function moveToRow(rowNumber: number) {
    setPage(Math.floor((rowNumber - 1) / PAGE_SIZE))
    setJumpTarget({ rowNumber })
  }

  function jumpToRow(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const value = Number(jumpValue)
    const invalidPosition = maxJumpValue !== undefined && (!Number.isSafeInteger(value) || value < 1 || value > maxJumpValue)
    if (!jumpValue.trim() || !Number.isFinite(value) || value < 0 || invalidPosition) {
      setJumpTarget(null)
      setJumpFeedback({
        message: maxJumpValue === undefined ? '0以上の値を入力'
          : `1〜${formatNumber(maxJumpValue)}${activeJumpKind === 'rank' ? '位' : '行目'}を入力`,
        invalid: true,
      })
      jumpInput.current?.focus({ preventScroll: true })
      return
    }

    if (activeJumpKind === 'row') {
      moveToRow(value)
      setJumpFeedback(null)
      return
    }

    const target = findMainStorySpawnJump(lists, query, view, sort, { kind: activeJumpKind, value })
    if (!target) {
      setJumpTarget(null)
      setJumpFeedback({ message: '該当する行がありません' })
      return
    }
    moveToRow(target.offset + 1)
    const jumpByRank = activeJumpKind === 'rank'
    const match = jumpByRank ? target.rank : target.value
    setJumpFeedback(match === value ? null : {
      message: jumpByRank ? `${formatNumber(value)}位 → 同順位の${formatNumber(match)}位`
        : `${formatNumber(value)} → ${formatNumber(match)}`,
    })
  }

  const listFormat = viewLabel(VIEWS, view)

  function exportImage(document: GraphExportMainStorySpawnListDocument | GraphExportMainStoryChapterDocument) {
    const returnView: MainStorySpawnReturnView = {
      tab: 'main-story-spawns', aggregationVersion: MAIN_STORY_SPAWN_AGGREGATION_VERSION,
      section: tab, chapterView, chapterSort, chapter, stageId, query, view, sort, page,
    }
    setExportFailed(false)
    try {
      openGraphExport({ document, returnView })
    } catch {
      setExportFailed(true)
    }
  }

  function openListOutput() {
    if (!currentListLoad?.data || tableRowCount === 0) return
    const selectedStage = stageId === '' ? undefined : scope[0]
    const chapterLabel = chapter === '' ? '全章' : `${chapter}章`
    const scopeLabel = selectedStage ? `${selectedStage.code} ${selectedStage.name}` : `${chapterLabel}・全ステージ`
    const sortLabel = columns.find(([key]) => key === sort.key)?.[1] ?? 'ステージ'
    const conditions = [
      ...DATA_CONDITIONS, scopeLabel, listFormat, `${sortLabel} ${sort.direction === 'asc' ? '昇順' : '降順'}`,
      ...(query.trim() ? [`敵名「${query.trim()}」`] : []),
    ]
    exportImage({
      kind: 'main-story-spawn-list', title: TITLE, conditions, stageIds: scope.map(({ id }) => id),
      currentPageRange: { start: offset + 1, end: Math.min(offset + PAGE_SIZE, tableRowCount) },
      totalRows: tableRowCount,
    })
  }

  function openChapterOutput() {
    if (!chapterRows.length) return
    const selection = { ...chapterConditions, rows: chapterRows }
    const { title, conditions } = getMainStoryChapterSpawnImageMetadata(selection)
    exportImage({ kind: 'main-story-chapter-spawns', format: chapterView, selection, title, conditions })
  }

  const enemySearch = <label><span>敵名</span><input type="search" placeholder="敵名を検索" value={query} onChange={event => {
    setQuery(event.target.value)
    changePage(0)
  }} /></label>

  return <PageLayout page="main-enemy-spawns" addressParents={ADDRESS_PARENTS} className="enemy-analysis-route main-story-spawns-page"
    settings={<>
      <PageOutputHeader band="breadcrumb"><PageBreadcrumbs parents={PARENTS} current={TITLE} /></PageOutputHeader>
      <div className="main-story-spawns-conditions">{DATA_CONDITIONS.join('・')}</div>
    </>}>
    <PageOutputTabs {...tabProps} withBand tabs={TABS} onChange={setTab} label="出現敵の集計"
      format={tab === 'chapters' ? viewLabel(TABLE_CHART_VIEWS, chapterView) : listFormat}
      actions={canExport && <OpenImageOutputButton ref={outputButton}
        label={tab === 'chapters' && chapterView === 'chart' ? 'グラフ出力へ' : '表の画像出力へ'}
        onClick={tab === 'chapters' ? openChapterOutput : openListOutput} />} />
    {exportFailed && <p role="alert" className="chart-image-save-error">グラフ出力を開けませんでした。もう一度お試しください。</p>}
    <EnemyDataContent loading={currentStageLoad === null} error={currentStageLoad?.error ?? null}
      onRetry={() => setStageAttempt(previous => previous + 1)}>
      {tab === 'chapters' ? <AnalysisTabPanel {...tabProps} tab="chapters">
        <div className="main-story-chapter-controls">
          <PageViewSwitch label="章別の表示形式" views={TABLE_CHART_VIEWS} selected={chapterView} onChange={setChapterView} />
          <div className="main-story-spawns-filters">
            {enemySearch}
            {chapterView === 'chart' && <label><span>並び順</span>
              <select value={`${chapterSort.key}-${chapterSort.direction}`} onChange={event => {
                const sort = CHAPTER_SORT_OPTIONS.find(option => `${option.key}-${option.direction}` === event.target.value)
                if (sort) setChapterSort(sort)
              }}>
                {CHAPTER_SORT_OPTIONS.map(({ key, direction, label }) =>
                  <option key={`${key}-${direction}`} value={`${key}-${direction}`}>{label}</option>)}
              </select>
            </label>}
          </div>
          {currentListLoad?.data && <output className="main-story-spawns-total" aria-live="polite">
            確認済み {formatNumber(chapterCount)}回
          </output>}
        </div>
        <EnemyDataContent loading={loading} error={currentListLoad?.error ?? null}
          onRetry={() => setListAttempt(previous => previous + 1)}>
          {chapterView === 'table' && <>
            <div className="table-wrap main-story-spawns-table-wrap" role="region" tabIndex={0} aria-label="章別の出現回数の表">
              <MainStoryChapterSpawnTable rows={chapterRows} sorting={{ sort: chapterSort, onSort: key => {
                setChapterSort(previous => ({
                  key, direction: previous.key === key ? (previous.direction === 'asc' ? 'desc' : 'asc')
                    : key === 'chapter' ? 'asc' : 'desc',
                }))
              } }} />
            </div>
            {chapterConditions.partialStageCount > 0 &&
              <p className="main-story-chapter-note">一部集計のステージを含む章では、出現回数は確認できた下限です。</p>}
          </>}
          {chapterChart && <>
            <CategoryGroupedBarChart {...chapterChart.chartProps} />
            {chapterChart.chartProps.footerNote && <p className="main-story-chapter-note">{chapterChart.chartProps.footerNote}</p>}
          </>}
          {chapterView === 'chart' && !chapterChart && <p role="status" className="main-story-chapter-note">一致する敵名はありません</p>}
        </EnemyDataContent>
      </AnalysisTabPanel> : <AnalysisTabPanel {...tabProps} tab="list">
      <section className="main-story-spawns-list" aria-label="出現敵一覧">
        <div className="main-story-spawns-filters">
          <label><span>章</span><select value={chapter} onChange={event => changeChapter(event.target.value)}>
            <option value="">全章</option>
            {chapters.map(value => <option key={value} value={value}>{value}章</option>)}
          </select></label>
          <label><span>ステージ</span><select value={stageId} onChange={event => {
            setStageId(event.target.value)
            changePage(0)
          }}>
            <option value="">全ステージ</option>
            {chapterStages.map(item => <option key={item.id} value={item.id}>{item.code} {item.name}</option>)}
          </select></label>
          {enemySearch}
        </div>
        <div className="main-story-spawns-toolbar">
          <PageViewSwitch label="一覧の表示" views={VIEWS} selected={view} onChange={changeView} />
          <div className="main-story-spawns-actions">
            {currentListLoad?.data && <output className="main-story-spawns-total" aria-live="polite">
              <span>{statuses.length > 0 ? '確認済み ' : ''}{formatNumber(confirmedCount)}体</span>
              {unconfirmed > 0 && <span>{STAGE_STATUS.unconfirmed} {formatNumber(unconfirmed)}ステージ</span>}
              {unavailable > 0 && <span>{STAGE_STATUS.unavailable} {formatNumber(unavailable)}ステージ</span>}
            </output>}
          </div>
        </div>
        <div aria-busy={loading}>
          <EnemyDataContent loading={loading} error={currentListLoad?.error ?? null}
            onRetry={() => { changePage(0); setListAttempt(previous => previous + 1) }}>
            {tableRowCount > 0 && <form className="main-story-spawns-jump" noValidate
              aria-label="行へ移動" onSubmit={jumpToRow}>
              {canJumpByStat ? <div className="main-story-spawns-jump-options" role="group" aria-label="移動先">
                <button type="button" className="button secondary" aria-pressed={activeJumpKind === 'row'}
                  onClick={() => changeJumpKind('row')}>行番号</button>
                <button type="button" className="button secondary" aria-pressed={activeJumpKind === 'rank'}
                  onClick={() => changeJumpKind('rank')}>順位</button>
                <button type="button" className="button secondary" aria-pressed={activeJumpKind === 'stat'}
                  onClick={() => changeJumpKind('stat')}>{rankLabel}</button>
              </div> : <label htmlFor={jumpInputId}>行番号</label>}
              <input id={jumpInputId} ref={jumpInput} type="number" value={jumpValue} autoComplete="off"
                min={maxJumpValue === undefined ? 0 : 1} max={maxJumpValue} step={maxJumpValue === undefined ? 'any' : 1}
                inputMode={maxJumpValue === undefined ? 'decimal' : 'numeric'} aria-label={`指定する${jumpLabel}`}
                aria-invalid={jumpFeedback?.invalid} aria-describedby={jumpFeedback ? jumpFeedbackId : undefined}
                onChange={event => {
                  setJumpKind(activeJumpKind)
                  setJumpValue(event.target.value)
                  setJumpFeedback(null)
                }} />
              <button type="submit" className="button">移動</button>
              <output id={jumpFeedbackId} aria-live="polite" data-invalid={jumpFeedback?.invalid}>
                {jumpFeedback?.message}
              </output>
            </form>}
            <div className="table-wrap main-story-spawns-table-wrap" role="region" tabIndex={0} aria-label="出現敵一覧の表">
              <MainStorySpawnTable view={view} rows={rows} statusRows={statusRows}
                startRowNumber={offset + 1} rankLabel={rankLabel}
                sorting={{ sort, onSort: changeSort }} selectedRowNumber={jumpTarget?.rowNumber} selectedRowRef={jumpRow} />
            </div>
            {pageCount > 1 && <nav className="enemy-pagination main-story-spawns-pagination" aria-label="出現敵一覧のページ切り替え">
              <span>{formatNumber(offset + 1)}–{formatNumber(Math.min(offset + PAGE_SIZE, tableRowCount))} / {formatNumber(tableRowCount)}行</span>
              <div>
                <button type="button" disabled={page === 0} onClick={() => changePage(page - 1)}>前へ</button>
                <span aria-live="polite">{page + 1} / {pageCount}</span>
                <button type="button" disabled={page + 1 >= pageCount} onClick={() => changePage(page + 1)}>次へ</button>
              </div>
            </nav>}
          </EnemyDataContent>
        </div>
      </section>
      </AnalysisTabPanel>}
    </EnemyDataContent>
  </PageLayout>
}
