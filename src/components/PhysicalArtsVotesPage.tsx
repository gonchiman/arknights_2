import { useEffect, useRef, useState } from 'react'
import { HOME_LINK, PHYSICAL_ARTS_LAB_ITEM, PHYSICAL_ARTS_OPERATOR_COVERAGE_ITEM, PHYSICAL_ARTS_VOTES_ITEM } from '../lib/navigation'
import { getProfessionLabel, PROFESSION_ORDER } from '../lib/operatorFilters'
import { openGraphExport, readGraphExportDraft, type GraphExportVoteDocument, type GraphExportTableDocument, type VoteReturnView } from '../lib/graphExportDraft'
import type { SkillRecord } from '../types/skill'
import { createPhysicalArtsOperatorCoverageHash } from '../lib/routes'
import { AnalysisTabPanel } from './AnalysisTabs'
import { OperatorVotesTable, VOTE_DISPLAY_UNITS } from './DamageThreeOperatorVoteTables'
import { GraphExportVoteBreakdown, OverallVoteChart } from './GraphExportVoteBreakdown'
import { OpenImageOutputButton } from './OutputImageSaveButton'
import { PageBreadcrumbs } from './PageBreadcrumbs'
import { PageLayout, PageOutputHeader, PageOutputTabs } from './PageLayout'
import { PageViewSwitch, viewLabel } from './PageViewSwitch'
import { SkillVoteBrowser, useSkillVoteBrowser } from './PhysicalArtsSkillVoteBrowser'
import { PhysicalArtsVoteDetailDialog } from './PhysicalArtsVoteDetailDialog'
import { PhysicalArtsVoteSettings, usePhysicalArtsVotes } from './PhysicalArtsVoteSettings'
import { OperatorVoteBrowser, OverallVoteTable, useOperatorVoteBrowser, VoteBrowserFilters, VoteListPagination } from './PhysicalArtsVoteTables'

const TABS = [['overall', '全体の優勢率'], ['operators', 'オペレーター別の得票'], ['skills', 'スキル別の得票']] as const
const BREADCRUMB_PARENTS = [HOME_LINK, PHYSICAL_ARTS_LAB_ITEM]
const ADDRESS_PARENTS = BREADCRUMB_PARENTS.map(parent => parent.label)
type Tab = typeof TABS[number][0]

