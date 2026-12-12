import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import type { PlayableOperatorRecord } from '../lib/arknightsData'
import { openGraphExport, readGraphExportDraft } from '../lib/graphExportDraft'
import { HOME_LINK, PHYSICAL_ARTS_LAB_ITEM, PHYSICAL_ARTS_OPERATOR_COVERAGE_ITEM } from '../lib/navigation'
import {
  DEFAULT_OPERATOR_COVERAGE_DENSITY, getOperatorCoverageLayout,
  MAX_OPERATOR_COVERAGE_DENSITY, MIN_OPERATOR_COVERAGE_DENSITY,
} from '../lib/operatorCoverageLayout'
import { getProfessionLabel, PROFESSION_ORDER } from '../lib/operatorFilters'
import { createOperatorNameMatcher, EMPTY_OPERATOR_FILTERS, type FilterState } from '../lib/operatorSearchFilters'
import { buildPhysicalArtsOperatorCoverage, OPERATOR_COVERAGE_LABELS } from '../lib/physicalArtsOperatorCoverage'
import type { PhysicalArtsVoteConditions } from '../lib/routes'
import type { SkillRecord } from '../types/skill'
import { OperatorCoverageGrid, OperatorCoverageLegend } from './OperatorCoverageGrid'
import { OpenImageOutputButton } from './OutputImageSaveButton'
import { PageBreadcrumbs } from './PageBreadcrumbs'
import { PageLayout, PageOutputHeader } from './PageLayout'
import { PageViewSwitch, viewLabel } from './PageViewSwitch'
import { PhysicalArtsVoteSettings, usePhysicalArtsVotes } from './PhysicalArtsVoteSettings'
import { VoteListPagination } from './PhysicalArtsVoteTables'
import './SkillDirectory.css'
import './PhysicalArtsOperatorCoveragePage.css'

const PAGE = 'physical-arts-operator-coverage'
const TITLE = PHYSICAL_ARTS_OPERATOR_COVERAGE_ITEM.label
const FILTER_TITLE = '絞り込み'
const RESULT_TITLE = 'オペレーター一覧'
const PARENTS = [HOME_LINK, PHYSICAL_ARTS_LAB_ITEM]
const ADDRESS_PARENTS = PARENTS.map(parent => parent.label)
const STATUS_OPTIONS = [['all', '全員'], ['included', '集計対象'], ['outside', '対象外']] as const
const SORTS = [['name', '名前順'], ['skills', '有効スキル数順']] as const
const RARITIES = [6, 5, 4, 3, 2, 1] as const
const names = new Intl.Collator('ja', { numeric: true })
const number = new Intl.NumberFormat('ja-JP')
const EMPTY_COUNTS = { full: 0, partial: 0, outside: 0 }
const INITIAL_LIST_SPACE = { width: 0, coarsePointer: false }
const DENSITY_STEPS = Array.from(
  { length: MAX_OPERATOR_COVERAGE_DENSITY - MIN_OPERATOR_COVERAGE_DENSITY + 1 },
  (_, index) => MIN_OPERATOR_COVERAGE_DENSITY + index,
)
const DENSITY_TICK_LABELS = [MIN_OPERATOR_COVERAGE_DENSITY, DEFAULT_OPERATOR_COVERAGE_DENSITY, MAX_OPERATOR_COVERAGE_DENSITY]

