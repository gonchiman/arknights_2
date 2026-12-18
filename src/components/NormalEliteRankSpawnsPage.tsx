import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { openGraphExport, readGraphExportDraft } from '../lib/graphExportDraft'
import { NORMAL_ELITE_RANK_SPAWNS_ITEM } from '../lib/navigation'
import {
  buildRankSpawnBins, rankSpawnTitle, RANK_SPAWN_METRICS, RANK_SPAWN_VIEWS, RANK_SPAWNS_VERSION,
  type RankSpawnMetric, type RankSpawnView,
} from '../lib/normalEliteRankSpawns'
import { NORMAL_ELITE_AGGREGATION_VERSION } from '../lib/normalEliteStats'
import { normalEliteCountLabel, NORMAL_ELITE_UNITS } from '../lib/normalEliteStatsTable'
import { AnalysisTabPanel } from './AnalysisTabs'
import { ENEMY_MAIN_STORY_LABEL } from './EnemyAggregationScopeSelector'
import { NormalEliteRankSpawnsChart, rankSpawnsComposition } from './NormalEliteRankSpawnsChart'
import { NORMAL_ELITE_ADDRESS, NormalEliteSettingsFrame, useNormalEliteScope } from './NormalEliteSettings'
import { OpenImageOutputButton } from './OutputImageSaveButton'
import { PageLayout, PageOutputTabs } from './PageLayout'
import { PageViewSwitch, viewLabel } from './PageViewSwitch'
import './EnemyDistribution.css'

const PAGE = 'normal-elite-rank-spawns'
const TITLE = NORMAL_ELITE_RANK_SPAWNS_ITEM.label
const UNIT = viewLabel(NORMAL_ELITE_UNITS, 'SPAWNS')

type Selection = { metric: RankSpawnMetric; grouped: boolean; view: RankSpawnView }

function initialSelection(id?: string): Selection {
  const draft = id ? readGraphExportDraft(id) : null
  const doc = draft?.document.kind === PAGE ? draft.document : null
  return { metric: doc?.metric ?? 'defense', grouped: doc?.grouped ?? true, view: doc?.view ?? 'counts' }
}

export default function NormalEliteRankSpawnsPage({ exportReturn }: { exportReturn?: string }) {
  const [selection, setSelection] = useState(() => initialSelection(exportReturn))
  const { metric, grouped, view } = selection
  const tabs = { idPrefix: useId(), activeTab: view }
  const chart = rankSpawnsComposition(selection)
  const { population, status } = useNormalEliteScope('main')
  const bins = useMemo(() => population && buildRankSpawnBins(population.rows, population.counts, metric), [population, metric])
  const total = bins?.reduce((sum, bin) => sum + bin.normal + bin.elite, 0)
  const [exportFailed, setExportFailed] = useState(false)
  const exportButton = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (exportReturn && total && !status) exportButton.current?.focus({ preventScroll: true })
  }, [exportReturn, total, status])

  function change(next: Partial<Selection>) {
    setSelection({ ...selection, ...next })
    setExportFailed(false)
  }

  function openOutput() {
    if (!bins) return
    const aggregationVersion = NORMAL_ELITE_AGGREGATION_VERSION
    const analysisVersion = RANK_SPAWNS_VERSION
    setExportFailed(false)
    try {
      openGraphExport({
        sourceLab: 'physical-arts',
        returnView: { tab: PAGE, aggregationVersion },
        document: {
          kind: PAGE, title: rankSpawnTitle(metric, view), aggregationVersion, analysisVersion, ...selection, bins,
          conditions: [ENEMY_MAIN_STORY_LABEL, UNIT, `集計版 ${aggregationVersion}`, `分析版 ${analysisVersion}`],
        },
      })
    } catch {
      setExportFailed(true)
    }
  }

  const conditions = <div className="normal-elite-counts">
    <span>集計範囲　<strong>{ENEMY_MAIN_STORY_LABEL}</strong></span>
    {total !== undefined && <span>{UNIT}　<strong>計{normalEliteCountLabel(total, 'SPAWNS')}</strong></span>}
  </div>
  return <PageLayout page={PAGE} addressParents={NORMAL_ELITE_ADDRESS} className="normal-elite-stats rank-spawns-page"
    settings={<NormalEliteSettingsFrame title={TITLE} version={RANK_SPAWNS_VERSION} conditions={conditions}>
      <span>ステータス</span>
      <PageViewSwitch label="ステータス" views={RANK_SPAWN_METRICS} selected={metric} onChange={metric => change({ metric })} />
      {view === 'counts' && <label className="enemy-histogram-display-toggle rank-spawns-toggle">
        <input type="checkbox" checked={grouped} onChange={event => change({ grouped: event.target.checked })} />
        敵区分別に表示
      </label>}
    </NormalEliteSettingsFrame>}>
    {status ?? (bins && total ? <>
      <PageOutputTabs {...tabs} withBand tabs={RANK_SPAWN_VIEWS} label={TITLE} format={chart}
        renderLabel={(_, label) => {
          const split = label.indexOf('の') + 1
          return split ? <>{label.slice(0, split)}<wbr />{label.slice(split)}</> : label
        }}
        onChange={view => change({ view })}
        actions={<OpenImageOutputButton ref={exportButton} label="グラフ出力へ" onClick={openOutput} />} />
      {exportFailed && <p role="alert">{chart}をグラフ出力に引き継げませんでした。</p>}
      {RANK_SPAWN_VIEWS.map(([tab]) => <AnalysisTabPanel key={tab} {...tabs} tab={tab}>
        {tab === view && <NormalEliteRankSpawnsChart bins={bins} {...selection} />}
      </AnalysisTabPanel>)}
    </> : <p role="status">比較に使える出現データがありません。</p>)}
  </PageLayout>
}
