import { useEffect, useRef, useState } from 'react'
import archivedTotals from '../data/physicalArtsEnemyDamageTotalsV1.json'
import { DAMAGE_THREE_OUTPUT_KIND_LABELS } from '../lib/damageCalculatorThreeComparison'
import { openGraphExport, readGraphExportDraft, type EnemyDamageTotalsTableImageSource } from '../lib/graphExportDraft'
import { HOME_LINK, PHYSICAL_ARTS_ENEMY_DAMAGE_TOTALS_ITEM, PHYSICAL_ARTS_LAB_ITEM } from '../lib/navigation'
import { getProfessionLabel } from '../lib/operatorFilters'
import { getPhysicalArtsEnemyDamageUnitLabel } from '../lib/physicalArtsEnemyDamage'
import { getEnemyDamageTotalsOperatorStages } from '../lib/physicalArtsEnemyDamageOperatorSummary'
import type {
  EnemyDamageTotalsArchive, EnemyDamageTotalsOperator, EnemyDamageTotalsSkill, EnemyDamageTotalsStage,
} from '../lib/physicalArtsEnemyDamageTotals'
import { PHYSICAL_ARTS_ENEMY_DAMAGE_TOTALS_V2 } from '../lib/physicalArtsEnemyDamageTotalsV2'
import { AnalysisTabPanel } from './AnalysisTabs'
import { DamageChoiceButtons } from './DamageChoiceButtons'
import { GoldenglowDetailModal } from './GoldenglowDetailModal'
import { OpenImageOutputButton } from './OutputImageSaveButton'
import { PageBreadcrumbs } from './PageBreadcrumbs'
import { PageLayout, PageOutputHeader, PageOutputTabs } from './PageLayout'
import { PhysicalArtsEnemyDamageOperatorPicker } from './PhysicalArtsEnemyDamageOperatorPicker'
import {
  EnemyDamageTotalsOperatorList, EnemyDamageTotalsStageTable, getEnemyDamageTotalsDetailImage,
  getEnemyDamageTotalsListImage, useEnemyDamageTotalsOperatorList,
} from './PhysicalArtsEnemyDamageTotalsOperators'
import { PhysicalArtsEnemyDamageTotalsResult } from './PhysicalArtsEnemyDamageTotalsResult'

const archive = archivedTotals as EnemyDamageTotalsArchive
const PAGE_TITLE = PHYSICAL_ARTS_ENEMY_DAMAGE_TOTALS_ITEM.label
const CONDITIONS = '比較条件'
const RESULT = '合計ダメージ'
const OPERATOR_LIST = 'オペレーター別'
const INDIVIDUAL = '個別比較'
const TABS = [['operators', OPERATOR_LIST], ['individual', INDIVIDUAL]] as const
const TAB_PREFIX = 'physical-arts-enemy-damage-totals'
type Tab = typeof TABS[number][0]
const PARENTS = [HOME_LINK, PHYSICAL_ARTS_LAB_ITEM]
const ADDRESS_PARENTS = PARENTS.map(parent => parent.label)
const CONDITION_ADDRESS = [...ADDRESS_PARENTS, PAGE_TITLE, INDIVIDUAL, CONDITIONS]
const DETAIL_ADDRESS = [...ADDRESS_PARENTS, PAGE_TITLE, OPERATOR_LIST]
const SCOPE = 'メインストーリー'
const EFFECTS = '属性限定効果を除外'
const EDITION = `分析版 ${archive.version} · 敵集計 ${archive.aggregationVersion}`
const LIST_EDITION = `分析版 ${PHYSICAL_ARTS_ENEMY_DAMAGE_TOTALS_V2.version}`
const LIST_CONDITIONS = [SCOPE, `敵集計 ${archive.aggregationVersion}`, LIST_EDITION,
  EFFECTS, `有効出現回数 ${archive.spawnCount.toLocaleString('ja-JP')}`]

interface Selection {
  operator: EnemyDamageTotalsOperator
  skill: EnemyDamageTotalsSkill
  stage: EnemyDamageTotalsStage
}