export default function PhysicalArtsVotesPage({ rows, operatorAppellations, loading, skillError, onRetrySkills, exportReturn }: {
  rows: SkillRecord[]
  operatorAppellations: ReadonlyMap<string, string>
  loading: boolean
  skillError: string | null
  onRetrySkills: () => void
  exportReturn?: string
}) {
  const [initial] = useState(() => {
    const view = exportReturn ? readGraphExportDraft(exportReturn)?.returnView : undefined
    return view?.tab === 'overall' || view?.tab === 'operators' || view?.tab === 'skills' ? view : undefined
  })
  const [activeTab, setTab] = useState<Tab>(initial?.tab ?? 'overall')
  const [failedTable, setFailedTable] = useState(false)
  const tableRef = useRef<HTMLDivElement>(null)
  const exportButton = useRef<HTMLButtonElement>(null)
  const position = useRef(initial)
  const result = usePhysicalArtsVotes(rows, loading, initial)
  const operators = useOperatorVoteBrowser(result.operators, rows, operatorAppellations, initial?.tab === 'operators' ? initial : undefined)
  const skills = useSkillVoteBrowser(result.operators, rows, initial?.tab === 'skills' ? initial : undefined)
  const tabs = { activeTab, idPrefix: 'physical-arts-votes' }
  const overall = activeTab === 'overall'
  const skillTab = activeTab === 'skills'
  const browser = skillTab ? skills : operators
  const operator = activeTab === 'operators' ? operators.selectedOperator : undefined
  const skill = skillTab ? skills.selected : undefined
  const tabLabel = viewLabel(TABS, activeTab)
  const tabLocation = [...ADDRESS_PARENTS, PHYSICAL_ARTS_VOTES_ITEM.label, tabLabel]
  const operatorTitle = operator ? operator.operatorName + 'のスキル別の得票' : ''
  const skillTitle = skill?.skill ? `${skill.operator.operatorName} S${skill.skill.skillIndex} ${skill.skill.skillName}` : ''
  const skillOutputTitle = skillTitle + 'の得票内訳'
  const spawnCountLabel = `出現回数 ${result.spawnCount.toLocaleString('ja-JP')}`
  const population = `${spawnCountLabel}・${result.skillCount.toLocaleString('ja-JP')}スキル`
  const coverageHash = createPhysicalArtsOperatorCoverageHash(result.conditions)
  const imageConditions = [...result.imageConditions.source, ...result.imageConditions.settings]
  const hasDetail = Boolean(operator || skillTitle)
  const { query, profession, rarity } = browser.filters
  const viewConditions = overall ? [] : [viewLabel(VOTE_DISPLAY_UNITS, browser.unit)]
  if (skillTab) viewConditions.push(skills.sortLabel)
  if (!overall) {
    if (browser.operatorId) viewConditions.push(`オペレーター「${query}」`)
    else if (query.trim()) viewConditions.push(`検索「${query.trim()}」`)
    if (profession !== 'ALL') viewConditions.push(`職業 ${getProfessionLabel(profession)}`)
    if (rarity !== 'ALL') viewConditions.push(`レアリティ ★${rarity}`)
  }
  const status = skillError || result.statusMessage
  const retry = skillError ? onRetrySkills : result.aggregation.error ? result.aggregation.retry : null
  const feedback = status ? <div className="enemy-load-state" role={skillError || result.isError ? 'alert' : 'status'}>
    <span>{status}</span>
    {retry && <button type="button" className="button secondary" onClick={retry}>再読み込み</button>}
  </div> : null

  useEffect(() => {
    const saved = position.current
    if (!saved || saved.tab !== activeTab || status) return
    const frame = requestAnimationFrame(() => {
      const table = tableRef.current
      if (table) table.scrollLeft = saved.scrollLeft
      if (!hasDetail) exportButton.current?.focus({ preventScroll: true })
      window.scrollTo({ top: saved.scrollY, behavior: 'instant' })
      position.current = undefined
    })
    return () => cancelAnimationFrame(frame)
  }, [activeTab, hasDetail, status])

  function closeDetail() {
    const selector = operator ? `button[data-operator-id="${CSS.escape(operator.operatorId)}"]`
      : skill ? `button[data-skill-id="${CSS.escape(skill.id)}"]` : null
    const trigger = selector ? tableRef.current?.querySelector<HTMLButtonElement>(selector) : null
    browser.select(null)
    // The native dialog must release focus and the page scroll lock first.
    requestAnimationFrame(() => { if (trigger?.isConnected) trigger.focus({ preventScroll: true }) })
  }

  function exportDocument(document: GraphExportVoteDocument) {
    const base = {
      ...result.conditions,
      scrollY: Math.max(0, window.scrollY), scrollLeft: Math.max(0, tableRef.current?.scrollLeft ?? 0),
    }
    const list = {
      query, unit: browser.unit, page: browser.page, operatorId: browser.operatorId,
      profession: PROFESSION_ORDER.find(value => value === profession), rarity: rarity === 'ALL' ? undefined : rarity,
    }
    const returnView: VoteReturnView = activeTab === 'skills'
      ? { ...base, ...list, tab: 'skills', sort: skills.sort, selectedId: skills.selected?.id ?? null }
      : activeTab === 'operators' ? { ...base, ...list, tab: 'operators', selectedId: operators.selectedOperator?.operatorId ?? null }
      : { ...base, tab: 'overall' }
    openGraphExport({ sourceLab: 'physical-arts', document, returnView })
  }

  function exportTable() {
    let table: GraphExportTableDocument['table']
    if (overall) {
      table = { view: 'overall', votes: result.totals }
    } else if (skillTab) {
      table = { view: 'skill-list', rows: skills.getExportRows(), unit: skills.unit, page: skills.page }
    } else {
      const rows = operators.matches.map(({ operatorId, operatorName, votes }) => ({ operatorId, operatorName, votes }))
      table = { view: 'operator-list', rows, unit: operators.unit }
    }
    setFailedTable(false)
    try {
      // Keep the enemy selection ahead of potentially long search terms in the filename.
      const filenameConditions = result.conditions.enemyLevels
        ? [...result.imageConditions.source, ...viewConditions, ...result.imageConditions.settings]
        : [...viewConditions, ...imageConditions]
      exportDocument({ kind: 'vote-table', table, title: tabLabel,
        conditions: [...imageConditions, population, ...viewConditions],
        filenameConditions: skillTab ? filenameConditions : undefined })
    } catch {
      setFailedTable(true)
    }
  }

  function exportOperatorDetail() {
    if (!operator) return
    exportDocument({ kind: 'operator-vote-breakdown', title: operatorTitle, operator, unit: operators.unit,
      conditions: result.imageConditions.source,
      footerConditions: [...result.imageConditions.settings, `敵の${spawnCountLabel}`] })
  }

  const pagination = !overall && !status && <VoteListPagination title={tabLabel} browser={browser} compact />

  return <PageLayout page="physical-arts-votes" className="physical-arts-votes" addressParents={ADDRESS_PARENTS} settings={<>
    <PageOutputHeader band="breadcrumb">
      <PageBreadcrumbs parents={BREADCRUMB_PARENTS} current={PHYSICAL_ARTS_VOTES_ITEM.label} />
    </PageOutputHeader>
    <PhysicalArtsVoteSettings state={result} />
  </>}>
    {!overall && !status && <VoteBrowserFilters key={activeTab} browser={browser} skillTab={skillTab}
      parentLocation={tabLocation} />}
    <PageOutputTabs {...tabs} withBand tabs={TABS} label="得票の内訳" onChange={tab => {
      setTab(tab)
      setFailedTable(false)
    }}
      actions={<>
        {overall && result.conditions.enemyLevels?.length !== 0 &&
          <a className="button secondary physical-arts-vote-coverage" href={coverageHash}>{PHYSICAL_ARTS_OPERATOR_COVERAGE_ITEM.label}</a>}
        {!overall && !status && <div className="vote-list-controls">
          <PageViewSwitch label="表示する値" views={VOTE_DISPLAY_UNITS} selected={browser.unit}
            onChange={skillTab ? skills.changeUnit : operators.setUnit} />
          {pagination}
        </div>}
        {!status && (overall || browser.totalMatches > 0) &&
          <OpenImageOutputButton label="グラフ出力へ" ref={exportButton} onClick={exportTable} />}
      </>}
    />
    {failedTable && <p role="alert">得票表を出力に引き継げませんでした。ブラウザーの保存設定と空き容量を確認してください。</p>}
    <AnalysisTabPanel {...tabs} tab="overall">
      {feedback ?? <>
        <OverallVoteChart votes={result.totals} />
        <div className="damage-two-table-wrap" ref={overall ? tableRef : undefined} role="region" aria-label="全体の優勢率" tabIndex={0}>
          <OverallVoteTable votes={result.totals} />
        </div>
      </>}
    </AnalysisTabPanel>
    <AnalysisTabPanel {...tabs} tab="operators">
      {feedback ?? <OperatorVoteBrowser browser={operators} tabLabel={viewLabel(TABS, 'operators')}
        tableRef={activeTab === 'operators' ? tableRef : undefined} />}
      {activeTab === 'operators' && pagination && <div className="vote-list-footer">{pagination}</div>}
    </AnalysisTabPanel>
    <AnalysisTabPanel {...tabs} tab="skills">
      {feedback ?? <SkillVoteBrowser browser={skills} tabLabel={viewLabel(TABS, 'skills')}
        tableRef={skillTab ? tableRef : undefined} />}
      {skillTab && pagination && <div className="vote-list-footer">{pagination}</div>}
    </AnalysisTabPanel>
    {!status && operator && <PhysicalArtsVoteDetailDialog title={operatorTitle} parentLocation={tabLocation}
      onClose={closeDetail} exportLabel="グラフ出力へ" onExport={exportOperatorDetail} restoreExportFocus={!!position.current}>
      <PageViewSwitch label="表示する値" views={VOTE_DISPLAY_UNITS} selected={operators.unit} onChange={operators.setUnit} />
      <div className="damage-two-table-wrap" role="region" aria-label="スキル別の得票" tabIndex={0}>
        <OperatorVotesTable operator={operator} unit={operators.unit} />
      </div>
    </PhysicalArtsVoteDetailDialog>}
    {!status && skill && skillTitle && <PhysicalArtsVoteDetailDialog title={skillTitle} parentLocation={tabLocation}
      onClose={closeDetail} exportLabel="グラフ出力へ" restoreExportFocus={!!position.current}
      onExport={() => exportDocument({ kind: 'vote-breakdown', title: skillOutputTitle, votes: skill.votes,
        conditions: [...imageConditions, spawnCountLabel] })}>
      <GraphExportVoteBreakdown votes={skill.votes} title={skillOutputTitle} />
    </PhysicalArtsVoteDetailDialog>}
  </PageLayout>
}
