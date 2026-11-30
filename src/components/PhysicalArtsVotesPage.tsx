import { useState } from 'react'
import { HOME_LINK, PHYSICAL_ARTS_LAB_ITEM, PHYSICAL_ARTS_VOTES_ITEM } from '../lib/navigation'
import type { SkillRecord } from '../types/skill'
import { AnalysisTabPanel } from './AnalysisTabs'
import { VOTE_DISPLAY_UNITS } from './DamageThreeOperatorVoteTables'
import { PageBreadcrumbs } from './PageBreadcrumbs'
import { PageLayout, PageOutputTabs } from './PageLayout'
import { viewLabel } from './PageViewSwitch'
import { SkillVoteBrowser, useSkillVoteBrowser } from './PhysicalArtsSkillVoteBrowser'
import { PhysicalArtsVoteImageButton } from './PhysicalArtsVoteImageButton'
import { PhysicalArtsVoteSettings, usePhysicalArtsVotes } from './PhysicalArtsVoteSettings'
import { OperatorVoteBrowser, OverallVoteTable, useOperatorVoteBrowser } from './PhysicalArtsVoteTables'

const TABS = [['overall', '全体の優勢率'], ['operators', 'オペレーター別の得票'], ['skills', 'スキル別の得票']] as const
type Tab = typeof TABS[number][0]

export default function PhysicalArtsVotesPage({ rows, loading, skillError, onRetrySkills }: {
  rows: SkillRecord[]
  loading: boolean
  skillError: string | null
  onRetrySkills: () => void
}) {
  const [activeTab, setTab] = useState<Tab>('overall')
  const result = usePhysicalArtsVotes(rows, loading)
  const operators = useOperatorVoteBrowser(result.operators)
  const skills = useSkillVoteBrowser(result.operators)
  const tabs = { activeTab, idPrefix: 'physical-arts-votes' }
  const overall = activeTab === 'overall'
  const skillTab = activeTab === 'skills'
  const browser = skillTab ? skills : operators
  const operator = activeTab === 'operators' ? operators.selectedOperator : undefined
  const tabLabel = viewLabel(TABS, activeTab)
  const detail = operator ? viewLabel(TABS, 'skills') : null
  const location = [PHYSICAL_ARTS_VOTES_ITEM.label, tabLabel, ...(detail ? [detail] : [])]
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

  return <PageLayout page="physical-arts-votes" settings={<>
    <PageBreadcrumbs parents={[HOME_LINK, PHYSICAL_ARTS_LAB_ITEM]} current={PHYSICAL_ARTS_VOTES_ITEM.label} />
    <PhysicalArtsVoteSettings state={result} />
  </>}>
    <PageOutputTabs {...tabs} tabs={TABS} label="得票の内訳" onChange={setTab} format={detail}
      actions={!status && rowCount > 0 && !(skillTab && skills.selected) && <PhysicalArtsVoteImageButton
        title={detail && operator ? `${operator.operatorName}の${detail}` : tabLabel}
        parentLocation={location} rowCount={rowCount}
        conditions={[...result.imageConditions, population, ...viewConditions]}
        filenameConditions={skillTab ? [...viewConditions, ...result.imageConditions] : undefined}
        table={overall ? <OverallVoteTable votes={result.totals} /> : browser.imageTable}
        tableForPage={!overall && !operator ? browser.imageTableForPage : undefined}
        initialPage={skillTab ? skills.page : undefined} />}
    />
    <AnalysisTabPanel {...tabs} tab="overall">
      {feedback ?? <>
        <span>{population}</span>
        <div className="damage-two-table-wrap" role="region" aria-label="全体の優勢率" tabIndex={0}>
          <OverallVoteTable votes={result.totals} />
        </div>
      </>}
    </AnalysisTabPanel>
    <AnalysisTabPanel {...tabs} tab="operators">
      {feedback ?? <OperatorVoteBrowser browser={operators} />}
    </AnalysisTabPanel>
    <AnalysisTabPanel {...tabs} tab="skills">
      {feedback ?? <SkillVoteBrowser browser={skills} conditions={[...result.imageConditions,
        `出現回数 ${result.spawnCount.toLocaleString('ja-JP')}`]} />}
    </AnalysisTabPanel>
  </PageLayout>
}
