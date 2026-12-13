import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { PlayableOperatorRecord } from '../lib/arknightsData'
import {
  openGraphExport, readGraphExportDraft, type GraphExportInkPavilionDocument, type InkPavilionReturnView,
} from '../lib/graphExportDraft'
import { inkPavilion } from '../lib/inkPavilion'
import { INK_PAVILION_CURRENT_APPEARANCE_VERSION } from '../lib/inkPavilionAppearance'
import { getInkPavilionEnemyClass, INK_PAVILION_ENEMY_CLASS_VERSION } from '../lib/inkPavilionEnemyClasses'
import { INK_PAVILION_ATTACK_RANGE_VIEWS, type InkPavilionAttackRangeView } from '../lib/inkPavilionPlacement'
import { INK_PAVILION_ROUTE_CLASS_DISPLAY_VERSION } from '../lib/inkPavilionRouteClasses'
import {
  getInkPavilionRouteData, INK_PAVILION_ROUTE_SECTION_VERSION, INK_PAVILION_ROUTE_SECTION_VIEWS, type InkPavilionRouteSection,
} from '../lib/inkPavilionRouteSections'
import { INK_PAVILION_CONNECTION_TRAFFIC_VERSION, INK_PAVILION_ROUTE_TRAFFIC_VERSION } from '../lib/inkPavilionRouteTraffic'
import {
  getInkPavilionRouteSummary, INK_PAVILION_ROUTE_OPACITY_VIEWS, INK_PAVILION_ROUTE_VIEW_LABELS,
  type InkPavilionRouteOpacity, type InkPavilionRouteSelection, type InkPavilionRouteView,
} from '../lib/inkPavilionRoutes'
import { INK_PAVILION_WAVE_DATA_VERSION } from '../lib/inkPavilionWaves'
import { ARCHIVE_ITEM, HOME_LINK, STANDARD_PAGE_TITLES } from '../lib/navigation'
import type { MapPosition } from '../types/map'
import type { SkillRecord } from '../types/skill'
import { AnalysisTabPanel } from './AnalysisTabs'
import {
  INK_PAVILION_CONDITION, INK_PAVILION_CONDITIONAL_TITLE, INK_PAVILION_ENEMY_SUMMARY, InkPavilionConditionalEnemyTable,
} from './InkPavilionEnemyImage'
import { InkPavilionBoard } from './InkPavilionBoard'
import { InkPavilionPlacementPanel } from './InkPavilionPlacementPanel'
import { InkPavilionRouteBoard } from './InkPavilionRouteBoard'
import { INK_PAVILION_WAVE_LABEL, InkPavilionWaveTable } from './InkPavilionWaveTable'
import { MapEnemyTable } from './MapInformation'
import { OpenImageOutputButton } from './OutputImageSaveButton'
import { PageBreadcrumbs } from './PageBreadcrumbs'
import { PageLayout, PageOutputHeader, PageOutputTabs } from './PageLayout'
import { PageViewSwitch, viewLabel } from './PageViewSwitch'
import './MapDatabase.css'
import './InkPavilionPage.css'

const PAGE = 'ink-pavilion'
const TITLE = STANDARD_PAGE_TITLES[PAGE]
const APPEARANCE = INK_PAVILION_CURRENT_APPEARANCE_VERSION
const APPEARANCE_LABEL = `表示版 ${APPEARANCE}`
const ROUTE_LABEL = '移動経路'
const PLACEMENT_LABEL = '配置'
const ATTACK_RANGE_LABEL = '攻撃範囲'
const TABS = [['terrain', '地形'], ['enemies', '出現敵'], ['waves', 'ウェーブ']] as const
type Tab = typeof TABS[number][0]
const ROUTE_VIEWS = [
  ['connections', INK_PAVILION_ROUTE_VIEW_LABELS.connections],
  ['estimate', INK_PAVILION_ROUTE_VIEW_LABELS.estimate],
] as const
const ENTRANCE_VIEWS = [['all', '全出現口'], ['B', 'B'], ['C', 'C'], ['D', 'D']] as const
const PARENTS = [HOME_LINK, ARCHIVE_ITEM]
const ADDRESS_PARENTS = PARENTS.map(parent => parent.label)
const { detail, index, conditionalEnemies } = inkPavilion

