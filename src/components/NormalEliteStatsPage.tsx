import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { getEnemyMainStoryScope } from '../lib/enemyAggregationData'
import { openGraphExport, readGraphExportDraft } from '../lib/graphExportDraft'
import { normalEliteBoxCounts, normalEliteBoxSeries } from '../lib/normalEliteBoxplot'
import { LAB_PATHS, NORMAL_ELITE_STATS_ITEM } from '../lib/navigation'
import {
  buildNormalEliteStats, NORMAL_ELITE_AGGREGATION_VERSION, NORMAL_ELITE_METRICS, NORMAL_ELITE_STATS_VERSION,
} from '../lib/normalEliteStats'
import {
  buildNormalEliteStatsTable, DEFAULT_NORMAL_ELITE_SELECTION, normalEliteCountLabel,
  NORMAL_ELITE_RANGES, NORMAL_ELITE_UNITS, NORMAL_ELITE_VIEWS, type NormalEliteStatsSelection,
} from '../lib/normalEliteStatsTable'
import { useEnemyAggregation } from '../lib/useEnemyAggregation'
import { AnalysisTabPanel } from './AnalysisTabs'
import { NormalEliteBoxplot, NormalEliteBoxplotLegend } from './NormalEliteBoxplot'
import { usePlotWidth } from './usePlotWidth'
import { EnemyAggregationScopeSelector, ENEMY_MAIN_STORY_LABEL } from './EnemyAggregationScopeSelector'
import { EnemyAggregationStatus } from './EnemyAggregationSelector'
import { OpenImageOutputButton } from './OutputImageSaveButton'
import { PageBreadcrumbs } from './PageBreadcrumbs'
import { PageLayout, PageOutputHeader, PageOutputTabs } from './PageLayout'
import { PageViewSwitch, viewLabel } from './PageViewSwitch'
import './DamageCalculatorTwo.css'
import './EnemyAnalysis.css'
import './NormalEliteStatsPage.css'

const PARENTS = LAB_PATHS['normal-elite-lab']
const ADDRESS_PARENTS = PARENTS.map(parent => parent.label)
const SETTINGS = '設定'
const COHORT = '防御力・術耐性がともに有効な敵'
const AGGREGATION = `集計版 ${NORMAL_ELITE_AGGREGATION_VERSION}`
const ANALYSIS = `分析版 ${NORMAL_ELITE_STATS_VERSION}`
const METRIC_VIEWS = NORMAL_ELITE_METRICS.map(({ key, label }) => [key, label] as const)

function restoredSelection(id?: string): NormalEliteStatsSelection | undefined {
  const view = id ? readGraphExportDraft(id)?.returnView : null
  if (view?.tab !== 'normal-elite-stats') return
  const { scope, unit, mode, metric } = view
  if (mode === 'chart' || mode === 'table') {
    return { scope, unit, mode, metric, range: view.range, settingsOpen: view.settingsOpen }
  }
  return { ...DEFAULT_NORMAL_ELITE_SELECTION, scope, unit, metric, mode: 'table' }
}

