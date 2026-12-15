import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { getEnemyMainStoryScope } from '../lib/enemyAggregationData'
import { openGraphExport, readGraphExportDraft } from '../lib/graphExportDraft'
import { LAB_PATHS, NORMAL_ELITE_STATS_ITEM } from '../lib/navigation'
import {
  buildNormalEliteStats, NORMAL_ELITE_AGGREGATION_VERSION, NORMAL_ELITE_METRICS, NORMAL_ELITE_STATS_VERSION,
} from '../lib/normalEliteStats'
import {
  buildNormalEliteStatsTable, DEFAULT_NORMAL_ELITE_SELECTION, normalEliteCountLabel,
  NORMAL_ELITE_STATISTICS, NORMAL_ELITE_UNITS, NORMAL_ELITE_VIEWS, type NormalEliteStatsSelection,
} from '../lib/normalEliteStatsTable'
import { useEnemyAggregation } from '../lib/useEnemyAggregation'
import { EnemyAggregationScopeSelector, ENEMY_MAIN_STORY_LABEL } from './EnemyAggregationScopeSelector'
import { EnemyAggregationStatus } from './EnemyAggregationSelector'
import { OpenImageOutputButton } from './OutputImageSaveButton'
import { PageBreadcrumbs } from './PageBreadcrumbs'
import { PageLayout, PageOutputHeader } from './PageLayout'
import { PageViewSwitch, viewLabel } from './PageViewSwitch'
import './DamageCalculatorTwo.css'
import './EnemyAnalysis.css'
import './NormalEliteStatsPage.css'

const PARENTS = LAB_PATHS['normal-elite-lab']
const ADDRESS_PARENTS = PARENTS.map(parent => parent.label)
const CONDITIONS = '比較条件'
const RESULT = '基本統計量'
const COHORT = '防御力・術耐性がともに有効な敵'
const AGGREGATION = `集計版 ${NORMAL_ELITE_AGGREGATION_VERSION}`
const ANALYSIS = `分析版 ${NORMAL_ELITE_STATS_VERSION}`
const METRIC_VIEWS = NORMAL_ELITE_METRICS.map(({ key, label }) => [key, label] as const)

function restoredSelection(id?: string): NormalEliteStatsSelection | undefined {
  const view = id ? readGraphExportDraft(id)?.returnView : null
  if (view?.tab !== 'normal-elite-stats') return
  const { scope, unit, mode, metric, statistic } = view
  return { scope, unit, mode, metric, statistic }
}

export default function NormalEliteStatsPage({ exportReturn }: { exportReturn?: string }) {
  const [initial] = useState(() => restoredSelection(exportReturn))
  const [selection, setSelection] = useState(initial ?? DEFAULT_NORMAL_ELITE_SELECTION)
  const { scope, unit, mode, metric, statistic } = selection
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
  const result = useMemo(() => stats && (stats.normal.total || stats.elite.total)
    ? buildNormalEliteStatsTable(stats, selection) : null, [stats, selection])
  const normalLabel = stats && `通常敵 ${normalEliteCountLabel(stats.normal.total, unit)}`
  const eliteLabel = stats && `エリート ${normalEliteCountLabel(stats.elite.total, unit)}`

  useEffect(() => {
    if (result && restoreFocus.current && exportButton.current) {
      restoreFocus.current = false
      exportButton.current.focus({ preventScroll: true })
    }
  }, [result])

  function change(next: Partial<NormalEliteStatsSelection>) {
    setSelection(current => ({ ...current, ...next }))
    setExportFailed(false)
  }

  function openOutput() {
    if (!result || !normalLabel || !eliteLabel) return
    setExportFailed(false)
    try {
      openGraphExport({
        sourceLab: 'physical-arts',
        document: {
          kind: 'normal-elite-stats', ...result, aggregationVersion: NORMAL_ELITE_AGGREGATION_VERSION,
          conditions: [AGGREGATION, ANALYSIS, scope === 'main' ? ENEMY_MAIN_STORY_LABEL : '全体',
            viewLabel(NORMAL_ELITE_UNITS, unit), COHORT, normalLabel, eliteLabel],
        },
        returnView: { tab: 'normal-elite-stats', aggregationVersion: NORMAL_ELITE_AGGREGATION_VERSION, ...selection },
      })
    } catch {
      setExportFailed(true)
    }
  }

  return <PageLayout page="normal-elite-stats" addressParents={ADDRESS_PARENTS} className="normal-elite-stats"
    settings={<>
      <PageOutputHeader band="breadcrumb">
        <PageBreadcrumbs parents={PARENTS} current={NORMAL_ELITE_STATS_ITEM.label} />
      </PageOutputHeader>
      <section aria-label={CONDITIONS}>
        <PageOutputHeader band="section" segments={[CONDITIONS]}><h2>{CONDITIONS}</h2></PageOutputHeader>
        <div className="normal-elite-conditions">
          <EnemyAggregationScopeSelector scope={scope} onChange={scope => change({ scope })} disabled={!data} />
          <fieldset className="enemy-chart-visibility enemy-analysis-scope" disabled={!data}>
            <legend>集計単位</legend>
            <div>{NORMAL_ELITE_UNITS.map(([key, label]) =>
              <label key={key} className={key === unit ? 'active' : ''}>
                <input type="radio" name={unitName} value={key} checked={key === unit} onChange={() => change({ unit: key })} />
                <span>{label}</span>
              </label>)}</div>
          </fieldset>
          <div className="normal-elite-versions"><span>{AGGREGATION}</span><span>{ANALYSIS}</span></div>
        </div>
        {stats && <div className="normal-elite-counts" role="status">
          <span>{COHORT}</span><span>{normalLabel}</span><span>{eliteLabel}</span>
        </div>}
      </section>
    </>}>
    <section aria-label={RESULT}>
      <PageOutputHeader band="section" segments={[RESULT, viewLabel(NORMAL_ELITE_VIEWS, mode)]}
        actions={result && <OpenImageOutputButton label="表の画像出力へ" onClick={openOutput} ref={exportButton} />}>
        <h2>{RESULT}</h2>
        <PageViewSwitch label="基本統計量の表示形式" views={NORMAL_ELITE_VIEWS} selected={mode} onChange={mode => change({ mode })} />
      </PageOutputHeader>
      {aggregation.loading || aggregation.error ? <EnemyAggregationStatus state={aggregation} />
        : result ? <>
          <div className="normal-elite-options">
            <span>{mode === 'list' ? '統計量' : 'ステータス'}</span>
            {mode === 'list'
              ? <PageViewSwitch label="統計量" views={NORMAL_ELITE_STATISTICS} selected={statistic} onChange={statistic => change({ statistic })} />
              : <PageViewSwitch label="ステータス" views={METRIC_VIEWS} selected={metric} onChange={metric => change({ metric })} />}
          </div>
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
        </>
          : <p role="status">{!stats ? 'メインストーリーの出現回数を取得できませんでした。' : '比較に使える出現データがありません。'}</p>}
      {exportFailed && <p role="alert">比較結果をグラフ出力に引き継げませんでした。</p>}
    </section>
  </PageLayout>
}
