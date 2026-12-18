import { useEffect, useMemo, useRef, useState } from 'react'
import { openGraphExport, readGraphExportDraft } from '../lib/graphExportDraft'
import { NORMAL_ELITE_RANK_SPAWNS_ITEM } from '../lib/navigation'
import {
  buildRankSpawnBins, RANK_SPAWN_METRICS, RANK_SPAWNS_VERSION, type RankSpawnMetric,
} from '../lib/normalEliteRankSpawns'
import { NORMAL_ELITE_AGGREGATION_VERSION } from '../lib/normalEliteStats'
import { normalEliteCountLabel, NORMAL_ELITE_UNITS } from '../lib/normalEliteStatsTable'
import { ENEMY_MAIN_STORY_LABEL } from './EnemyAggregationScopeSelector'
import { NormalEliteRankSpawnsChart, RANK_SPAWNS_COMPOSITION as CHART } from './NormalEliteRankSpawnsChart'
import { NORMAL_ELITE_ADDRESS, NormalEliteSettingsFrame, useNormalEliteScope } from './NormalEliteSettings'
import { OpenImageOutputButton } from './OutputImageSaveButton'
import { PageLayout, PageOutputHeader } from './PageLayout'
import { PageViewSwitch, viewLabel } from './PageViewSwitch'

const PAGE = 'normal-elite-rank-spawns'
const TITLE = NORMAL_ELITE_RANK_SPAWNS_ITEM.label
const UNIT = viewLabel(NORMAL_ELITE_UNITS, 'SPAWNS')

function initialMetric(id?: string): RankSpawnMetric {
  const draft = id ? readGraphExportDraft(id) : null
  return draft?.document.kind === PAGE ? draft.document.metric : 'defense'
}

export default function NormalEliteRankSpawnsPage({ exportReturn }: { exportReturn?: string }) {
  const [metric, setMetric] = useState(() => initialMetric(exportReturn))
  const { population, status } = useNormalEliteScope('main')
  const bins = useMemo(() => population && buildRankSpawnBins(population.rows, population.counts, metric), [population, metric])
  const total = bins?.reduce((sum, bin) => sum + bin.normal + bin.elite, 0)
  const [exportFailed, setExportFailed] = useState(false)
  const exportButton = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (exportReturn && total && !status) exportButton.current?.focus({ preventScroll: true })
  }, [exportReturn, total, status])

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
          kind: PAGE, title: viewLabel(RANK_SPAWN_METRICS, metric) + TITLE, aggregationVersion, analysisVersion, metric, bins,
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
  return <PageLayout page={PAGE} addressParents={NORMAL_ELITE_ADDRESS} className="normal-elite-stats"
    settings={<NormalEliteSettingsFrame title={TITLE} version={RANK_SPAWNS_VERSION} conditions={conditions}>
      <span>ステータス</span>
      <PageViewSwitch label="ステータス" views={RANK_SPAWN_METRICS} selected={metric} onChange={next => {
        setMetric(next)
        setExportFailed(false)
      }} />
    </NormalEliteSettingsFrame>}>
    {status ?? (bins && total ? <>
      <PageOutputHeader band="section" segments={[CHART]} actions={
        <OpenImageOutputButton ref={exportButton} label="グラフ出力へ" onClick={openOutput} />
      }><h2>{CHART}</h2></PageOutputHeader>
      {exportFailed && <p role="alert">積み上げヒストグラムをグラフ出力に引き継げませんでした。</p>}
      <NormalEliteRankSpawnsChart bins={bins} />
    </> : <p role="status">比較に使える出現データがありません。</p>)}
  </PageLayout>
}