export default function NormalEliteStatsPage({ exportReturn }: { exportReturn?: string }) {
  const [initial] = useState(() => restoredSelection(exportReturn))
  const [selection, setSelection] = useState(initial ?? DEFAULT_NORMAL_ELITE_SELECTION)
  const { scope, unit, mode, metric, range, settingsOpen } = selection
  const tabs = { idPrefix: useId(), activeTab: mode }
  const fieldsId = useId()
  const chart = mode === 'chart'
  const scopeLabel = scope === 'main' ? ENEMY_MAIN_STORY_LABEL : '全体'
  const unitLabel = viewLabel(NORMAL_ELITE_UNITS, unit)
  const selectedMetric = NORMAL_ELITE_METRICS.find(item => item.key === metric)!
  const chartTitle = selectedMetric.axisLabel + 'の箱ひげ図'
  const [exportFailed, setExportFailed] = useState(false)
  const exportButton = useRef<HTMLButtonElement>(null)
  const restoreFocus = useRef(!!initial)
  const unitName = useId()
  const aggregation = useEnemyAggregation({ versionId: NORMAL_ELITE_AGGREGATION_VERSION })
  const { data } = aggregation
  const stats = useMemo(() => {
    if (!data) return null
    if (scope === 'all') return buildNormalEliteStats(data.rows, data.counts, unit)
    const main = getEnemyMainStoryScope(data)
    return main.spawnCountsAvailable ? buildNormalEliteStats(main.rows, main.counts, unit) : null
  }, [data, scope, unit])
  const hasData = stats && (stats.normal.total > 0 || stats.elite.total > 0)
  const series = useMemo(() => stats ? normalEliteBoxSeries(stats, metric) : [], [stats, metric])
  const result = hasData && !chart ? buildNormalEliteStatsTable(stats, selection) : null
  const hasValues = series.some(row => row.validCount > 0)
  const status = aggregation.loading || aggregation.error ? <EnemyAggregationStatus state={aggregation} />
    : !hasData ? <p role="status">{!stats ? 'メインストーリーの出現回数を取得できませんでした。' : '比較に使える出現データがありません。'}</p>
    : chart && !hasValues ? <p role="status">このステータスには有効な値がありません。</p> : null
  const [plotRef, plotWidth] = usePlotWidth()

  useEffect(() => {
    if (restoreFocus.current && exportButton.current) {
      restoreFocus.current = false
      exportButton.current.focus({ preventScroll: true })
    }
  }, [hasData, aggregation.loading])

  function change(next: Partial<NormalEliteStatsSelection>) {
    setSelection(current => ({ ...current, ...next }))
    setExportFailed(false)
  }

  function openOutput() {
    if (!stats || status) return
    setExportFailed(false)
    const aggregationVersion = NORMAL_ELITE_AGGREGATION_VERSION
    const returnView = { tab: 'normal-elite-stats', aggregationVersion, ...selection } as const
    try {
      if (chart) {
        openGraphExport({
          sourceLab: 'physical-arts', returnView,
          document: {
            kind: 'normal-elite-boxplot', title: '通常敵・エリート　' + chartTitle, aggregationVersion, series,
            selection: { scope, unit, metric, range },
            conditions: [scopeLabel, unitLabel, viewLabel(NORMAL_ELITE_RANGES, range)],
            footerConditions: [AGGREGATION, ANALYSIS, COHORT],
          },
        })
      } else if (result) {
        openGraphExport({
          sourceLab: 'physical-arts', returnView,
          document: {
            kind: 'normal-elite-stats', ...result, aggregationVersion,
            conditions: [AGGREGATION, ANALYSIS, scopeLabel, unitLabel, COHORT,
              ...series.map(row => row.label + ' 有効 ' + normalEliteCountLabel(row.validCount, unit))],
          },
        })
      }
    } catch {
      setExportFailed(true)
    }
  }

  return <PageLayout page="normal-elite-stats" addressParents={ADDRESS_PARENTS} className="normal-elite-stats"
    settings={<>
      <PageOutputHeader band="breadcrumb">
        <PageBreadcrumbs parents={PARENTS} current={NORMAL_ELITE_STATS_ITEM.label} />
      </PageOutputHeader>
      <section aria-label={SETTINGS}>
        <PageOutputHeader band="section" segments={[SETTINGS]}><h2>{SETTINGS}</h2></PageOutputHeader>
        <div className="normal-elite-conditions">
          <div className="normal-elite-fields" id={fieldsId}>
            {settingsOpen ? <>
              <EnemyAggregationScopeSelector scope={scope} onChange={scope => change({ scope })} disabled={!data} />
              <fieldset className="enemy-chart-visibility enemy-analysis-scope" disabled={!data}>
                <legend>集計単位</legend>
                <div>{NORMAL_ELITE_UNITS.map(([key, label]) =>
                  <label key={key} className={key === unit ? 'active' : ''}>
                    <input type="radio" name={unitName} value={key} checked={key === unit} onChange={() => change({ unit: key })} />
                    <span>{label}</span>
                  </label>)}</div>
              </fieldset>
            </> : <>
              <span>集計範囲<strong>{scopeLabel}</strong></span>
              <span>集計単位<strong>{unitLabel}</strong></span>
            </>}
          </div>
          <button type="button" className="button secondary" aria-expanded={settingsOpen} aria-controls={fieldsId}
            onClick={() => change({ settingsOpen: !settingsOpen })}>{settingsOpen ? '閉じる' : '変更'}</button>
          <div className="normal-elite-versions"><span>{AGGREGATION}</span><span>{ANALYSIS}</span></div>
        </div>
        <div className="normal-elite-options">
          <span>ステータス</span>
          <PageViewSwitch label="ステータス" views={METRIC_VIEWS} selected={metric} onChange={metric => change({ metric })} />
        </div>
      </section>
    </>}>
    <PageOutputTabs {...tabs} withBand tabs={NORMAL_ELITE_VIEWS} label="比較結果の表示形式" onChange={mode => change({ mode })}
      actions={!status && <OpenImageOutputButton label={chart ? 'グラフ出力へ' : '表の画像出力へ'} onClick={openOutput} ref={exportButton} />} />
    {exportFailed && <p role="alert">比較結果をグラフ出力に引き継げませんでした。</p>}
    <AnalysisTabPanel {...tabs} tab="chart">
      {chart && (status ?? <>
        <div className="normal-elite-heading">
          <h2>{chartTitle}</h2>
          <PageViewSwitch label="表示範囲" views={NORMAL_ELITE_RANGES} selected={range} onChange={range => change({ range })} />
        </div>
        <NormalEliteBoxplotLegend range={range} />
      </>)}
      <div ref={plotRef}>
        {chart && !status && <NormalEliteBoxplot metric={metric} series={series} range={range} width={plotWidth} title={chartTitle} />}
      </div>
      {chart && !status && <div className="normal-elite-counts" role="status">
        {series.map(row => <span key={row.key}><strong>{row.label}</strong>　{normalEliteBoxCounts(row, unit, range).join('　')}</span>)}
      </div>}
    </AnalysisTabPanel>
    <AnalysisTabPanel {...tabs} tab="table">
      {!chart && (status ?? (result && <>
        <h2>{selectedMetric.label}の基本統計量</h2>
        <div className="damage-two-table-wrap" tabIndex={0} role="region" aria-label={result.title}>
          <table className="damage-two-table" aria-label={result.title}>
            <thead><tr>{result.table.columns.map(({ label }, index) =>
              <th key={label} scope="col">{index === 3 ? <>{label[0]}<span>{label.slice(1)}</span></> : label}</th>)}</tr></thead>
            <tbody>{result.table.rows.map(([label, ...values]) => <tr key={label}>
              <th scope="row">{label}</th>
              {values.map((value, index) => <td key={index}>{value}</td>)}
            </tr>)}</tbody>
          </table>
        </div>
      </>))}
    </AnalysisTabPanel>
  </PageLayout>
}