export default function PhysicalArtsOperatorCoveragePage({
  rows, roster, operatorAppellations, loading, skillError, onRetrySkills, initialConditions, exportReturn,
}: {
  rows: SkillRecord[]
  roster: readonly PlayableOperatorRecord[]
  operatorAppellations: ReadonlyMap<string, string>
  loading: boolean
  skillError: string | null
  onRetrySkills: () => void
  initialConditions?: Partial<PhysicalArtsVoteConditions>
  exportReturn?: string
}) {
  const [initial] = useState(() => {
    const view = exportReturn ? readGraphExportDraft(exportReturn)?.returnView : undefined
    return view?.tab === 'operator-coverage' ? view : undefined
  })
  const result = usePhysicalArtsVotes(rows, loading, initial ?? initialConditions, { includeCoverageEntries: true })
  const [filters, setFilters] = useState<FilterState>(() => ({
    ...EMPTY_OPERATOR_FILTERS,
    query: initial?.query ?? '',
    profession: initial?.profession ?? 'ALL',
    rarity: initial?.rarity ?? 'ALL',
  }))
  const [status, setStatus] = useState<typeof STATUS_OPTIONS[number][0]>(initial?.status ?? 'all')
  const [sort, setSort] = useState<typeof SORTS[number][0]>(initial?.sort ?? 'name')
  const [offset, setOffset] = useState(initial?.offset ?? 0)
  const [selectedId, setSelectedId] = useState(initial?.selectedId ?? null)
  const [density, setDensity] = useState(initial?.density ?? DEFAULT_OPERATOR_COVERAGE_DENSITY)
  const densityProgress = (density - MIN_OPERATOR_COVERAGE_DENSITY) /
    (MAX_OPERATOR_COVERAGE_DENSITY - MIN_OPERATOR_COVERAGE_DENSITY)
  const [listSpace, setListSpace] = useState(INITIAL_LIST_SPACE)
  const [exportFailed, setExportFailed] = useState(false)
  const listRef = useRef<HTMLElement>(null)
  const exportButton = useRef<HTMLButtonElement>(null)
  const restore = useRef(initial)
  const { operators, entries, kind, hasResult } = result
  const coverage = useMemo(() => hasResult ? buildPhysicalArtsOperatorCoverage(roster, operators, entries, kind) : [],
    [roster, operators, entries, kind, hasResult])
  const counts = useMemo(() => {
    const totals = { ...EMPTY_COUNTS }
    for (const row of coverage) totals[row.status]++
    return totals
  }, [coverage])
  const statusCounts = { all: coverage.length, included: counts.full + counts.partial, outside: counts.outside }
  const { query, profession, rarity } = filters
  const matches = useMemo(() => {
    const matchesName = createOperatorNameMatcher(query)
    return coverage.filter(row =>
      (status === 'all' || (status === 'outside' ? row.status === 'outside' : row.status !== 'outside'))
      && (profession === 'ALL' || row.profession === profession)
      && (rarity === 'ALL' || row.rarity === rarity)
      && matchesName(row.operatorName, operatorAppellations.get(row.operatorId)),
    ).sort((a, b) => (sort === 'skills' ? b.validSkills - a.validSkills : 0)
      || names.compare(a.operatorName, b.operatorName) || names.compare(a.operatorId, b.operatorId))
  }, [coverage, operatorAppellations, query, profession, rarity, status, sort])
  const { columns, rows: gridRows, rowHeight, gap } = getOperatorCoverageLayout({ density, ...listSpace })
  const pageSize = columns * gridRows
  const pageCount = Math.ceil(matches.length / pageSize)
  const selectedIndex = selectedId === null ? -1 : matches.findIndex(row => row.operatorId === selectedId)
  const anchor = selectedIndex >= 0 ? selectedIndex : offset
  const page = Math.min(Math.floor(anchor / pageSize), Math.max(0, pageCount - 1))
  const start = page * pageSize
  const visible = matches.slice(start, start + pageSize)
  const selected = selectedIndex >= 0 ? matches[selectedIndex] : visible[0]
  const shownRows = Math.ceil(visible.length / columns)
  const rangeLabel = `${columns}列 × ${shownRows}行・${number.format(visible.length)}人（${number.format(start + 1)}–${number.format(start + visible.length)} / ${number.format(matches.length)}人）`
  const statusMessage = skillError || (!hasResult ? result.statusMessage : null)
  const retry = skillError ? onRetrySkills : result.aggregation.error ? result.aggregation.retry : null
  const showGrid = !statusMessage && visible.length > 0
  const measured = listSpace.width > 0

  useLayoutEffect(() => {
    const list = listRef.current
    if (!list) return
    const pointer = window.matchMedia('(pointer: coarse)')
    const measure = () => {
      const { width } = list.getBoundingClientRect()
      const coarsePointer = pointer.matches
      setListSpace(previous =>
        previous.width === width && previous.coarsePointer === coarsePointer
          ? previous : { width, coarsePointer })
    }
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure)
    observer?.observe(list)
    window.addEventListener('resize', measure)
    pointer.addEventListener('change', measure)
    measure()
    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', measure)
      pointer.removeEventListener('change', measure)
    }
  }, [])

  useEffect(() => {
    const saved = restore.current
    if (!saved || !showGrid || !measured || !exportButton.current) return
    const frame = requestAnimationFrame(() => {
      restore.current = undefined
      window.scrollTo({ top: saved.scrollY, behavior: 'instant' })
      exportButton.current?.focus({ preventScroll: true })
    })
    return () => cancelAnimationFrame(frame)
  }, [showGrid, measured])

  function changePage(nextPage: number) {
    setOffset(nextPage * pageSize)
    setSelectedId(null)
    setExportFailed(false)
  }

  function changeFilters(nextFilters: FilterState) {
    setFilters(nextFilters)
    changePage(0)
  }

  function openOutput() {
    if (!visible.length || !selected) return
    const conditions = [
      ...result.imageConditions.source, ...result.imageConditions.settings,
      viewLabel(STATUS_OPTIONS, status), viewLabel(SORTS, sort),
      ...(query.trim() ? [`検索「${query.trim()}」`] : []),
      ...(profession === 'ALL' ? [] : [getProfessionLabel(profession)]),
      ...(rarity === 'ALL' ? [] : [`★${rarity}`]),
    ]
    setExportFailed(false)
    try {
      const filteredTiles = matches.map(({ operatorId, operatorName, status }) => ({ operatorId, operatorName, status }))
      openGraphExport({
        sourceLab: 'physical-arts',
        document: {
          kind: 'operator-coverage', title: TITLE, conditions, columns, counts, filteredTiles,
          tiles: filteredTiles.slice(start, start + visible.length),
          range: { start: start + 1, end: start + visible.length, total: matches.length },
        },
        returnView: {
          tab: 'operator-coverage', aggregationVersion: result.aggregation.selectedId, scope: result.scope,
          kind, policy: result.policy, query, profession: PROFESSION_ORDER.find(value => value === profession),
          rarity: rarity === 'ALL' ? undefined : rarity, status, sort, offset: start, density,
          selectedId: selected.operatorId, scrollY: Math.max(0, window.scrollY),
        },
      })
    } catch {
      setExportFailed(true)
    }
  }

  return <PageLayout page={PAGE} addressParents={ADDRESS_PARENTS} settings={<>
    <PageOutputHeader band="breadcrumb"><PageBreadcrumbs parents={PARENTS} current={TITLE} /></PageOutputHeader>
    <PhysicalArtsVoteSettings state={result} />
  </>}>
    <section className="physical-arts-coverage-panel" aria-label={FILTER_TITLE}>
      <PageOutputHeader band="section" segments={[FILTER_TITLE]}><h2>{FILTER_TITLE}</h2></PageOutputHeader>
      <PageViewSwitch views={STATUS_OPTIONS.map(([value, label]) => [
        value, hasResult ? `${label} ${number.format(statusCounts[value])}人` : label,
      ] as const)} selected={status} onChange={value => { setStatus(value); changePage(0) }} label="集計対象の区分" />
      <div className="skill-directory-filter-grid operator-coverage-filters">
        <label className="operator-coverage-search"><span>オペレーター名</span>
          <input type="search" value={query} onChange={event => changeFilters({ ...filters, query: event.target.value })} /></label>
        <label><span>職業</span><select value={profession} onChange={event => changeFilters({ ...filters, profession: event.target.value })}>
          <option value="ALL">すべて</option>
          {PROFESSION_ORDER.map(value => <option key={value} value={value}>{getProfessionLabel(value)}</option>)}
        </select></label>
        <label><span>レアリティ</span><select value={rarity} onChange={event => {
          const value = event.target.value
          changeFilters({ ...filters, rarity: value === 'ALL' ? value : Number(value) })
        }}>
          <option value="ALL">すべて</option>
          {RARITIES.map(value => <option key={value} value={value}>★{value}</option>)}
        </select></label>
        <label><span>並び順</span><select value={sort} onChange={event => {
          setSort(event.target.value === 'skills' ? 'skills' : 'name')
          changePage(0)
        }}>
          {SORTS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select></label>
      </div>
    </section>
    <section ref={listRef} className="physical-arts-coverage-panel" aria-label={RESULT_TITLE}>
      <PageOutputHeader band="section" segments={[RESULT_TITLE]} actions={showGrid &&
        <OpenImageOutputButton label="一覧の画像出力へ" onClick={openOutput} ref={exportButton} />}>
        <h2>{RESULT_TITLE}</h2>
      </PageOutputHeader>
      {exportFailed && <p role="alert">オペレーター一覧を画像出力に引き継げませんでした。</p>}
      {statusMessage ? <div className="enemy-load-state" role={skillError || result.isError ? 'alert' : 'status'}>
        <span>{statusMessage}</span>
        {retry && <button type="button" className="button secondary" onClick={retry}>再読み込み</button>}
      </div> : selected ? <>
        <div className="operator-coverage-toolbar">
          <div className="operator-coverage-summary" aria-live="polite" aria-atomic="true">
            <strong>{selected.operatorName}</strong>
            <span>{getProfessionLabel(selected.profession)}</span><span>★{selected.rarity}</span>
            <span>{OPERATOR_COVERAGE_LABELS[selected.status]}</span>
            <span>{selected.reason ?? `有効スキル ${selected.validSkills} / ${selected.totalSkills}件`}</span>
          </div>
          <label className="operator-coverage-density">
            <span className="operator-coverage-density-heading">
              <span>表示密度</span>
              <span aria-hidden="true">{density} / {MAX_OPERATOR_COVERAGE_DENSITY}</span>
            </span>
            <input type="range" min={MIN_OPERATOR_COVERAGE_DENSITY} max={MAX_OPERATOR_COVERAGE_DENSITY}
              step={1} value={density} aria-valuetext={`${density} / ${MAX_OPERATOR_COVERAGE_DENSITY}`}
              style={{ '--operator-density-progress': densityProgress } as CSSProperties}
              onChange={event => { setDensity(event.currentTarget.valueAsNumber); setExportFailed(false) }} />
            <span className="operator-coverage-density-ticks" aria-hidden="true">
              {DENSITY_STEPS.map(value => <span className="operator-coverage-density-tick" key={value}>
                {DENSITY_TICK_LABELS.includes(value) && <span>{value}</span>}
              </span>)}
            </span>
          </label>
        </div>
        <div className="operator-coverage-screen-grid"
          data-compact={density > DEFAULT_OPERATOR_COVERAGE_DENSITY ? '' : undefined}
          style={{ '--operator-coverage-row-height': `${rowHeight}px`, '--operator-coverage-grid-gap': `${gap}px` } as CSSProperties}>
          <OperatorCoverageGrid tiles={visible} columns={columns} selectedId={selected.operatorId} onSelect={setSelectedId} />
        </div>
        <div className="operator-coverage-footer">
          <OperatorCoverageLegend counts={counts} />
          <VoteListPagination title={RESULT_TITLE} browser={{ page, setPage: changePage, pageCount, rangeLabel }} />
        </div>
      </> : <p className="operator-coverage-empty" role="status">該当するオペレーターはいません。</p>}
    </section>
  </PageLayout>
}
