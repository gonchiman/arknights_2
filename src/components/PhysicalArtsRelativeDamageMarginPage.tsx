import { useEffect, useMemo, useRef, useState } from 'react'
import archive from '../data/physicalArtsRelativeDamageV2.json'
import { openGraphExport, readGraphExportDraft } from '../lib/graphExportDraft'
import { HOME_LINK, PHYSICAL_ARTS_LAB_ITEM, PHYSICAL_ARTS_RELATIVE_DAMAGE_MARGIN_ITEM } from '../lib/navigation'
import type { RelativeDamageMarginResult } from '../lib/physicalArtsRelativeDamageMargin'
import {
  getRelativeDamageOutputLabel, isRelativeDamageOutputSelection, RELATIVE_DAMAGE_OUTPUT_OPTIONS, type RelativeDamageOutputSelection,
} from '../lib/physicalArtsRelativeDamageOutput'
import { VOTE_NUMBER } from './DamageThreeOperatorVoteTables'
import { OpenImageOutputButton } from './OutputImageSaveButton'
import { PageBreadcrumbs } from './PageBreadcrumbs'
import { PageLayout, PageOutputHeader } from './PageLayout'
import { PhysicalArtsEnemyDamageOperatorPicker, type PhysicalArtsOperatorPickerRow } from './PhysicalArtsEnemyDamageOperatorPicker'
import { RelativeDamageMarginPlot, RelativeDamageMarginTable } from './PhysicalArtsRelativeDamageMarginResult'
import './EnemyAggregationSelector.css'

const PARENTS = [HOME_LINK, PHYSICAL_ARTS_LAB_ITEM]
const ADDRESS_PARENTS = PARENTS.map(parent => parent.label)
const PAGE_TITLE = PHYSICAL_ARTS_RELATIVE_DAMAGE_MARGIN_ITEM.label
const CONDITIONS = '共通条件'
const CONDITIONS_ADDRESS = [...ADDRESS_PARENTS, PAGE_TITLE, CONDITIONS]
const DISTRIBUTION = 'ダメージ差の分布'
const STATISTICS = '差の統計'
const ALL_OPERATORS = 'すべてのオペレーター'
const ANALYSIS_VERSION = 'v3'
const ARCHIVE_CONDITIONS = [
  'メインストーリー', `敵集計 ${archive.aggregationVersion}`, 'スキル単位', '属性限定効果を除外', `分析版 ${ANALYSIS_VERSION}`,
]

interface ArchivedOperator extends PhysicalArtsOperatorPickerRow {
  appellation?: string
  results: Partial<Record<RelativeDamageOutputSelection, RelativeDamageMarginResult>>
}