const selections = archive.operators.flatMap(operator => operator.skills.flatMap(skill =>
  skill.stages.map(stage => ({ operator, skill, stage }))))
const selectionsByEntry = new Map(selections.map(selection => [selection.stage.key, selection]))
const appellations = new Map(archive.operators.flatMap(operator =>
  operator.appellation ? [[operator.operatorId, operator.appellation] as const] : []))
const defaultSelection = selections.find(selection =>
  selection.operator.operatorId === 'char_180_amgoat' && selection.skill.index === 1) ?? selections[0]

function skillLabel(skill: EnemyDamageTotalsSkill) {
  return `S${skill.index} ${skill.name}`
}

export default function PhysicalArtsEnemyDamageTotalsPage({ exportReturn }: { exportReturn?: string }) {
  const [restoredView] = useState(() => {
    const draft = exportReturn ? readGraphExportDraft(exportReturn) : null
    const view = draft?.returnView
    if (view?.tab === 'enemy-damage-totals' && view.aggregationVersion === archive.aggregationVersion
      && selectionsByEntry.has(view.entryId)) return view
    return undefined
  })
  const [selection, setSelection] = useState<Selection | undefined>(() =>
    restoredView ? selectionsByEntry.get(restoredView.entryId) : defaultSelection)
  const [activeTab, setTab] = useState<Tab>(restoredView?.activeTab ?? (restoredView ? 'individual' : 'operators'))
  const [pickerOpen, setPickerOpen] = useState(false)
  const [exportFailed, setExportFailed] = useState(false)
  const browser = useEnemyDamageTotalsOperatorList(archive, restoredView?.listState)
  const [detailId, setDetailId] = useState(restoredView?.listState?.operatorId)
  const [restoreDetailFocus, setRestoreDetailFocus] = useState(!!restoredView?.listState?.operatorId)
  const table = useRef<HTMLDivElement>(null)
  const tableScroll = useRef(restoredView?.listState?.scrollLeft ?? 0)
  const listExportButton = useRef<HTMLButtonElement>(null)
  const individualExportButton = useRef<HTMLButtonElement>(null)
  const detailExportButton = useRef<HTMLButtonElement>(null)
  const { operator, skill, stage } = selection ?? {}
  const unitLabel = stage ? `敵1体への${stage.unitLabel}${stage.isExpectedValue ? '（期待値）' : ''}` : undefined
  const detail = activeTab === 'operators' && browser.rows.find(row => row.operator.operatorId === detailId)?.operator
  const detailRows = detail ? getEnemyDamageTotalsOperatorStages(detail, browser.kind) : []
  const detailTitle = detail ? detail.operatorName + 'のスキル・段階別内訳' : ''
  const outputKindLabel = DAMAGE_THREE_OUTPUT_KIND_LABELS[browser.kind]
  const listUnit = getPhysicalArtsEnemyDamageUnitLabel(browser.kind)
  const tabs = { activeTab, idPrefix: TAB_PREFIX }

  useEffect(() => {
    if (activeTab === 'operators' && table.current) table.current.scrollLeft = tableScroll.current
  }, [activeTab])

  useEffect(() => {
    if (!restoredView) return
    const frame = requestAnimationFrame(() => {
      window.scrollTo({ top: restoredView.scrollY, behavior: 'instant' })
      if ((restoredView.activeTab ?? 'individual') === 'individual') {
        individualExportButton.current?.focus({ preventScroll: true })
      } else if (!detailExportButton.current) {
        listExportButton.current?.focus({ preventScroll: true })
      }
    })
    return () => cancelAnimationFrame(frame)
  }, [restoredView])

  function changeTab(tab: Tab) {
    if (tab === activeTab) return
    if (activeTab === 'operators') tableScroll.current = Math.max(0, table.current?.scrollLeft ?? 0)
    setTab(tab)
    setExportFailed(false)
  }

  function closeDetail() {
    const trigger = detail ? table.current?.querySelector<HTMLButtonElement>(
      `[data-damage-totals-operator="${CSS.escape(detail.operatorId)}"]`) : null
    setDetailId(undefined)
    setRestoreDetailFocus(false)
    setExportFailed(false)
    requestAnimationFrame(() => trigger?.focus({ preventScroll: true }))
  }

  function openIndividual(entryId: string) {
    setDetailId(undefined)
    setRestoreDetailFocus(false)
    selectEntry(entryId)
    changeTab('individual')
    requestAnimationFrame(() => document.getElementById(`${TAB_PREFIX}-tab-individual`)?.focus())
  }

  function selectEntry(entryId: string) {
    const next = selectionsByEntry.get(entryId)
    if (!next) return
    setSelection(next)
    setExportFailed(false)
  }

  function selectOperator(operatorId: string) {
    const first = archive.operators.find(candidate => candidate.operatorId === operatorId)?.skills[0]?.stages[0]
    if (first && operatorId !== operator?.operatorId) selectEntry(first.key)
    setPickerOpen(false)
  }

  function openIndividualOutput() {
    if (!operator || !skill || !stage || !unitLabel) return
    setExportFailed(false)
    try {
      openGraphExport({
        sourceLab: 'physical-arts',
        document: {
          kind: 'enemy-damage-totals',
          title: `${operator.operatorName} ${skillLabel(skill)}｜物理・術の合計ダメージ`,
          conditions: [SCOPE, stage.label],
          footerConditions: [EDITION, EFFECTS],
          aggregationVersion: archive.aggregationVersion,
          entryId: stage.key,
          unitLabel,
          result: { physical: stage.physical, arts: stage.arts, votes: stage.votes },
        },
        returnView: {
          tab: 'enemy-damage-totals',
          activeTab: 'individual',
          aggregationVersion: archive.aggregationVersion,
          entryId: stage.key,
          scrollY: Math.max(0, window.scrollY),
          listState: browser.getState(tableScroll.current),
        },
      })
    } catch {
      setExportFailed(true)
    }
  }

  function openTableOutput(imageTable: EnemyDamageTotalsTableImageSource, detailOperatorId?: string) {
    if (!stage || !imageTable.rows.length) return
    const { query, profession, rarity } = browser.filters
    const filters = [
      ...(query.trim() ? [`検索「${query.trim()}」`] : []),
      ...(profession !== 'ALL' ? [`職業 ${getProfessionLabel(profession)}`] : []),
      ...(rarity !== 'ALL' ? [`レアリティ ★${rarity}`] : []),
    ]
    setExportFailed(false)
    try {
      openGraphExport({
        sourceLab: 'physical-arts',
        document: {
          kind: 'enemy-damage-totals-table',
          title: detailOperatorId ? detailTitle : 'オペレーター別の物理・術の合計ダメージ',
          aggregationVersion: archive.aggregationVersion,
          conditions: [SCOPE, outputKindLabel, listUnit],
          footerConditions: [...LIST_CONDITIONS.slice(1), ...(!detailOperatorId ? filters : [])],
          table: imageTable,
        },
        returnView: {
          tab: 'enemy-damage-totals',
          activeTab: 'operators',
          aggregationVersion: archive.aggregationVersion,
          entryId: stage.key,
          scrollY: Math.max(0, window.scrollY),
          listState: browser.getState(Math.max(0, table.current?.scrollLeft ?? 0), detailOperatorId),
        },
      })
    } catch {
      setExportFailed(true)
    }
  }

  const exportFeedback = exportFailed &&
    <p role="alert">集計結果をグラフ出力に引き継げませんでした。</p>

  return <PageLayout page="physical-arts-enemy-damage-totals" addressParents={ADDRESS_PARENTS}
    settings={<PageOutputHeader band="breadcrumb"><PageBreadcrumbs parents={PARENTS} current={PAGE_TITLE} /></PageOutputHeader>}>
    <PageOutputTabs {...tabs} tabs={TABS} label="合計ダメージの比較" withBand onChange={changeTab}
      actions={activeTab === 'operators' && browser.rows.length > 0 &&
        <OpenImageOutputButton label="グラフ出力へ" ref={listExportButton}
          onClick={() => openTableOutput(getEnemyDamageTotalsListImage(browser.rows, browser.imageRangeLabel))} />} />
    <AnalysisTabPanel {...tabs} tab="operators">
      {!detail && exportFeedback}
      <EnemyDamageTotalsOperatorList browser={browser} tabLabel={OPERATOR_LIST}
        conditions={LIST_CONDITIONS.join(' · ')} tableRef={table}
        onSelect={operatorId => { setExportFailed(false); setDetailId(operatorId) }} />
    </AnalysisTabPanel>
    <AnalysisTabPanel {...tabs} tab="individual">
      <section className="physical-arts-damage-section" aria-label={CONDITIONS}>
        <PageOutputHeader band="section" segments={[INDIVIDUAL, CONDITIONS]}><h2>{CONDITIONS}</h2></PageOutputHeader>
        <div className="physical-arts-damage-totals-conditions">
          <div className="physical-arts-damage-totals-operator" role="group" aria-label="オペレーター">
            <span className="physical-arts-damage-meta">オペレーター</span>
            <button type="button" className="button secondary" aria-haspopup="dialog"
              disabled={!archive.operators.length} onClick={() => setPickerOpen(true)}>
              {operator?.operatorName ?? 'オペレーターを選択'}
            </button>
          </div>
          {operator && <div className="physical-arts-damage-totals-choices">
            <DamageChoiceButtons title="スキル" selectedId={skill?.key}
              options={operator.skills.map(candidate => ({ id: candidate.key, label: skillLabel(candidate) }))}
              onSelect={key => {
                if (key === skill?.key) return
                const first = operator.skills.find(candidate => candidate.key === key)?.stages[0]
                if (first) selectEntry(first.key)
              }} />
            {skill && skill.stages.length > 1 && <DamageChoiceButtons title="段階" selectedId={stage?.key}
              options={skill.stages.map(candidate => ({ id: candidate.key, label: candidate.label }))}
              onSelect={selectEntry} />}
          </div>}
        </div>
        <p className="physical-arts-damage-meta">{SCOPE} · {EDITION} · {EFFECTS}</p>
      </section>
      <section className="physical-arts-damage-section" aria-label={RESULT}>
        <PageOutputHeader band="section" segments={[INDIVIDUAL, RESULT]} actions={stage &&
          <OpenImageOutputButton label="グラフ出力へ" onClick={openIndividualOutput} ref={individualExportButton} />}>
          <h2>{RESULT}</h2>
        </PageOutputHeader>
        {stage && unitLabel ? <PhysicalArtsEnemyDamageTotalsResult result={stage} unitLabel={unitLabel} stageLabel={stage.label} />
          : <p role="status">比較できるスキルがありません。</p>}
        {exportFeedback}
      </section>
    </AnalysisTabPanel>
    {detail && <GoldenglowDetailModal title={detailTitle} closeLabel="詳細を閉じる" onClose={closeDetail}
      className="physical-arts-damage-totals-detail" parentLocation={DETAIL_ADDRESS}
      initialFocusRef={restoreDetailFocus ? detailExportButton : undefined}
      actions={<OpenImageOutputButton label="グラフ出力へ" ref={detailExportButton}
        onClick={() => openTableOutput(getEnemyDamageTotalsDetailImage(detailRows), detail.operatorId)} />}>
      {exportFeedback}
      <p className="physical-arts-damage-meta">{outputKindLabel} · {listUnit}</p>
      <EnemyDamageTotalsStageTable rows={detailRows} onSelect={openIndividual} />
    </GoldenglowDetailModal>}
    {pickerOpen && <PhysicalArtsEnemyDamageOperatorPicker operators={archive.operators} operatorAppellations={appellations}
      selectedOperatorId={operator?.operatorId} parentLocation={CONDITION_ADDRESS}
      onSelect={selectOperator} onClose={() => setPickerOpen(false)} />}
  </PageLayout>
}
