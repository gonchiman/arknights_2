import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { openGraphExport, readGraphExportDraft } from '../lib/graphExportDraft'
import { NORMAL_ELITE_CONVERSION_ITEM } from '../lib/navigation'
import {
  buildConversionReference, buildOtherConversionReferences, CONVERSION_ENEMIES, CONVERSION_VERSION, CONVERSION_VIEWS,
  formatConversionNumber as fmt, formatConversionZ, getConversion, type ConversionReference, type ConversionSelection,
} from '../lib/normalEliteConversion'
import { NORMAL_ELITE_AGGREGATION_VERSION } from '../lib/normalEliteStats'
import { normalEliteCountLabel, NORMAL_ELITE_UNITS } from '../lib/normalEliteStatsTable'
import { AnalysisTabPanel } from './AnalysisTabs'
import { ENEMY_AGGREGATION_SCOPE_LABELS } from './EnemyAggregationScopeSelector'
import { conversionFormula, NormalEliteConversionChart, NormalEliteConversionLegend } from './NormalEliteConversionChart'
import { NormalEliteConversionTable } from './NormalEliteConversionTable'
import { NORMAL_ELITE_ADDRESS, NormalEliteSettings, useNormalEliteScope } from './NormalEliteSettings'
import { OpenImageOutputButton } from './OutputImageSaveButton'
import { PageLayout, PageOutputHeader, PageOutputTabs } from './PageLayout'
import { viewLabel } from './PageViewSwitch'
import './NormalEliteConversion.css'

const PAGE = 'normal-elite-conversion'
const TITLE = NORMAL_ELITE_CONVERSION_ITEM.label
const FORMULA = '換算式'
type Selection = ConversionSelection & { settingsOpen: boolean; detailOpen: boolean }

function restoreSelection(id?: string): Selection | undefined {
  const draft = id ? readGraphExportDraft(id) : null
  if (draft?.document.kind === PAGE && draft.returnView.tab === PAGE) {
    const { settingsOpen, detailOpen } = draft.returnView
    return { ...draft.document.selection, settingsOpen, detailOpen }
  }
}

function ConversionProbe({ reference, resistance, detailOpen, change }: {
  reference: ConversionReference
  resistance: number
  detailOpen: boolean
  change: (next: Partial<Selection>) => void
}) {
  const { defenseMean, defenseSd, resistanceMean, resistanceSd } = reference
  const { slope, intercept, defense, z } = getConversion(reference, resistance)
  const field = useId()
  const details = useId()
  const [draft, setDraft] = useState<string>()
  return <section className="conversion-formula" aria-label={FORMULA}>
    <PageOutputHeader band="section" segments={[FORMULA]}><h2>{FORMULA}</h2></PageOutputHeader>
    <div className="conversion-equation">
      <strong>{conversionFormula(reference)}</strong>
      <button type="button" className="button secondary" aria-expanded={detailOpen} aria-controls={details}
        onClick={() => change({ detailOpen: !detailOpen })}>{detailOpen ? '内訳を閉じる' : '計算の内訳'}</button>
    </div>
    <div id={details} hidden={!detailOpen} className="conversion-details">
      <div><strong>防御力</strong><span>平均 {fmt(defenseMean)}</span><span>標準偏差 {fmt(defenseSd)}</span></div>
      <div><strong>術耐性</strong><span>平均 {fmt(resistanceMean)}</span><span>標準偏差 {fmt(resistanceSd)}</span></div>
      <div>傾き ≈ {fmt(defenseSd, 4)} ÷ {fmt(resistanceSd, 4)} ≈ {fmt(slope, 4)}</div>
      <div>切片 ≈ {fmt(defenseMean, 4)} − {fmt(slope, 4)} × {fmt(resistanceMean, 4)} ≈ {fmt(intercept)}</div>
    </div>
    <div className="conversion-probe">
      <div className="conversion-input">
        <label htmlFor={field}>術耐性</label>
        <input id={field} type="number" inputMode="numeric" min={0} max={100} step={1} required
          value={draft ?? resistance} onChange={event => {
            const input = event.currentTarget
            setDraft(input.value)
            if (input.validity.valid) change({ resistance: input.valueAsNumber })
          }}
          onBlur={event => {
            const raw = event.currentTarget.valueAsNumber
            if (Number.isFinite(raw)) change({ resistance: Math.round(Math.max(0, Math.min(100, raw))) })
            setDraft(undefined)
          }}
          onKeyDown={event => { if (event.key === 'Enter') event.currentTarget.blur() }} />
        <input type="range" min={0} max={100} step={1} value={resistance} aria-label="術耐性を調整"
          onChange={event => { setDraft(undefined); change({ resistance: event.currentTarget.valueAsNumber }) }} />
      </div>
      <div className="conversion-values" aria-live="polite" aria-atomic="true">
        <span>換算防御力 <strong>{fmt(defense)}</strong></span>
        <span>共通のZスコア <strong>{formatConversionZ(z)}</strong></span>
      </div>
    </div>
  </section>
}

