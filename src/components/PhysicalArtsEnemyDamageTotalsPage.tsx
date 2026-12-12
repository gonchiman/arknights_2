import { useEffect, useRef, useState } from 'react'
import archivedTotals from '../data/physicalArtsEnemyDamageTotalsV1.json'
import { openGraphExport, readGraphExportDraft } from '../lib/graphExportDraft'
import { HOME_LINK, PHYSICAL_ARTS_ENEMY_DAMAGE_TOTALS_ITEM, PHYSICAL_ARTS_LAB_ITEM } from '../lib/navigation'
import type {
  EnemyDamageTotalsArchive, EnemyDamageTotalsOperator, EnemyDamageTotalsSkill, EnemyDamageTotalsStage,
} from '../lib/physicalArtsEnemyDamageTotals'
import { DamageChoiceButtons } from './DamageChoiceButtons'
import { OpenImageOutputButton } from './OutputImageSaveButton'
import { PageBreadcrumbs } from './PageBreadcrumbs'
import { PageLayout, PageOutputHeader } from './PageLayout'
import { PhysicalArtsEnemyDamageOperatorPicker } from './PhysicalArtsEnemyDamageOperatorPicker'
import { PhysicalArtsEnemyDamageTotalsResult } from './PhysicalArtsEnemyDamageTotalsResult'

const archive = archivedTotals as EnemyDamageTotalsArchive
const PAGE_TITLE = PHYSICAL_ARTS_ENEMY_DAMAGE_TOTALS_ITEM.label
const CONDITIONS = '比較条件'
const RESULT = '合計ダメージ'
const PARENTS = [HOME_LINK, PHYSICAL_ARTS_LAB_ITEM]
const ADDRESS_PARENTS = PARENTS.map(parent => parent.label)
const CONDITION_ADDRESS = [...ADDRESS_PARENTS, PAGE_TITLE, CONDITIONS]
const SCOPE = 'メインストーリー'
const EFFECTS = '属性限定効果を除外'
const EDITION = `分析版 ${archive.version} · 敵集計 ${archive.aggregationVersion}`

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
  const [pickerOpen, setPickerOpen] = useState(false)
  const [exportFailed, setExportFailed] = useState(false)
  const exportButton = useRef<HTMLButtonElement>(null)
  const restore = useRef(restoredView)
  const { operator, skill, stage } = selection ?? {}
  const unitLabel = stage ? `敵1体への${stage.unitLabel}${stage.isExpectedValue ? '（期待値）' : ''}` : undefined

  useEffect(() => {
    const view = restore.current
    if (!view) return
    const frame = requestAnimationFrame(() => {
      restore.current = undefined
      window.scrollTo({ top: view.scrollY, behavior: 'instant' })
      exportButton.current?.focus({ preventScroll: true })
    })
    return () => cancelAnimationFrame(frame)
  }, [])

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

  function openOutput() {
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
          aggregationVersion: archive.aggregationVersion,
          entryId: stage.key,
          scrollY: window.scrollY,
        },
      })
    } catch {
      setExportFailed(true)
    }
  }

  return <PageLayout page="physical-arts-enemy-damage-totals" addressParents={ADDRESS_PARENTS}
    settings={<>
      <PageOutputHeader band="breadcrumb"><PageBreadcrumbs parents={PARENTS} current={PAGE_TITLE} /></PageOutputHeader>
      <section className="physical-arts-damage-section" aria-label={CONDITIONS}>
        <PageOutputHeader band="section" segments={[CONDITIONS]}><h2>{CONDITIONS}</h2></PageOutputHeader>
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
    </>}>
    <section className="physical-arts-damage-section" aria-label={RESULT}>
      <PageOutputHeader band="section" segments={[RESULT]} actions={stage &&
        <OpenImageOutputButton label="グラフ出力へ" onClick={openOutput} ref={exportButton} />}>
        <h2>{RESULT}</h2>
      </PageOutputHeader>
      {stage && unitLabel ? <PhysicalArtsEnemyDamageTotalsResult result={stage} unitLabel={unitLabel} stageLabel={stage.label} />
        : <p role="status">比較できるスキルがありません。</p>}
      {exportFailed && <p role="alert">集計結果をグラフ出力に引き継げませんでした。</p>}
    </section>
    {pickerOpen && <PhysicalArtsEnemyDamageOperatorPicker operators={archive.operators} operatorAppellations={appellations}
      selectedOperatorId={operator?.operatorId} parentLocation={CONDITION_ADDRESS}
      onSelect={selectOperator} onClose={() => setPickerOpen(false)} />}
  </PageLayout>
}
