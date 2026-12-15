import { useEffect, useId, useRef, useState } from 'react'
import { buildGgS3Distribution, GG_S3_DISTRIBUTION_TITLE, GG_S3_V1 } from '../lib/ggS3Distribution'
import { openGraphExport, readGraphExportDraft } from '../lib/graphExportDraft'
import { LAB_PATHS, STANDARD_PAGE_TITLES } from '../lib/navigation'
import { AnalysisTabPanel } from './AnalysisTabs'
import { GgS3DistributionChart } from './GgS3DistributionChart'
import { OpenImageOutputButton } from './OutputImageSaveButton'
import { PageBreadcrumbs } from './PageBreadcrumbs'
import { PageLayout, PageOutputHeader, PageOutputTabs } from './PageLayout'
import type { TableChartView } from './PageViewSwitch'
import './DamageCalculatorTwo.css'
import './GgS3DistributionPage.css'

const PAGE = 'gg-s3-distribution'
const TITLE = STANDARD_PAGE_TITLES[PAGE]
const PARENTS = LAB_PATHS['mech-accord-lab']
const SETTINGS = '設定'
const VIEWS = [['chart', '棒グラフ'], ['table', 'テーブル']] as const
const { table, bins, meanScale, hitsPerSkill, scope, weight, enemies, trial, population, sampling, battle, versions } = buildGgS3Distribution()
const conditions = [population, sampling, battle]
const footerConditions = [`平均倍率 ${meanScale}`, `発動1回あたり ${hitsPerSkill}`, versions]

function restoredMode(id?: string): TableChartView | undefined {
  const document = id ? readGraphExportDraft(id)?.document : null
  if (document?.kind === 'gg-s3-distribution-chart') return 'chart'
  if (document?.kind === PAGE) return 'table'
}

function Summary() {
  return <div className="gg-s3-summary">
    <span>平均倍率<strong>{meanScale}</strong></span>
    <span>発動1回あたりの通常弾数<strong>{hitsPerSkill}</strong></span>
  </div>
}

export default function GgS3DistributionPage({ exportReturn }: { exportReturn?: string }) {
  const [initial] = useState(() => restoredMode(exportReturn))
  const [mode, setMode] = useState<TableChartView>(initial ?? 'chart')
  const tabs = { idPrefix: useId(), activeTab: mode }
  const [exportFailed, setExportFailed] = useState(false)
  const exportButton = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (initial) exportButton.current?.focus({ preventScroll: true })
  }, [initial])

  function openOutput() {
    setExportFailed(false)
    const common = { title: TITLE, aggregationVersion: GG_S3_V1.enemyVersion, analysisVersion: GG_S3_V1.version }
    try {
      openGraphExport({
        sourceLab: 'physical-arts',
        document: mode === 'chart'
          ? { ...common, kind: 'gg-s3-distribution-chart', bins, conditions, footerConditions }
          : { ...common, kind: PAGE, table, conditions: [...conditions, ...footerConditions] },
        returnView: { tab: PAGE, aggregationVersion: GG_S3_V1.enemyVersion },
      })
    } catch {
      setExportFailed(true)
    }
  }

  return <PageLayout page={PAGE} addressParents={PARENTS.map(parent => parent.label)} className="gg-s3-distribution"
    settings={<>
      <PageOutputHeader band="breadcrumb"><PageBreadcrumbs parents={PARENTS} current={TITLE} /></PageOutputHeader>
      <section aria-label={SETTINGS}>
        <PageOutputHeader band="section" segments={[SETTINGS]}><h2>{SETTINGS}</h2></PageOutputHeader>
        <div className="gg-s3-conditions">
          <span>集計範囲<strong>{scope}</strong></span>
          <span>重み付け<strong>{weight}</strong></span>
          <div className="gg-s3-versions"><span>敵集計 {GG_S3_V1.enemyVersion}</span><span>試算 {GG_S3_V1.version}</span></div>
        </div>
        <div className="gg-s3-conditions">
          <span>対象敵<strong>{enemies}</strong></span>
          <span>仮想連戦<strong>{trial}</strong></span>
        </div>
      </section>
    </>}>
    <PageOutputTabs {...tabs} withBand tabs={VIEWS} label="倍率分布の表示形式"
      onChange={next => { setMode(next); setExportFailed(false) }}
      actions={<OpenImageOutputButton label={mode === 'chart' ? 'グラフ出力へ' : '表の画像出力へ'}
        onClick={openOutput} ref={exportButton} />} />
    {exportFailed && <p role="alert">倍率分布をグラフ出力に引き継げませんでした。</p>}
    <AnalysisTabPanel {...tabs} tab="chart">
      {mode === 'chart' && <>
        <GgS3DistributionChart bins={bins} />
        <Summary />
      </>}
    </AnalysisTabPanel>
    <AnalysisTabPanel {...tabs} tab="table">
      {mode === 'table' && <>
        <h2>{GG_S3_DISTRIBUTION_TITLE}</h2>
        <div className="damage-two-table-wrap" tabIndex={0} role="region" aria-label={GG_S3_DISTRIBUTION_TITLE}>
          <table className="damage-two-table" aria-label={GG_S3_DISTRIBUTION_TITLE}>
            <thead><tr>{table.columns.map(({ label }) => <th key={label} scope="col">{label}</th>)}</tr></thead>
            <tbody>{table.rows.map(([scale, count, share]) => <tr key={scale}>
              <th scope="row">{scale}</th><td>{count}</td><td>{share}</td>
            </tr>)}</tbody>
          </table>
        </div>
        <Summary />
      </>}
    </AnalysisTabPanel>
  </PageLayout>
}
