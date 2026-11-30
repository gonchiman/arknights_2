import { useEffect, useRef, useState } from 'react'
import { HOME_LINK, PHYSICAL_ARTS_LAB_ITEM, PHYSICAL_ARTS_VOTES_ITEM } from '../lib/navigation'
import { openGraphExport, readGraphExportDraft, type GraphExportDocument, type GraphExportTableDocument, type VoteReturnView } from '../lib/graphExportDraft'
import type { SkillRecord } from '../types/skill'
import { AnalysisTabPanel } from './AnalysisTabs'
import { VOTE_DISPLAY_UNITS } from './DamageThreeOperatorVoteTables'
import { OpenImageOutputButton } from './OutputImageSaveButton'
import { PageBreadcrumbs } from './PageBreadcrumbs'
import { PageLayout, PageOutputTabs } from './PageLayout'
import { viewLabel } from './PageViewSwitch'
import { SkillVoteBrowser, useSkillVoteBrowser } from './PhysicalArtsSkillVoteBrowser'
import { PhysicalArtsVoteSettings, usePhysicalArtsVotes } from './PhysicalArtsVoteSettings'
import { OperatorVoteBrowser, OverallVoteTable, useOperatorVoteBrowser } from './PhysicalArtsVoteTables'

const TABS = [['overall', '全体の優勢率'], ['operators', 'オペレーター別の得票'], ['skills', 'スキル別の得票']] as const
type Tab = typeof TABS[number][0]

export default function PhysicalArtsVotesPage({ rows, loading, skillError, onRetrySkills, exportReturn }: {
  rows: SkillRecord[]
  loading: boolean
  skillError: string | null
  onRetrySkills: () => void
  exportReturn?: string
}) {
  const [initial] = useState(() => exportReturn ? readGraphExportDraft(exportReturn)?.returnView : undefined)
  const [activeTab, setTab] = useState<Tab>(initial?.tab ?? 'overall')
  const [failedTable, setFailedTable] = useState(false)
  const tableRef = useRef<HTMLDivElement>(null)
  const exportButton = useRef<HTMLButtonElement>(null)
  const position = useRef(initial)
  const result = usePhysicalArtsVotes(rows, loading, initial)
  const operators = useOperatorVoteBrowser(result.operators, initial?.tab === 'operators' ? initial : undefined)
  const skills = useSkillVoteBrowser(result.operators, initial?.tab === 'skills' ? initial : undefined)
  const tabs = { activeTab, idPrefix: 'physical-arts-votes' }
  const overall = activeTab === 'overall'
  const skillTab = activeTab === 'skills'
  const browser = skillTab ? skills : operators
  const operator = activeTab === 'operators' ? operators.selectedOperator : undefined
  const tabLabel = viewLabel(TABS, activeTab)
  const detail = operator ? viewLabel(TABS, 'skills') : null
  const population = `出現回数 ${result.spawnCount.toLocaleString('ja-JP')}・${result.skillCount.toLocaleString('ja-JP')}スキル`
  const rowCount = overall ? 4 : operator ? operator.skills.length : browser.totalMatches
  const viewConditions = overall ? [] : [viewLabel(VOTE_DISPLAY_UNITS, browser.unit)]
  if (skillTab) viewConditions.push(skills.sortLabel)
  if (!overall && !operator && browser.query.trim()) viewConditions.push(`検索「${browser.query.trim()}」`)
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
      const trigger = saved.tab === 'skills' && saved.selectedId
        ? table?.querySelector<HTMLButtonElement>('button[aria-expanded="true"]') : exportButton.current
      trigger?.focus({ preventScroll: true })
      window.scrollTo({ top: saved.scrollY, behavior: 'instant' })
      position.current = undefined
    })
    return () => cancelAnimationFrame(frame)
  }, [activeTab, status])

  function exportDocument(document: GraphExportDocument) {
    const base = {
      aggregationVersion: result.aggregation.selectedId, scope: result.scope, kind: result.kind, policy: result.policy,
      scrollY: Math.max(0, window.scrollY), scrollLeft: Math.max(0, tableRef.current?.scrollLeft ?? 0),
    }
    const list = { query: browser.query, unit: browser.unit, page: browser.page }
    const returnView: VoteReturnView = activeTab === 'skills'
      ? { ...base, ...list, tab: 'skills', sort: skills.sort, selectedId: skills.selected?.id ?? null }
      : activeTab === 'operators' ? { ...base, ...list, tab: 'operators', selectedId: operators.selectedOperator?.operatorId ?? null }
      : { ...base, tab: 'overall' }
    openGraphExport({ document, returnView })
  }

  function exportTable() {
    let table: GraphExportTableDocument['table']
    if (overall) {
      table = { view: 'overall', votes: result.totals }
    } else if (skillTab) {
      table = { view: 'skill-list', rows: skills.getExportRows(), unit: skills.unit, page: skills.page }
    } else if (operator) {
      const { operatorId, operatorName, votes } = operator
      const skillRows = operator.skills.map(({ key, skillIndex, skillName, votes }) => ({ key, skillIndex, skillName, votes }))
      table = { view: 'operator-detail', operator: { operatorId, operatorName, votes, skills: skillRows }, unit: operators.unit }
    } else {
      const rows = operators.matches.map(({ operatorId, operatorName, votes }) => ({ operatorId, operatorName, votes }))
      table = { view: 'operator-list', rows, unit: operators.unit }
    }
    setFailedTable(false)
    try {
      exportDocument({ kind: 'vote-table', table, title: operator && detail ? operator.operatorName + 'の' + detail : tabLabel,
        conditions: [...result.imageConditions, population, ...viewConditions],
        filenameConditions: skillTab ? [...viewConditions, ...result.imageConditions] : undefined })
    } catch {
      setFailedTable(true)
    }
  }

  return <PageLayout page="physical-arts-votes" settings={<>
    <PageBreadcrumbs parents={[HOME_LINK, PHYSICAL_ARTS_LAB_ITEM]} current={PHYSICAL_ARTS_VOTES_ITEM.label} />
    <PhysicalArtsVoteSettings state={result} />
  </>}>
    <PageOutputTabs {...tabs} tabs={TABS} label="得票の内訳" onChange={tab => { setTab(tab); setFailedTable(false) }} format={detail}
      actions={!status && rowCount > 0 && !(skillTab && skills.selected) &&
        <OpenImageOutputButton label="表の画像出力へ" ref={exportButton} onClick={exportTable} />}
    />
    {failedTable && <p role="alert">得票表を出力に引き継げませんでした。ブラウザーの保存設定と空き容量を確認してください。</p>}
    <AnalysisTabPanel {...tabs} tab="overall">
      {feedback ?? <>
        <span>{population}</span>
        <div className="damage-two-table-wrap" ref={overall ? tableRef : undefined} role="region" aria-label="全体の優勢率" tabIndex={0}>
          <OverallVoteTable votes={result.totals} />
        </div>
      </>}
    </AnalysisTabPanel>
    <AnalysisTabPanel {...tabs} tab="operators">
      {feedback ?? <OperatorVoteBrowser browser={operators} tableRef={activeTab === 'operators' ? tableRef : undefined} />}
    </AnalysisTabPanel>
    <AnalysisTabPanel {...tabs} tab="skills">
      {feedback ?? <SkillVoteBrowser browser={skills} tableRef={skillTab ? tableRef : undefined} onExport={exportDocument}
        conditions={[...result.imageConditions, `出現回数 ${result.spawnCount.toLocaleString('ja-JP')}`]} />}
    </AnalysisTabPanel>
  </PageLayout>
}