export default function PhysicalArtsRelativeDamageMarginPage({ exportReturn }: { exportReturn?: string }) {
  const [initial] = useState(() => {
    const draft = exportReturn ? readGraphExportDraft(exportReturn) : null
    if (draft?.document.kind !== 'relative-damage-margin' || draft.returnView.tab !== 'relative-damage-margin'
      || draft.returnView.aggregationVersion !== archive.aggregationVersion) return undefined
    return { view: draft.returnView, operator: draft.document.operator }
  })
  const [outputKind, setOutputKind] = useState<RelativeDamageOutputSelection>(initial?.view.outputKind ?? 'NORMAL')
  const [operatorId, setOperatorId] = useState(initial?.view.operatorId)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [operators, setOperators] = useState<readonly ArchivedOperator[]>()
  const [operatorLoadFailed, setOperatorLoadFailed] = useState(false)
  const [operatorLoadAttempt, setOperatorLoadAttempt] = useState(0)
  const [exportFailed, setExportFailed] = useState(false)
  const exportButton = useRef<HTMLButtonElement>(null)
  const operatorButton = useRef<HTMLButtonElement>(null)
  const restore = useRef(initial?.view)
  const needsOperators = pickerOpen || operatorId !== undefined
  const operatorLoading = needsOperators && !operators && !operatorLoadFailed
  const operator = operators?.find(candidate => candidate.operatorId === operatorId)
  const operatorName = operator?.operatorName ?? (initial?.operator?.id === operatorId ? initial?.operator?.name : undefined)
  const result = operatorId === undefined ? archive.results[outputKind] : operator?.results[outputKind]
  const hasResult = !!result?.totalVotes
  const sampleCount = hasResult ? `${VOTE_NUMBER.format(result.skillCount)}スキル` : undefined
  const operatorAppellations = useMemo(() => new Map(operators?.flatMap(candidate =>
    candidate.appellation ? [[candidate.operatorId, candidate.appellation]] : [],
  )), [operators])

  useEffect(() => {
    if (!needsOperators || operators) return
    let active = true
    void import('../data/physicalArtsRelativeDamageV3.json').then(({ default: data }) => {
      if (data.version !== ANALYSIS_VERSION || data.aggregationVersion !== archive.aggregationVersion) {
        throw new Error('オペレーター別の集計データの版が一致しません。')
      }
      if (active) setOperators(data.operators as readonly ArchivedOperator[])
    }).catch(() => {
      if (active) setOperatorLoadFailed(true)
    })
    return () => { active = false }
  }, [needsOperators, operators, operatorLoadAttempt])

  useEffect(() => {
    const saved = restore.current
    if (!saved || operatorLoading) return
    const frame = requestAnimationFrame(() => {
      restore.current = undefined
      window.scrollTo({ top: saved.scrollY, behavior: 'instant' })
      const focusTarget = exportButton.current ?? operatorButton.current
      focusTarget?.focus({ preventScroll: true })
    })
    return () => cancelAnimationFrame(frame)
  }, [operatorLoading])

  function retryOperatorData() {
    setOperatorLoadFailed(false)
    setOperatorLoadAttempt(attempt => attempt + 1)
  }

  function changeOperator(id?: string) {
    setOperatorId(id)
    setExportFailed(false)
    setPickerOpen(false)
  }

  function openOutput() {
    if (!hasResult || !sampleCount) return
    setExportFailed(false)
    try {
      openGraphExport({
        sourceLab: 'physical-arts',
        document: {
          kind: 'relative-damage-margin', title: PAGE_TITLE, outputKind, result,
          ...(operator && { operator: { id: operator.operatorId, name: operator.operatorName } }),
          conditions: [
            ...ARCHIVE_CONDITIONS, getRelativeDamageOutputLabel(outputKind),
            `出現回数 ${VOTE_NUMBER.format(archive.spawnCount)}`, sampleCount,
          ],
        },
        returnView: {
          tab: 'relative-damage-margin', aggregationVersion: archive.aggregationVersion, outputKind, scrollY: window.scrollY,
          ...(operator && { operatorId: operator.operatorId }),
        },
      })
    } catch {
      setExportFailed(true)
    }
  }

  return <PageLayout page="physical-arts-relative-damage-margin" addressParents={ADDRESS_PARENTS}
    settings={<>
      <PageOutputHeader band="breadcrumb"><PageBreadcrumbs parents={PARENTS} current={PAGE_TITLE} /></PageOutputHeader>
      <section className="relative-damage-margin-section" aria-label={CONDITIONS}>
        <PageOutputHeader band="section" segments={[CONDITIONS]}><h2>{CONDITIONS}</h2></PageOutputHeader>
        <div className="relative-damage-margin-conditions">
          <label className="enemy-aggregation-selector">
            <span>出力型</span>
            <select value={outputKind} onChange={event => {
              const next = event.target.value
              if (!isRelativeDamageOutputSelection(next)) return
              setOutputKind(next)
              setExportFailed(false)
            }}>
              {RELATIVE_DAMAGE_OUTPUT_OPTIONS.map(kind => <option key={kind} value={kind}>{getRelativeDamageOutputLabel(kind)}</option>)}
            </select>
          </label>
          <div className="relative-damage-margin-operator" role="group" aria-label="オペレーター">
            <span>オペレーター</span>
            <div className="relative-damage-margin-operator-actions">
              <button type="button" className="button secondary" aria-haspopup="dialog" ref={operatorButton} onClick={() => {
                if (operatorLoadFailed) retryOperatorData()
                setPickerOpen(true)
              }}>{operatorName ?? ALL_OPERATORS}</button>
              {operatorId !== undefined && <button type="button" className="button secondary" onClick={() => {
                changeOperator()
                operatorButton.current?.focus({ preventScroll: true })
              }}>すべてに戻す</button>}
            </div>
          </div>
          <p className="relative-damage-margin-meta">{[...ARCHIVE_CONDITIONS, ...(sampleCount ? [sampleCount] : [])].join(' · ')}</p>
        </div>
        {operatorLoading && <p className="relative-damage-margin-meta" role="status">オペレーター別の集計を読み込んでいます…</p>}
        {needsOperators && operatorLoadFailed && <div className="enemy-aggregation-status" role="alert">
          <span>オペレーター別の集計を読み込めませんでした。</span>
          <button type="button" className="button secondary" onClick={retryOperatorData}>再読み込み</button>
        </div>}
      </section>
    </>}>
    <section className="relative-damage-margin-section" aria-label={DISTRIBUTION}>
      <PageOutputHeader band="section" segments={[DISTRIBUTION]} actions={hasResult &&
        <OpenImageOutputButton label="グラフ出力へ" onClick={openOutput} ref={exportButton} />}>
        <h2>{DISTRIBUTION}</h2>
      </PageOutputHeader>
      {hasResult ? <RelativeDamageMarginPlot result={result} outputKind={outputKind} operatorName={operatorName} />
        : !operatorLoading && !operatorLoadFailed && <p role="status">
          {operatorId !== undefined && !operator ? '選択したオペレーターの集計データがありません。'
            : '選択した出力型に対象スキルがありません。'}
        </p>}
      {exportFailed && <p role="alert">集計結果をグラフ出力に引き継げませんでした。</p>}
    </section>
    {hasResult && <section className="relative-damage-margin-section" aria-label={STATISTICS}>
      <PageOutputHeader band="section" segments={[STATISTICS]}><h2>{STATISTICS}</h2></PageOutputHeader>
      <RelativeDamageMarginTable result={result} operatorName={operatorName} />
    </section>}
    {pickerOpen && operators && <PhysicalArtsEnemyDamageOperatorPicker operators={operators} operatorAppellations={operatorAppellations}
      selectedOperatorId={operatorId} parentLocation={CONDITIONS_ADDRESS} onSelect={changeOperator} onClose={() => setPickerOpen(false)} />}
  </PageLayout>
}
