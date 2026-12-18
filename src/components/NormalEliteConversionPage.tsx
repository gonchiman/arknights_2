import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { openGraphExport, readGraphExportDraft } from '../lib/graphExportDraft'
import { initialPageDefaults } from '../lib/initialPageDefaults'
import { NORMAL_ELITE_CONVERSION_ITEM } from '../lib/navigation'
import {
  buildConversionReferences, conversionSelectionLabel, CONVERSION_LINES, CONVERSION_VERSION, CONVERSION_VIEWS,
  formatConversionNumber as fmt, formatConversionZ, getConversion, type ConversionEnemy, type ConversionReference,
  type ConversionSelection, type ConversionSeries,
} from '../lib/normalEliteConversion'
import { NORMAL_ELITE_AGGREGATION_VERSION } from '../lib/normalEliteStats'
import { normalEliteCountLabel, NORMAL_ELITE_UNITS } from '../lib/normalEliteStatsTable'
import { AnalysisTabPanel } from './AnalysisTabs'
import { ENEMY_AGGREGATION_SCOPE_LABELS } from './EnemyAggregationScopeSelector'
import { conversionFormula, conversionLineStyle, conversionTextColor, NormalEliteConversionChart, NormalEliteConversionLegend } from './NormalEliteConversionChart'
import { ConversionFormulas, ConversionResults } from './NormalEliteConversionSeries'
import { NormalEliteConversionTable } from './NormalEliteConversionTable'
import { NORMAL_ELITE_ADDRESS, NormalEliteSettings, useNormalEliteScope } from './NormalEliteSettings'
import { OpenImageOutputButton } from './OutputImageSaveButton'
import { PageLayout, PageOutputHeader, PageOutputTabs } from './PageLayout'
import { viewLabel } from './PageViewSwitch'
import './NormalEliteConversion.css'

const PAGE = 'normal-elite-conversion'
const TITLE = NORMAL_ELITE_CONVERSION_ITEM.label
const FORMULA = '換算式'
type Selection = Omit<ConversionSelection, 'enemy'> & {
  enemies: ConversionEnemy[]
  settingsOpen: boolean
  detailOpen: boolean
}

function restoreSelection(id?: string): Selection | undefined {
  const draft = id ? readGraphExportDraft(id) : null
  if (draft?.document.kind === PAGE && draft.returnView.tab === PAGE) {
    const { settingsOpen, detailOpen } = draft.returnView
    const { enemy, ...selection } = draft.document.selection
    return { ...selection, enemies: Array.isArray(enemy) ? enemy : [enemy], settingsOpen, detailOpen }
  }
}

function CalculationDetails({ reference }: { reference: ConversionReference }) {
  const { defenseMean, defenseSd, resistanceMean, resistanceSd } = reference
  const { slope, intercept } = getConversion(reference, 0)
  return <>
    <div><strong>防御力</strong><span>平均 {fmt(defenseMean)}</span><span>標準偏差 {fmt(defenseSd)}</span></div>
    <div><strong>術耐性</strong><span>平均 {fmt(resistanceMean)}</span><span>標準偏差 {fmt(resistanceSd)}</span></div>
    <div>傾き ≈ {fmt(defenseSd, 4)} ÷ {fmt(resistanceSd, 4)} ≈ {fmt(slope, 4)}</div>
    <div>切片 ≈ {fmt(defenseMean, 4)} − {fmt(slope, 4)} × {fmt(resistanceMean, 4)} ≈ {fmt(intercept)}</div>
  </>
}

function ConversionProbe({ series, resistance, detailOpen, change }: {
  series: ConversionSeries[]
  resistance: number
  detailOpen: boolean
  change: (next: Partial<Selection>) => void
}) {
  const single = series.length === 1 ? series[0] : null
  const point = single && getConversion(single.reference, resistance)
  const field = useId()
  const details = useId()
  const [draft, setDraft] = useState<string>()
  return <section className="conversion-formula" aria-label={FORMULA}>
    <PageOutputHeader band="section" segments={[FORMULA]}><h2>{FORMULA}</h2></PageOutputHeader>
    <div className="conversion-equation">
      {single ? <strong>{conversionFormula(single.reference)}</strong> : <ConversionFormulas series={series} />}
      <button type="button" className="button secondary" aria-expanded={detailOpen} aria-controls={details}
        onClick={() => change({ detailOpen: !detailOpen })}>{detailOpen ? '内訳を閉じる' : '計算の内訳'}</button>
    </div>
    <div id={details} hidden={!detailOpen}>
      <div className="conversion-series-details">
        {series.map(({ enemy, label, reference }) => <div key={enemy} className="conversion-details">
          {!single && <strong style={{ color: conversionTextColor(enemy) }}>{label}</strong>}
          <CalculationDetails reference={reference} />
        </div>)}
      </div>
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
      {point && single ? <div className="conversion-values" aria-live="polite" aria-atomic="true">
        <span>換算防御力 <strong style={{ color: conversionTextColor(single.enemy) }}>{fmt(point.defense)}</strong></span>
        <span>共通のZスコア <strong>{formatConversionZ(point.z)}</strong></span>
      </div> : <div className="conversion-readout" aria-live="polite" aria-atomic="true">
        <strong>換算防御力</strong>
        <ConversionResults series={series} resistance={resistance} />
      </div>}
    </div>
  </section>
}

