import { useState } from 'react'
import { inkPavilion } from '../lib/inkPavilion'
import { ARCHIVE_ITEM, HOME_LINK, STANDARD_PAGE_TITLES } from '../lib/navigation'
import { AnalysisTabPanel } from './AnalysisTabs'
import { ComparisonTableImageDialog, type ComparisonTableImageSnapshot } from './ComparisonTableImageDialog'
import { MapBoard, MapEnemyTable } from './MapInformation'
import { OutputImageSaveButton } from './OutputImageSaveButton'
import { PageBreadcrumbs } from './PageBreadcrumbs'
import { PageLayout, PageOutputHeader, PageOutputTabs } from './PageLayout'
import { TdMapImage, TdMapSaveButtonTarget } from './TdMapImage'
import './MapDatabase.css'
import './InkPavilionPage.css'

const PAGE = 'ink-pavilion'
const TITLE = STANDARD_PAGE_TITLES[PAGE]
const TABS = [['terrain', '地形'], ['enemies', '出現敵']] as const
type Tab = typeof TABS[number][0]
const PARENTS = [HOME_LINK, ARCHIVE_ITEM]
const ADDRESS_PARENTS = PARENTS.map(parent => parent.label)
const TERRAIN_LOCATION = [...ADDRESS_PARENTS, TITLE, TABS[0][1]]
const ENEMY_LOCATION = [...ADDRESS_PARENTS, TITLE, TABS[1][1]]
const { map, detail, index, conditionalEnemies, tileMarks, version } = inkPavilion
const DISPLAY_CONDITION = '指標なし'
const NORMAL_TOTAL = detail.enemies.reduce((sum, enemy) => sum + (enemy.count ?? 0), 0)
const NORMAL_SUMMARY = `通常出現 ${detail.enemies.length}種・${NORMAL_TOTAL}体`
const CONDITIONAL_TITLE = '条件付き出現'

function ConditionalEnemyTable() {
  return <table className="map-enemy-table ink-pavilion-conditional-table" aria-label={CONDITIONAL_TITLE}>
    <thead><tr><th scope="col">敵名</th><th scope="col">出現条件</th></tr></thead>
    <tbody>{conditionalEnemies.map(enemy => <tr key={enemy.id}>
      <th scope="row">{enemy.name}</th><td>{enemy.condition}</td>
    </tr>)}</tbody>
  </table>
}

export default function InkPavilionPage() {
  const [activeTab, setTab] = useState<Tab>('terrain')
  const [showConditional, setShowConditional] = useState(false)
  const [mapSaveTarget, setMapSaveTarget] = useState<HTMLSpanElement | null>(null)
  const [tableSnapshot, setTableSnapshot] = useState<ComparisonTableImageSnapshot | null>(null)
  const tabProps = { activeTab, idPrefix: PAGE }

  function openEnemyImage() {
    setTableSnapshot({
      title: `${TITLE}の出現敵`,
      conditions: [DISPLAY_CONDITION, NORMAL_SUMMARY, `v${version}`],
      filenameConditions: [DISPLAY_CONDITION, `v${version}`, ...(showConditional ? [CONDITIONAL_TITLE] : [])],
      defaultOutput: { width: 1920, aspect: { preset: '16:9', width: '16', height: '9' } },
      table: <div className="map-database-page ink-pavilion-image-tables">
        <MapEnemyTable detail={detail} index={index} heading="出現敵" forImage />
        {showConditional && <div>
          <div className="ink-pavilion-image-subheading">{CONDITIONAL_TITLE}</div>
          <ConditionalEnemyTable />
        </div>}
      </div>,
    })
  }

  return <PageLayout page={PAGE} addressParents={ADDRESS_PARENTS} className="map-database-page ink-pavilion-page">
    <PageOutputHeader band="breadcrumb">
      <PageBreadcrumbs parents={PARENTS} current={TITLE} />
    </PageOutputHeader>
    <PageOutputTabs {...tabProps} withBand tabs={TABS} label={TITLE + 'の表示'} onChange={setTab}
      actions={activeTab === 'terrain'
        ? <span key="terrain-save" ref={setMapSaveTarget} />
        : <OutputImageSaveButton key="enemies-save" onClick={openEnemyImage} />} />
    <AnalysisTabPanel {...tabProps} tab="terrain">
      <TdMapSaveButtonTarget.Provider value={mapSaveTarget}>
        <TdMapImage map={map} filenameParts={['地形', `v${version}`]} caption={DISPLAY_CONDITION}
          parentLocation={TERRAIN_LOCATION} allowAspect>
          <MapBoard detail={detail} name={TITLE} tileMarks={tileMarks} tileMarkLegend="字枠" />
        </TdMapImage>
      </TdMapSaveButtonTarget.Provider>
    </AnalysisTabPanel>
    <AnalysisTabPanel {...tabProps} tab="enemies">
      <div className="ink-pavilion-enemy-meta"><span>{DISPLAY_CONDITION}</span><span>{NORMAL_SUMMARY}</span></div>
      <MapEnemyTable detail={detail} index={index} heading="出現敵" />
      <details className="ink-pavilion-conditional" onToggle={event => setShowConditional(event.currentTarget.open)}>
        <summary>{CONDITIONAL_TITLE} <span>{conditionalEnemies.length}種</span></summary>
        <ConditionalEnemyTable />
      </details>
    </AnalysisTabPanel>
    {tableSnapshot && <ComparisonTableImageDialog snapshot={tableSnapshot} parentLocation={ENEMY_LOCATION}
      onClose={() => setTableSnapshot(null)} helpMode="none" />}
  </PageLayout>
}
