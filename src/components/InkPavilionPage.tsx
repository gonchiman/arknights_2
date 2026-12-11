import { useEffect, useRef, useState } from 'react'
import { openGraphExport, readGraphExportDraft, type GraphExportInkPavilionDocument } from '../lib/graphExportDraft'
import { inkPavilion } from '../lib/inkPavilion'
import { INK_PAVILION_CURRENT_APPEARANCE_VERSION } from '../lib/inkPavilionAppearance'
import { ARCHIVE_ITEM, HOME_LINK, STANDARD_PAGE_TITLES } from '../lib/navigation'
import { AnalysisTabPanel } from './AnalysisTabs'
import {
  INK_PAVILION_CONDITION, INK_PAVILION_CONDITIONAL_TITLE, INK_PAVILION_ENEMY_SUMMARY, InkPavilionConditionalEnemyTable,
} from './InkPavilionEnemyImage'
import { InkPavilionBoard } from './InkPavilionBoard'
import { MapEnemyTable } from './MapInformation'
import { OpenImageOutputButton } from './OutputImageSaveButton'
import { PageBreadcrumbs } from './PageBreadcrumbs'
import { PageLayout, PageOutputHeader, PageOutputTabs } from './PageLayout'
import './MapDatabase.css'
import './InkPavilionPage.css'

const PAGE = 'ink-pavilion'
const TITLE = STANDARD_PAGE_TITLES[PAGE]
const APPEARANCE_LABEL = `表示版 ${INK_PAVILION_CURRENT_APPEARANCE_VERSION}`
const TABS = [['terrain', '地形'], ['enemies', '出現敵']] as const
type Tab = typeof TABS[number][0]
const PARENTS = [HOME_LINK, ARCHIVE_ITEM]
const ADDRESS_PARENTS = PARENTS.map(parent => parent.label)
const { detail, index, conditionalEnemies } = inkPavilion

export default function InkPavilionPage({ exportReturn }: { exportReturn?: string }) {
  const [initial] = useState(() => {
    const draft = exportReturn ? readGraphExportDraft(exportReturn) : null
    return draft?.returnView.tab === PAGE ? draft.returnView : null
  })
  const [activeTab, setTab] = useState<Tab>(initial?.mode ?? 'terrain')
  const [exportFailed, setExportFailed] = useState(false)
  const outputButton = useRef<HTMLButtonElement>(null)
  const conditionalDetails = useRef<HTMLDetailsElement>(null)
  const tabProps = { activeTab, idPrefix: PAGE }
  const terrain = activeTab === 'terrain'

  useEffect(() => {
    if (initial) outputButton.current?.focus({ preventScroll: true })
  }, [initial])

  function exportImage() {
    const includeConditional = conditionalDetails.current?.open ?? false
    const document: GraphExportInkPavilionDocument = {
      kind: PAGE, mode: activeTab, dataVersion: 1, includeConditional,
      title: `${TITLE}の${terrain ? TABS[0][1] : TABS[1][1]}`,
      ...(terrain && { appearanceVersion: INK_PAVILION_CURRENT_APPEARANCE_VERSION }),
      conditions: terrain ? [INK_PAVILION_CONDITION, '地形データ v1']
        : [INK_PAVILION_CONDITION, INK_PAVILION_ENEMY_SUMMARY, 'v1'],
    }
    setExportFailed(false)
    try {
      openGraphExport({
        document, returnView: { tab: PAGE, aggregationVersion: 'v1', mode: activeTab, includeConditional },
      })
    } catch {
      setExportFailed(true)
    }
  }

  return <PageLayout page={PAGE} addressParents={ADDRESS_PARENTS} className="map-database-page ink-pavilion-page">
    <PageOutputHeader band="breadcrumb">
      <PageBreadcrumbs parents={PARENTS} current={TITLE} />
    </PageOutputHeader>
    <PageOutputTabs {...tabProps} withBand tabs={TABS} label={TITLE + 'の表示'} onChange={setTab}
      format={terrain ? APPEARANCE_LABEL : null}
      actions={<OpenImageOutputButton ref={outputButton} label={terrain ? 'グラフ出力へ' : '表の画像出力へ'} onClick={exportImage} />} />
    {exportFailed && <p role="alert" className="chart-image-save-error">グラフ出力を開けませんでした。もう一度お試しください。</p>}
    <AnalysisTabPanel {...tabProps} tab="terrain">
      <InkPavilionBoard appearanceVersion={INK_PAVILION_CURRENT_APPEARANCE_VERSION} headerNote={APPEARANCE_LABEL} />
    </AnalysisTabPanel>
    <AnalysisTabPanel {...tabProps} tab="enemies">
      <div className="ink-pavilion-enemy-meta"><span>{INK_PAVILION_CONDITION}</span><span>{INK_PAVILION_ENEMY_SUMMARY}</span></div>
      <MapEnemyTable detail={detail} index={index} heading="出現敵" />
      <details className="ink-pavilion-conditional" ref={conditionalDetails} open={initial?.includeConditional ?? false}>
        <summary>{INK_PAVILION_CONDITIONAL_TITLE} <span>{conditionalEnemies.length}種</span></summary>
        <InkPavilionConditionalEnemyTable />
      </details>
    </AnalysisTabPanel>
  </PageLayout>
}