export default function InkPavilionPage({ exportReturn, operators, skills, operatorsLoading, operatorError,
  onLoadOperators, onRetryOperators }: {
  exportReturn?: string
  operators: readonly PlayableOperatorRecord[]
  skills: readonly SkillRecord[]
  operatorsLoading: boolean
  operatorError: string | null
  onLoadOperators: () => void
  onRetryOperators: () => void
}) {
  const [initial] = useState(() => {
    const draft = exportReturn ? readGraphExportDraft(exportReturn) : null
    return draft?.returnView.tab === PAGE ? draft.returnView : null
  })
  const [activeTab, setTab] = useState<Tab>(initial?.mode === 'routes' ? 'terrain' : initial?.mode ?? 'terrain')
  // An undefined value lets us defer the placement editor until its first activation.
  const [showPlacement, setShowPlacement] = useState(initial?.showPlacement)
  const [attackRangeView, setAttackRangeView] = useState<InkPavilionAttackRangeView>(initial?.attackRangeView ?? 'selected')
  const [selectedOperatorId, setSelectedOperatorId] = useState(initial?.selectedOperatorId)
  const [placementRouteOpacity, setPlacementRouteOpacity] = useState<InkPavilionRouteOpacity>(
    initial?.placementRouteOpacity ?? 'all',
  )
  const [showRoutes, setShowRoutes] = useState(initial?.mode === 'routes' || initial?.showRoutes === true)
  const [{ routeSection, routeSelection }, setRouteFilters] = useState<{
    routeSection: InkPavilionRouteSection; routeSelection: InkPavilionRouteSelection
  }>(() => {
    const section = initial?.routeSection ?? 'all'
    const gate = initial?.routeSelection ?? 'all'
    return {
      routeSection: section,
      routeSelection: getInkPavilionRouteData(section).groups.some(group => group.entrance === gate) ? gate : 'all',
    }
  })
  const [routeView, setRouteView] = useState<InkPavilionRouteView>(
    initial?.routeView ?? (initial?.mode === 'routes' ? 'connections' : 'estimate'),
  )
  const showRouteOverlay = activeTab === 'terrain' && showRoutes
  const routeViewLabel = INK_PAVILION_ROUTE_VIEW_LABELS[routeView]
  const terrainFormat = [
    ...(showRoutes ? [ROUTE_LABEL, routeViewLabel] : []),
    ...(showPlacement ? [PLACEMENT_LABEL] : []),
    ...(showRoutes && showPlacement ? [viewLabel(INK_PAVILION_ROUTE_OPACITY_VIEWS, placementRouteOpacity)] : []),
    ...(showPlacement && attackRangeView !== 'none' ? [ATTACK_RANGE_LABEL, viewLabel(INK_PAVILION_ATTACK_RANGE_VIEWS, attackRangeView)] : []),
  ]
  const exportLabel = activeTab !== 'terrain' ? '表の画像出力へ'
    : showPlacement ? (showRoutes ? '経路の画像出力へ' : '地形の画像出力へ') : 'グラフ出力へ'
  const [exportFailed, setExportFailed] = useState(false)
  const outputButton = useRef<HTMLButtonElement>(null)
  const conditionalDetails = useRef<HTMLDetailsElement>(null)
  const tabProps = { activeTab, idPrefix: PAGE }
  const { groups } = getInkPavilionRouteData(routeSection)
  const unavailableEntrances = ENTRANCE_VIEWS.map(([entrance]) => entrance)
    .filter(entrance => entrance !== 'all' && !groups.some(group => group.entrance === entrance))
  const sectionLabel = viewLabel(INK_PAVILION_ROUTE_SECTION_VIEWS, routeSection)
  const { routeCount, spawnCount } = getInkPavilionRouteSummary(routeSelection, groups)
  const routeSummary = `${routeCount}経路・${spawnCount}体`

  function changeRouteSection(section: InkPavilionRouteSection) {
    const { groups: nextGroups } = getInkPavilionRouteData(section)
    setRouteFilters(previous => ({
      routeSection: section,
      routeSelection: nextGroups.some(group => group.entrance === previous.routeSelection) ? previous.routeSelection : 'all',
    }))
  }

  function setRouteSelection(selection: InkPavilionRouteSelection) {
    setRouteFilters(previous => ({ ...previous, routeSelection: selection }))
  }

  useEffect(() => {
    if (initial) outputButton.current?.focus({ preventScroll: true })
  }, [initial])

  useEffect(() => {
    if (activeTab === 'terrain' && showPlacement) onLoadOperators()
  }, [activeTab, onLoadOperators, showPlacement])

  function renderTerrain(boardOverlay?: ReactNode, cells: readonly MapPosition[] = [], placementLegend?: ReactNode) {
    return showRoutes
      ? <InkPavilionRouteBoard appearanceVersion={APPEARANCE} headerNote={APPEARANCE_LABEL}
          section={routeSection} selection={routeSelection} routeView={routeView}
          placement={showPlacement ? { opacity: placementRouteOpacity, cells, legend: placementLegend } : undefined}
          showTraffic routeClassVersion={INK_PAVILION_ROUTE_CLASS_DISPLAY_VERSION} onSelect={setRouteSelection} boardOverlay={boardOverlay} />
      : <InkPavilionBoard appearanceVersion={APPEARANCE} headerNote={APPEARANCE_LABEL} boardOverlay={boardOverlay}
          routeLegend={placementLegend} />
  }

  function exportImage() {
    const includeConditional = conditionalDetails.current?.open ?? false
    const outputLabel = showRouteOverlay ? ROUTE_LABEL : viewLabel(TABS, activeTab)
    const common = { kind: PAGE, dataVersion: 1, title: `${TITLE}の${outputLabel}`, includeConditional } as const
    const returnBase = {
      tab: PAGE, aggregationVersion: 'v1', includeConditional, routeSelection, routeView, routeSection, placementRouteOpacity,
      ...(showPlacement ? { showPlacement, attackRangeView, selectedOperatorId } : {}),
    } as const
    let document: GraphExportInkPavilionDocument
    let returnView: InkPavilionReturnView
    if (showRouteOverlay) {
      const selectionLabel = routeSelection === 'all' ? '全出現口' : `出現口${routeSelection}`
      const trafficVersion = routeView === 'estimate' ? INK_PAVILION_ROUTE_TRAFFIC_VERSION : INK_PAVILION_CONNECTION_TRAFFIC_VERSION
      const trafficLabel = routeView === 'estimate' ? '推定通過数' : '経由地点の通過数'
      document = {
        ...common, mode: 'routes', routeSelection, routeView, trafficVersion, appearanceVersion: APPEARANCE,
        routeSection, routeSectionVersion: INK_PAVILION_ROUTE_SECTION_VERSION, routeClassVersion: INK_PAVILION_ROUTE_CLASS_DISPLAY_VERSION,
        conditions: [INK_PAVILION_CONDITION, INK_PAVILION_WAVE_LABEL, sectionLabel, selectionLabel,
          `${trafficLabel} v${trafficVersion}`, ...(routeSection === 'all' ? [] : [`区間別経路 v${INK_PAVILION_ROUTE_SECTION_VERSION}`])],
      }
      returnView = { ...returnBase, mode: 'routes' }
    } else if (activeTab === 'waves') {
      document = {
        ...common, mode: 'waves', dataVersion: INK_PAVILION_WAVE_DATA_VERSION,
        conditions: [INK_PAVILION_WAVE_LABEL, INK_PAVILION_CONDITION, `集計データ v${INK_PAVILION_WAVE_DATA_VERSION}`],
      }
      returnView = { ...returnBase, mode: 'waves', showRoutes }
    } else {
      document = activeTab === 'terrain'
        ? { ...common, mode: 'terrain', appearanceVersion: APPEARANCE, conditions: [INK_PAVILION_CONDITION, '地形データ v1'] }
        : { ...common, mode: 'enemies', enemyClassVersion: INK_PAVILION_ENEMY_CLASS_VERSION,
          conditions: [INK_PAVILION_CONDITION, INK_PAVILION_ENEMY_SUMMARY, 'v1'] }
      returnView = activeTab === 'enemies'
        ? { ...returnBase, mode: 'enemies', showRoutes }
        : { ...returnBase, mode: 'terrain' }
    }
    setExportFailed(false)
    try {
      openGraphExport({ document, returnView })
    } catch {
      setExportFailed(true)
    }
  }

  return <PageLayout page={PAGE} addressParents={ADDRESS_PARENTS} className="map-database-page ink-pavilion-page">
    <PageOutputHeader band="breadcrumb">
      <PageBreadcrumbs parents={PARENTS} current={TITLE} />
    </PageOutputHeader>
    <PageOutputTabs {...tabProps} withBand tabs={TABS} label={TITLE + 'の表示'} onChange={setTab}
      format={activeTab === 'terrain' ? (terrainFormat.length ? terrainFormat : APPEARANCE_LABEL) : null}
      actions={<OpenImageOutputButton ref={outputButton} label={exportLabel} onClick={exportImage} />} />
    {exportFailed && <p role="alert" className="chart-image-save-error">グラフ出力を開けませんでした。もう一度お試しください。</p>}
    <AnalysisTabPanel {...tabProps} tab="terrain">
      <div className="ink-pavilion-route-controls">
        <div className="ink-pavilion-route-options">
          <label>
            <input type="checkbox" checked={showRoutes} onChange={event => setShowRoutes(event.currentTarget.checked)} />
            移動経路を表示
          </label>
          <label>
            <input type="checkbox" checked={showPlacement ?? false} onChange={event => setShowPlacement(event.currentTarget.checked)} />
            {PLACEMENT_LABEL}を表示
          </label>
          {showPlacement && <div className="ink-pavilion-route-control">
            <span>{ATTACK_RANGE_LABEL}</span>
            <PageViewSwitch views={INK_PAVILION_ATTACK_RANGE_VIEWS} selected={attackRangeView}
              onChange={setAttackRangeView} label={ATTACK_RANGE_LABEL} />
          </div>}
          {showRoutes && <>
            <div className="ink-pavilion-route-section">
              <span>{INK_PAVILION_WAVE_LABEL}</span>
              <PageViewSwitch views={INK_PAVILION_ROUTE_SECTION_VIEWS} selected={routeSection}
                onChange={changeRouteSection} label="出現区間" />
            </div>
            <div className="ink-pavilion-route-control">
              <span>出現口</span>
              <PageViewSwitch views={ENTRANCE_VIEWS} selected={routeSelection} onChange={setRouteSelection}
                label="出現口" disabledViews={unavailableEntrances} />
            </div>
            <div className="ink-pavilion-route-control">
              <span>経路の表示</span>
              <PageViewSwitch views={ROUTE_VIEWS} selected={routeView} onChange={setRouteView} label="経路の表示" />
            </div>
            {showPlacement && <div className="ink-pavilion-route-control">
              <span>経路を薄くする範囲</span>
              <PageViewSwitch views={INK_PAVILION_ROUTE_OPACITY_VIEWS} selected={placementRouteOpacity}
                onChange={setPlacementRouteOpacity} label="経路を薄くする範囲" />
            </div>}
          </>}
        </div>
        {showRoutes && <div className="ink-pavilion-enemy-meta" role="status">
          <span>{INK_PAVILION_CONDITION}</span><span>{sectionLabel}</span><span>{routeSummary}</span>
        </div>}
      </div>
      {showPlacement === undefined ? renderTerrain()
        : <InkPavilionPlacementPanel visible={showPlacement} renderBoard={renderTerrain} operators={operators} skills={skills}
            placementPath={[viewLabel(TABS, 'terrain'), PLACEMENT_LABEL]}
            attackRangeView={attackRangeView} selectedOperatorId={selectedOperatorId} onSelectOperator={setSelectedOperatorId}
            loading={operatorsLoading} error={operatorError} onRetry={onRetryOperators} />}
    </AnalysisTabPanel>
    <AnalysisTabPanel {...tabProps} tab="enemies">
      <div className="ink-pavilion-enemy-meta"><span>{INK_PAVILION_CONDITION}</span><span>{INK_PAVILION_ENEMY_SUMMARY}</span></div>
      <MapEnemyTable detail={detail} index={index} heading="出現敵" enemyClassForId={getInkPavilionEnemyClass} />
      <details className="ink-pavilion-conditional" ref={conditionalDetails} open={initial?.includeConditional ?? false}>
        <summary>{INK_PAVILION_CONDITIONAL_TITLE} <span>{conditionalEnemies.length}種</span></summary>
        <InkPavilionConditionalEnemyTable showEnemyClass />
      </details>
    </AnalysisTabPanel>
    <AnalysisTabPanel {...tabProps} tab="waves">
      <div className="map-wave-overview ink-pavilion-wave-overview">
        <h2>{INK_PAVILION_WAVE_LABEL}</h2><span>{INK_PAVILION_CONDITION}</span>
      </div>
      <InkPavilionWaveTable />
    </AnalysisTabPanel>
  </PageLayout>
}