export function ConversionLineChoices({ enemies, change, disabled, required }: {
  enemies: ConversionEnemy[]
  change: (enemies: ConversionEnemy[]) => void
  disabled?: boolean
  required?: boolean
}) {
  return <fieldset className="enemy-chart-visibility enemy-analysis-scope conversion-target" disabled={disabled}>
    <legend>表示する換算線</legend>
    <div>{CONVERSION_LINES.map(([value, label]) => {
      const { color, dash } = conversionLineStyle(value)
      const checked = enemies.includes(value)
      return <label key={value} className={checked ? 'active' : ''} style={{ color }}>
        <input type="checkbox" value={value} checked={checked} disabled={required && checked && enemies.length === 1}
          onChange={() => change(checked ? enemies.filter(key => key !== value) : [...enemies, value])} />
        <svg width="23" height="10" aria-hidden="true">
          <line x2="23" y1="5" y2="5" stroke="currentColor" strokeWidth="2.8" strokeDasharray={dash} />
        </svg>
        <span>{value === 'both' ? '通常敵＋エリート（合算）' : label}</span>
      </label>
    })}</div>
  </fieldset>
}

export default function NormalEliteConversionPage({ exportReturn }: { exportReturn?: string }) {
  const [initial] = useState(() => restoreSelection(exportReturn))
  const [selection, setSelection] = useState<Selection>(initial ?? {
    scope: 'main', unit: 'SPAWNS', ...initialPageDefaults.conversion, settingsOpen: false, detailOpen: false,
  })
  const { scope, unit, enemies, resistance, mode, settingsOpen, detailOpen } = selection
  const { population, status, disabled } = useNormalEliteScope(scope)
  const references = useMemo(() => population
    ? buildConversionReferences(population.rows, population.counts, unit) : {}, [population, unit])
  const series = useMemo(() => CONVERSION_LINES.flatMap(([enemy, label]) => {
    const reference = references[enemy]
    return reference && enemies.includes(enemy) ? [{ enemy, label, reference }] : []
  }), [references, enemies])
  const tabs = { idPrefix: useId(), activeTab: mode }
  const chart = mode === 'chart'
  const [exportFailed, setExportFailed] = useState(false)
  const exportButton = useRef<HTMLButtonElement>(null)
  const restoreFocus = useRef(!!initial)
  useEffect(() => {
    if (restoreFocus.current && exportButton.current) {
      exportButton.current.focus({ preventScroll: true })
      restoreFocus.current = false
    }
  }, [series, status])

  function change(next: Partial<Selection>) {
    setSelection(current => ({ ...current, ...next }))
    setExportFailed(false)
  }

  function openOutput() {
    if (!series.length || series.length !== enemies.length || status) return
    const first = series[0].enemy
    const enemy = series.length === 1 ? first : series.map(line => line.enemy)
    const otherReferences = { ...references }
    delete otherReferences[first]
    const aggregationVersion = NORMAL_ELITE_AGGREGATION_VERSION
    setExportFailed(false)
    try {
      openGraphExport({
        sourceLab: 'physical-arts',
        returnView: { tab: PAGE, aggregationVersion, settingsOpen, detailOpen },
        document: {
          kind: PAGE, title: TITLE, aggregationVersion, analysisVersion: CONVERSION_VERSION,
          selection: { scope, unit, enemy, resistance, mode }, reference: series[0].reference,
          otherReferences: series.length > 1 || Object.keys(references).length === CONVERSION_LINES.length
            ? otherReferences : undefined,
          conditions: [ENEMY_AGGREGATION_SCOPE_LABELS[scope], viewLabel(NORMAL_ELITE_UNITS, unit), conversionSelectionLabel(enemy)],
        },
      })
    } catch {
      setExportFailed(true)
    }
  }

  return <PageLayout page={PAGE} addressParents={NORMAL_ELITE_ADDRESS} className="normal-elite-stats"
    settings={<NormalEliteSettings title={TITLE} version={CONVERSION_VERSION} defaultsPage="conversion"
      selection={selection} change={change} disabled={disabled}>
      <ConversionLineChoices enemies={enemies} disabled={disabled} change={enemies => change({ enemies })} />
    </NormalEliteSettings>}>
    {status ?? (!enemies.length ? <p role="status">換算線を選択してください。</p>
      : series.length === enemies.length ? <>
      <ConversionProbe series={series} resistance={resistance} detailOpen={detailOpen} change={change} />
      <PageOutputTabs {...tabs} withBand tabs={CONVERSION_VIEWS} label="換算結果の表示形式" onChange={mode => change({ mode })}
        actions={<OpenImageOutputButton ref={exportButton} onClick={openOutput}
          label={chart ? 'グラフ出力へ' : '表の画像出力へ'} />} />
      {exportFailed && <p role="alert">換算結果をグラフ出力に引き継げませんでした。</p>}
      {CONVERSION_VIEWS.map(([tab]) => <AnalysisTabPanel key={tab} {...tabs} tab={tab}>
        {tab === mode && <>
          <div className="normal-elite-heading conversion-heading">
            <h2>同じZスコアになる防御力と術耐性</h2>
            {chart ? <NormalEliteConversionLegend series={series} /> : <span>術耐性 10刻み ＋ 入力値</span>}
          </div>
          {chart ? <NormalEliteConversionChart series={series} resistance={resistance} />
            : <NormalEliteConversionTable series={series} resistance={resistance} />}
          {series.map(({ enemy, label, reference: ref }) => {
            const point = getConversion(ref, resistance)
            return <div key={enemy} className="normal-elite-counts conversion-counts">
              <span><strong>{label}</strong>　{normalEliteCountLabel(ref.count, unit)}</span>
              <span><strong>術耐性 ＋1</strong>　防御力 ＋{fmt(point.slope)}</span>
              <span><strong>防御力 0</strong>　術耐性 {fmt(point.zero)}</span>
            </div>
          })}
        </>}
      </AnalysisTabPanel>)}
    </> : <p role="status">この条件ではZスコアを計算できません。</p>)}
  </PageLayout>
}