export default function NormalEliteConversionPage({ exportReturn }: { exportReturn?: string }) {
  const [initial] = useState(() => restoreSelection(exportReturn))
  const [selection, setSelection] = useState<Selection>(initial ?? {
    scope: 'main', unit: 'SPAWNS', enemy: 'all', resistance: 40, mode: 'chart', settingsOpen: false, detailOpen: false,
  })
  const { scope, unit, enemy, resistance, mode, settingsOpen, detailOpen } = selection
  const { population, status, disabled } = useNormalEliteScope(scope)
  const reference = useMemo(() => population
    ? buildConversionReference(population.rows, population.counts, unit, enemy) : null, [population, unit, enemy])
  const tabs = { idPrefix: useId(), activeTab: mode }
  const enemyName = useId()
  const enemyLabel = viewLabel(CONVERSION_ENEMIES, enemy)
  const chart = mode === 'chart'
  const [exportFailed, setExportFailed] = useState(false)
  const exportButton = useRef<HTMLButtonElement>(null)
  const restoreFocus = useRef(!!initial)
  useEffect(() => {
    if (restoreFocus.current && exportButton.current) {
      exportButton.current.focus({ preventScroll: true })
      restoreFocus.current = false
    }
  }, [reference, status])

  function change(next: Partial<Selection>) {
    setSelection(current => ({ ...current, ...next }))
    setExportFailed(false)
  }

  function openOutput() {
    if (!population || !reference || status) return
    const aggregationVersion = NORMAL_ELITE_AGGREGATION_VERSION
    setExportFailed(false)
    try {
      openGraphExport({
        sourceLab: 'physical-arts',
        returnView: { tab: PAGE, aggregationVersion, settingsOpen, detailOpen },
        document: {
          kind: PAGE, title: TITLE, aggregationVersion, analysisVersion: CONVERSION_VERSION,
          selection: { scope, unit, enemy, resistance, mode }, reference,
          otherReferences: buildOtherConversionReferences(population.rows, population.counts, unit, enemy),
          conditions: [ENEMY_AGGREGATION_SCOPE_LABELS[scope], viewLabel(NORMAL_ELITE_UNITS, unit), enemyLabel],
        },
      })
    } catch {
      setExportFailed(true)
    }
  }

  const point = reference && getConversion(reference, resistance)
  return <PageLayout page={PAGE} addressParents={NORMAL_ELITE_ADDRESS} className="normal-elite-stats"
    settings={<NormalEliteSettings title={TITLE} version={CONVERSION_VERSION} selection={selection} change={change} disabled={disabled}>
      <fieldset className="enemy-chart-visibility enemy-analysis-scope conversion-target" disabled={disabled}>
        <legend>対象</legend>
        <div>{CONVERSION_ENEMIES.map(([value, label]) =>
          <label key={value} className={value === enemy ? 'active' : ''}>
            <input name={enemyName} type="radio" value={value} checked={value === enemy} onChange={() => change({ enemy: value })} />
            <span>{label}</span>
          </label>)}</div>
      </fieldset>
    </NormalEliteSettings>}>
    {status ?? (reference && point ? <>
      <ConversionProbe reference={reference} resistance={resistance} detailOpen={detailOpen} change={change} />
      <PageOutputTabs {...tabs} withBand tabs={CONVERSION_VIEWS} label="換算結果の表示形式" onChange={mode => change({ mode })}
        actions={<OpenImageOutputButton ref={exportButton} onClick={openOutput}
          label={chart ? 'グラフ出力へ' : '表の画像出力へ'} />} />
      {exportFailed && <p role="alert">換算結果をグラフ出力に引き継げませんでした。</p>}
      {CONVERSION_VIEWS.map(([tab]) => <AnalysisTabPanel key={tab} {...tabs} tab={tab}>
        {tab === mode && <>
          <div className="normal-elite-heading conversion-heading">
            <h2>同じZスコアになる防御力と術耐性</h2>
            {chart ? <NormalEliteConversionLegend /> : <span>術耐性 10刻み ＋ 入力値</span>}
          </div>
          {chart ? <NormalEliteConversionChart reference={reference} resistance={resistance} />
            : <NormalEliteConversionTable reference={reference} resistance={resistance} />}
          <div className="normal-elite-counts conversion-counts">
            <span><strong>{enemyLabel}</strong>　{normalEliteCountLabel(reference.count, unit)}</span>
            <span><strong>術耐性 ＋1</strong>　防御力 ＋{fmt(point.slope)}</span>
            <span><strong>防御力 0</strong>　術耐性 {fmt(point.zero)}</span>
          </div>
        </>}
      </AnalysisTabPanel>)}
    </> : <p role="status">この条件ではZスコアを計算できません。</p>)}
  </PageLayout>
}
