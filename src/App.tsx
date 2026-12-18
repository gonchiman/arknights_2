import { Activity, lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AppHomeLink } from './components/AppHomeLink'
import { AppSidebar } from './components/AppSidebar'
import { PageToolsTarget } from './components/PageToolSidebar'
import { HomePage } from './components/HomePage'
import { ArchivePage } from './components/ArchivePage'
import { MechAccordLabPage, NormalEliteLabPage, PhysicalArtsLabPage } from './components/PhysicalArtsLabPage'
import { LabNotebookPage } from './components/LabNotebookPage'
import { LabNotebookLink } from './components/LabNotebookLink'
import { Dc3HomePage } from './components/Dc3HomePage'
import { DamageCalculator } from './components/DamageCalculator'
import { DamageCalculatorTwo } from './components/DamageCalculatorTwo'
import { DamageCalculatorThree } from './components/DamageCalculatorThree'
import { DamageCalculatorThreeCoveragePage } from './components/DamageCalculatorThreeCoveragePage'
import DamageCalculatorThreeComparisonPage from './components/DamageCalculatorThreeComparisonPage'
import DamageCalculatorThreeAttributePage from './components/DamageCalculatorThreeAttributePage'
import DamageThreeSkillAttributeMatrixPage from './components/DamageThreeSkillAttributeMatrixPage'
import PhysicalArtsComparisonPage from './components/PhysicalArtsComparisonPage'
import { ManualDamageVerificationPage } from './components/ManualDamageVerificationPage'
import { DataSourcesPage } from './components/DataSourcesPage'
import { CodeAnalysisPage } from './components/CodeAnalysisPage'
import { GoldenglowGuidePage } from './components/GoldenglowGuidePage'
import { GoldenglowHomePage } from './components/GoldenglowHomePage'
import { SurtrHomePage } from './components/SurtrHomePage'
import { SurtrS3Page } from './components/SurtrS3Page'
import { SurtrTotalDamagePage } from './components/SurtrTotalDamagePage'
import { SurtrS3ComparisonPage } from './components/SurtrS3ComparisonPage'
import { SurtrSkillComparisonPage } from './components/SurtrSkillComparisonPage'
import { SurtrDurationPage } from './components/SurtrDurationPage'
import { SurtrRemnantAttacksPage } from './components/SurtrRemnantAttacksPage'
import { GoldenglowPerformancePage } from './components/GoldenglowPerformancePage'
import { GoldenglowTargetSwitchPage } from './components/GoldenglowTargetSwitchPage'
import { GoldenglowTargetSwitchTwoPage } from './components/GoldenglowTargetSwitchTwoPage'
import { GoldenglowTargetSwitchThreePage } from './components/GoldenglowTargetSwitchThreePage'
import { GoldenglowTrialBenchmarkPage } from './components/GoldenglowTrialBenchmarkPage'
import { EnemyAnalysis } from './components/EnemyAnalysis'
import { EnemyDatabase } from './components/EnemyDatabase'
import { OperatorComparison } from './components/OperatorComparison'
import { OperatorDatabase } from './components/OperatorDatabase'
import { OperatorDetailModal } from './components/OperatorDetailModal'
import { OperatorProfileModal } from './components/OperatorProfileModal'
import { OperatorDetailPage } from './components/OperatorDetailPage'
import { PageBreadcrumbs, type PageBreadcrumbsProps } from './components/PageBreadcrumbs'
import type { OpenOperatorDetail } from './components/OperatorDetailLink'
import { SkillDirectory } from './components/SkillDirectory'
import { SkillCoarseClassificationPage } from './components/SkillCoarseClassificationPage'
import { TalentCoarseClassificationPage } from './components/TalentCoarseClassificationPage'
import { TraitCoarseClassificationPage } from './components/TraitCoarseClassificationPage'
import { TraitStructurePage } from './components/TraitStructurePage'
import { TalentStructurePage } from './components/TalentStructurePage'
import { SkillEffectsPage } from './components/SkillEffectsPage'
import { SkillSummaryPage } from './components/SkillSummaryPage'
import { SkillStructurePage } from './components/SkillStructurePage'
import StructureCoveragePage from './components/StructureCoveragePage'
import { SkillJsonPage } from './components/SkillJsonPage'
import { SkillJsonOverviewPage } from './components/SkillJsonOverviewPage'
import { SlideMakerPage } from './components/SlideMakerPage'
import { loadOperatorAndSkillRecords, type OperatorAndSkillRecords } from './lib/arknightsData'
import { applyManualClassification } from './lib/classifier'
import { ARKNIGHTS_GAMEDATA_REPOSITORY } from './lib/dataSources'
import { buildOperatorDatabaseRecords } from './lib/operatorDatabase'
import { createDamageCalculatorThreeHash, createDamageCalculatorThreeAttributeHash, createOperatorDetailHash, parseHashRoute, type AppRoute } from './lib/routes'
import { APP_NAV_ITEMS, ARCHIVE_ITEM, DC3_DETAIL_ITEM, DC3_LEGACY_ITEM, DC3_PAGE_PARENTS, getStandardPageTitle, GOLDENGLOW_ANALYSIS_ITEMS, GOLDENGLOW_HOME_LINK, HOME_LINK, SURTR_ANALYSIS_ITEMS, SURTR_HOME_LINK, type NavigationPage } from './lib/navigation'
import { GOLDENGLOW_OPERATOR_ID } from './lib/goldenglowExplosion'
import { PanelStateScope } from './lib/PanelStateScope'
import {
  ACTIVATION_TRIGGERS,
  DAMAGE_COMPONENT_TYPES,
  EFFECT_WINDOWS,
  SKILL_CONDITION_TYPES,
  type ActivationTriggerType,
  type DamageComponentType,
  type EffectWindowType,
  type SkillClassificationOverride,
  type SkillConditionType,
} from './types/skill'
import './index.css'
import './navigation.css'

const OVERRIDE_STORAGE_KEY = 'arknights-skill-classification-overrides-v2'
const GoldenglowSingleTrialPage = lazy(() => import('./components/GoldenglowSingleTrialPage').then((module) => ({ default: module.GoldenglowSingleTrialPage })))
const IntegratedStrategiesPage = lazy(() => import('./components/IntegratedStrategiesPage').then((module) => ({ default: module.IntegratedStrategiesPage })))
const MapDatabase = lazy(() => import('./components/MapDatabase').then((module) => ({ default: module.MapDatabase })))
const TdMapPage = lazy(() => import('./components/TdMapPage'))
const InkPavilionPage = lazy(() => import('./components/InkPavilionPage'))
const EnemyDatabase2 = lazy(() => import('./components/EnemyDatabase2').then((module) => ({ default: module.EnemyDatabase2 })))
const EnemyMapCoveragePage = lazy(() => import('./components/EnemyMapCoveragePage').then((module) => ({ default: module.EnemyMapCoveragePage })))
const EnemyWikiStatsPage = lazy(() => import('./components/EnemyWikiStatsPage').then((module) => ({ default: module.EnemyWikiStatsPage })))
const MainEnemyTrendsPage = lazy(() => import('./components/MainEnemyTrendsPage').then((module) => ({ default: module.MainEnemyTrendsPage })))
const MainStoryEnemySpawnsPage = lazy(() => import('./components/MainStoryEnemySpawnsPage').then((module) => ({ default: module.MainStoryEnemySpawnsPage })))
const EnemyRegressionPage = lazy(() => import('./components/EnemyRegressionPage').then((module) => ({ default: module.EnemyRegressionPage })))
const EnemyImmunityPage = lazy(() => import('./components/EnemyImmunityPage'))
const DamageThreePowerByYearPage = lazy(() => import('./components/DamageThreePowerByYearPage'))
const EnemyRatingPairsPage = lazy(() => import('./components/EnemyRatingPairsPage').then((module) => ({ default: module.EnemyRatingPairsPage })))
const EnemyDefenseResistancePage = lazy(() => import('./components/EnemyDefenseResistancePage').then((module) => ({ default: module.EnemyDefenseResistancePage })))
const PhysicalArtsVotesPage = lazy(() => import('./components/PhysicalArtsVotesPage'))
const SkillStageDefinitionsPage = lazy(() => import('./components/SkillStageDefinitionsPage').then(module => ({ default: module.SkillStageDefinitionsPage })))
const PhysicalArtsRelativeDamageMarginPage = lazy(() => import('./components/PhysicalArtsRelativeDamageMarginPage'))
const PhysicalArtsEnemyDamageTotalsPage = lazy(() => import('./components/PhysicalArtsEnemyDamageTotalsPage'))
const PhysicalArtsOperatorCoveragePage = lazy(() => import('./components/PhysicalArtsOperatorCoveragePage'))
const PhysicalArtsEnemyDamagePage = lazy(() => import('./components/PhysicalArtsEnemyDamagePage'))
const PhysicalArtsEnemyStatLevelPage = lazy(() => import('./components/PhysicalArtsEnemyStatLevelPage'))
const GgS3DistributionPage = lazy(() => import('./components/GgS3DistributionPage'))
const NormalEliteStatsPage = lazy(() => import('./components/NormalEliteStatsPage'))
const NormalEliteStandardizedPage = lazy(() => import('./components/NormalEliteStandardizedPage'))
const NormalEliteConversionPage = lazy(() => import('./components/NormalEliteConversionPage'))
const NormalEliteBubblesPage = lazy(() => import('./components/NormalEliteBubblesPage'))
const NormalEliteRankSpawnsPage = lazy(() => import('./components/NormalEliteRankSpawnsPage'))
const GraphExportPage = lazy(() => import('./components/GraphExportPage'))
const PageDefaultsPage = import.meta.env.DEV ? lazy(() => import('./components/PageDefaultsPage')) : null
const EnemyDefenseResistanceFormulaPage = lazy(() => import('./components/EnemyDefenseResistanceFormulaPage').then((module) => ({ default: module.EnemyDefenseResistanceFormulaPage })))
const BarChartWorkbenchPage = lazy(() => import('./components/BarChartWorkbenchPage').then((module) => ({ default: module.BarChartWorkbenchPage })))
const OperatorPcaPage = lazy(() => import('./components/OperatorPcaPage').then((module) => ({ default: module.OperatorPcaPage })))
const OperatorPcaFourStatsPage = lazy(() => import('./components/OperatorPcaFourStatsPage').then((module) => ({ default: module.OperatorPcaFourStatsPage })))
const OperatorWikiViewsPage = lazy(() => import('./components/OperatorWikiViewsPage').then((module) => ({ default: module.OperatorWikiViewsPage })))
const OperatorSdPage = lazy(() => import('./components/OperatorSdPage'))
const SkillKMeansPage = lazy(() => import('./components/SkillKMeansPage').then((module) => ({ default: module.SkillKMeansPage })))
const SkillDpsAnalysisPage = lazy(() => import('./components/SkillDpsAnalysisPage'))
const SkillNumericStatisticsPage = lazy(() => import('./components/SkillNumericStatisticsPage'))
const AttributeEffectCatalogPage = lazy(() => import('./components/AttributeEffectCatalogPage').then(module => ({ default: module.AttributeEffectCatalogPage })))
const SkillHdbscanPage = lazy(() => import('./components/SkillHdbscanPage').then((module) => ({ default: module.SkillHdbscanPage })))
const SkillHierarchicalPage = lazy(() => import('./components/SkillHierarchicalPage').then((module) => ({ default: module.SkillHierarchicalPage })))
type BaseAppRoute = Exclude<AppRoute, { view: 'operator-detail' }>

type Dc3Route = Extract<AppRoute, { view: 'damage-three' | 'dc3-legacy' | 'damage-three-comparison' | 'damage-three-coverage' }>
function isDc3Route(route: AppRoute): route is Dc3Route {
  return route.view === 'damage-three' || route.view === 'dc3-legacy'
    || route.view === 'damage-three-comparison' || route.view === 'damage-three-coverage'
}

function isDirectoryOrLabInfoPage(view: AppRoute['view']) {
  return view === 'home' || view === 'archive' || view === 'dc3-home' || view === 'lab-notebook' || view === 'lab-script'
    || view === 'skill-stage-definitions' || view === 'page-defaults' || view === 'operator-sd'
    || view === 'physical-arts-lab' || view === 'normal-elite-lab' || view === 'mech-accord-lab'
}

function isNormalEliteAnalysisPage(view: AppRoute['view']) {
  return view === 'normal-elite-stats' || view === 'normal-elite-standardized' || view === 'normal-elite-conversion'
    || view === 'normal-elite-bubbles' || view === 'normal-elite-rank-spawns'
}

interface OperatorDirectoryPosition {
  top: number
  tableTop: number
  tableLeft: number
  trigger: HTMLElement | null
}

export default function App() {
  const [{ rows, operators: talentOperators, operatorAppellations }, setOperatorData] = useState<OperatorAndSkillRecords>({
    rows: [], operators: [], operatorAppellations: new Map(),
  })
  const [route, setRoute] = useState<AppRoute>(() => parseHashRoute(window.location.hash))
  const [operatorDirectoryVisited, setOperatorDirectoryVisited] = useState(route.view === 'operators')
  const [dc3Route, setDc3Route] = useState<Dc3Route | null>(isDc3Route(route) ? route : null)
  const currentRouteRef = useRef(route)
  const operatorDirectoryPositionRef = useRef<OperatorDirectoryPosition | null>(null)
  const [detailBackgroundRoute, setDetailBackgroundRoute] = useState<BaseAppRoute | null>(null)
  const [overrides, setOverrides] = useState<Record<string, SkillClassificationOverride>>(loadOverrides)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [toolsContainer, setToolsContainer] = useState<HTMLDivElement | null>(null)
  const [footerContainer, setFooterContainer] = useState<HTMLElement | null>(null)
  const sidebarToggleRef = useRef<HTMLButtonElement>(null)
  const detailBackgroundRouteRef = useRef<BaseAppRoute | null>(null)
  const detailTriggerRef = useRef<HTMLAnchorElement | null>(null)
  const skillDataRequestStarted = useRef(false)

  const load = async () => {
    setLoading(true)
    setError(null)
    try {
      setOperatorData(await loadOperatorAndSkillRecords())
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '不明なエラーが発生しました。')
    } finally {
      setLoading(false)
    }
  }

  function requestOperatorData() {
    if (skillDataRequestStarted.current) return
    skillDataRequestStarted.current = true
    void load()
  }

  useEffect(() => {
    if (route.view === 'graph-export' || isNormalEliteAnalysisPage(route.view) || route.view === 'gg-s3-distribution' || route.view === 'physical-arts-enemy-stat-level' || route.view === 'physical-arts-relative-damage-margin' || route.view === 'physical-arts-enemy-damage-totals' || isDirectoryOrLabInfoPage(route.view) || route.view === 'bar-chart-workbench' || route.view === 'enemies' || route.view === 'enemies-2' || route.view === 'enemy-analysis' || route.view === 'enemy-regression' || route.view === 'enemy-immunities' || route.view === 'enemy-rating-pairs' || route.view === 'enemy-defense-resistance' || route.view === 'enemy-defense-resistance-formula' || route.view === 'enemy-map-coverage' || route.view === 'enemy-wiki-stats' || route.view === 'main-enemy-trends' || route.view === 'main-enemy-spawns' || route.view === 'maps' || route.view === 'td-maps' || route.view === 'ink-pavilion' || route.view === 'roguelike' || route.view === 'sources' || route.view === 'code-analysis' || route.view === 'slide-maker' || route.view === 'damage-verification' || route.view === 'physical-arts-comparison' || route.view === 'goldenglow-home' || route.view === 'surtr-home' || skillDataRequestStarted.current) return
    requestOperatorData()
  }, [route.view])
  useEffect(() => {
    const handleHashChange = () => {
      const nextRoute = parseHashRoute(window.location.hash)
      const previousRoute = currentRouteRef.current
      currentRouteRef.current = nextRoute
      if (nextRoute.view === 'operators') setOperatorDirectoryVisited(true)
      if (isDc3Route(nextRoute)) {
        // Breadcrumbs can return to the bare URL after opening a skill-specific link.
        const returning = previousRoute.view === 'operator-detail' || previousRoute.view === 'graph-export'
        setDc3Route(current => returning && current?.view === nextRoute.view
          && (nextRoute.view === 'damage-three' || nextRoute.view === 'dc3-legacy')
          && !nextRoute.selection ? current : nextRoute)
      } else if (nextRoute.view !== 'graph-export') {
        setDc3Route(current => nextRoute.view === 'operator-detail' && nextRoute.source === current?.view ? current : null)
      }
      if (previousRoute.view === 'operators' && nextRoute.view === 'operator-detail') {
        const table = document.querySelector<HTMLElement>('.operator-database-table-wrap')
        operatorDirectoryPositionRef.current = {
          top: window.scrollY,
          tableTop: table?.scrollTop ?? 0,
          tableLeft: table?.scrollLeft ?? 0,
          trigger: document.activeElement instanceof HTMLElement ? document.activeElement : null,
        }
      }
      const closingOverlay = detailBackgroundRouteRef.current !== null

      detailBackgroundRouteRef.current = null
      setDetailBackgroundRoute(null)
      setRoute(nextRoute)
      setSidebarOpen(false)

      if (closingOverlay) {
        const trigger = detailTriggerRef.current
        detailTriggerRef.current = null
        window.requestAnimationFrame(() => {
          if (trigger?.isConnected) trigger.focus({ preventScroll: true })
        })
        return
      }

      if (nextRoute.view === 'operators' && previousRoute.view === 'operator-detail' && operatorDirectoryPositionRef.current) {
        const position = operatorDirectoryPositionRef.current
        window.requestAnimationFrame(() => {
          const table = document.querySelector<HTMLElement>('.operator-database-table-wrap')
          if (table) {
            table.scrollTop = position.tableTop
            table.scrollLeft = position.tableLeft
          }
          if (position.trigger?.isConnected) position.trigger.focus({ preventScroll: true })
          window.scrollTo({ top: position.top, behavior: 'instant' })
        })
        return
      }

      window.scrollTo({ top: 0, behavior: 'instant' })
    }
    window.addEventListener('hashchange', handleHashChange)
    return () => window.removeEventListener('hashchange', handleHashChange)
  }, [])

  const closeSidebar = useCallback(() => {
    setSidebarOpen(false)
    window.requestAnimationFrame(() => sidebarToggleRef.current?.focus({ preventScroll: true }))
  }, [])

  useEffect(() => {
    if (!sidebarOpen) return
    const previousOverflow = document.body.style.overflow
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      event.stopImmediatePropagation()
      closeSidebar()
    }

    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', handleKeyDown, { capture: true })
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKeyDown, { capture: true })
    }
  }, [sidebarOpen, closeSidebar])

  const classifiedRows = useMemo(() => rows.map((row) => ({
    ...row,
    classification: applyManualClassification(row.classification, overrides[row.id]),
  })), [rows, overrides])
  const operatorRecords = useMemo(
    () => buildOperatorDatabaseRecords(classifiedRows),
    [classifiedRows],
  )
  const detailOperator = route.view === 'operator-detail'
    ? operatorRecords.find((operator) => operator.operatorId === route.operatorId) ?? null
    : null
  const detailOperatorSkills = route.view === 'operator-detail'
    ? classifiedRows
      .filter((skill) => skill.operatorId === route.operatorId)
      .sort((a, b) => a.skillIndex - b.skillIndex || a.skillName.localeCompare(b.skillName, 'ja'))
    : []

  const updateOverride = (skillId: string, override: SkillClassificationOverride | null) => {
    setOverrides((current) => {
      const next = { ...current }
      if (override && Object.keys(override).length > 0) next[skillId] = override
      else delete next[skillId]
      localStorage.setItem(OVERRIDE_STORAGE_KEY, JSON.stringify(next))
      return next
    })
  }

  const openOperatorDetail: OpenOperatorDetail = (operatorId, trigger) => {
    if (route.view === 'operator-detail') {
      window.location.hash = createOperatorDetailHash(operatorId)
      return
    }

    detailTriggerRef.current = trigger
    detailBackgroundRouteRef.current = route
    setDetailBackgroundRoute(route)
    window.history.pushState(null, '', createOperatorDetailHash(operatorId))
    currentRouteRef.current = { view: 'operator-detail', operatorId }
    setRoute({ view: 'operator-detail', operatorId })
    setSidebarOpen(false)
  }

  const closeOperatorDetail = () => {
    if (detailBackgroundRouteRef.current) window.history.back()
  }

  const displayedRoute = detailBackgroundRoute ?? route
  const isGoldenglowAnalysis = GOLDENGLOW_ANALYSIS_ITEMS.some((item) => item.id === displayedRoute.view)
  const isSurtrAnalysis = SURTR_ANALYSIS_ITEMS.some((item) => item.id === displayedRoute.view)
  const isGoldenglowOperatorDetail = displayedRoute.view === 'operator-detail'
    && displayedRoute.operatorId === GOLDENGLOW_OPERATOR_ID
    && displayedRoute.source === 'goldenglow-home'
  const isSurtrOperatorDetail = displayedRoute.view === 'operator-detail'
    && displayedRoute.operatorId === 'char_350_surtr'
    && displayedRoute.source === 'surtr-home'
  const calculatorSource = displayedRoute.view === 'operator-detail'
    && (displayedRoute.source === 'damage-three' || displayedRoute.source === 'dc3-legacy')
    ? displayedRoute.source : undefined
  const operatorBreadcrumbs: PageBreadcrumbsProps | undefined = isGoldenglowOperatorDetail
    ? { parents: [GOLDENGLOW_HOME_LINK], current: 'オペレーター情報' }
    : isSurtrOperatorDetail
      ? { parents: [SURTR_HOME_LINK], current: 'オペレーター情報' }
      : calculatorSource
        ? { parents: calculatorSource === 'dc3-legacy' ? [HOME_LINK, ARCHIVE_ITEM, DC3_LEGACY_ITEM]
          : [...DC3_PAGE_PARENTS, DC3_DETAIL_ITEM], current: 'オペレーター情報' }
        : undefined
  const activeNavigationPage: NavigationPage = displayedRoute.view === 'operator-detail'
    ? isGoldenglowOperatorDetail ? 'goldenglow-home' : isSurtrOperatorDetail ? 'surtr-home' : calculatorSource ?? 'operators'
    : displayedRoute.view === 'skill-json-overview'
      ? 'skill-json'
      : isGoldenglowAnalysis
        ? 'goldenglow-home'
        : isSurtrAnalysis
          ? 'surtr-home'
          : displayedRoute.view
  const activeNavigationItem = activeNavigationPage === 'home' ? HOME_LINK : APP_NAV_ITEMS.find((item) => item.id === activeNavigationPage)
  const pageTitle = getStandardPageTitle(displayedRoute.view)
  const TopbarTitle = pageTitle ? 'h1' : 'span'

  return (
    <div className="app-shell">
      <AppSidebar activePage={activeNavigationPage} open={sidebarOpen} onClose={closeSidebar} />

      <div className="app-main" inert={sidebarOpen ? true : undefined}>
        <header className="app-topbar">
          <div className="app-topbar-navigation">
            <button
              ref={sidebarToggleRef}
              className="sidebar-toggle"
              type="button"
              aria-controls="app-sidebar"
              aria-expanded={sidebarOpen}
              onClick={() => setSidebarOpen(true)}
            >
              <span className="sidebar-toggle-icon" aria-hidden="true"><i /><i /><i /></span>
              <span>Menu</span>
            </button>
            <AppHomeLink className="app-topbar-brand" activePage={activeNavigationPage} />
          </div>
          <TopbarTitle className="app-topbar-title">{pageTitle ?? activeNavigationItem?.label}</TopbarTitle>
          <div className="app-topbar-tools">
            <div ref={setToolsContainer} />
            <LabNotebookLink page={activeNavigationPage} />
          </div>
        </header>

        <main className="app-content">
        <PageToolsTarget.Provider value={toolsContainer}>
        <PanelStateScope.Provider value={displayedRoute.view}>
        {error && displayedRoute.view !== 'graph-export' && displayedRoute.view !== 'physical-arts-votes' && displayedRoute.view !== 'physical-arts-operator-coverage' && displayedRoute.view !== 'physical-arts-enemy-damage' && !isNormalEliteAnalysisPage(displayedRoute.view) && displayedRoute.view !== 'gg-s3-distribution' && displayedRoute.view !== 'physical-arts-enemy-stat-level' && displayedRoute.view !== 'physical-arts-relative-damage-margin' && displayedRoute.view !== 'physical-arts-enemy-damage-totals' && displayedRoute.view !== 'attribute-effects' && displayedRoute.view !== 'skill-numeric-statistics' && displayedRoute.view !== 'skill-dps-analysis' && displayedRoute.view !== 'damage-three-power-by-year' && !isDirectoryOrLabInfoPage(displayedRoute.view) && displayedRoute.view !== 'bar-chart-workbench' && displayedRoute.view !== 'enemies' && displayedRoute.view !== 'enemies-2' && displayedRoute.view !== 'enemy-analysis' && displayedRoute.view !== 'enemy-regression' && displayedRoute.view !== 'enemy-immunities' && displayedRoute.view !== 'enemy-rating-pairs' && displayedRoute.view !== 'enemy-defense-resistance' && displayedRoute.view !== 'enemy-defense-resistance-formula' && displayedRoute.view !== 'enemy-map-coverage' && displayedRoute.view !== 'enemy-wiki-stats' && displayedRoute.view !== 'main-enemy-trends' && displayedRoute.view !== 'main-enemy-spawns' && displayedRoute.view !== 'maps' && displayedRoute.view !== 'td-maps' && displayedRoute.view !== 'ink-pavilion' && displayedRoute.view !== 'roguelike' && displayedRoute.view !== 'sources' && displayedRoute.view !== 'code-analysis' && displayedRoute.view !== 'slide-maker' && displayedRoute.view !== 'damage-verification' && displayedRoute.view !== 'physical-arts-comparison' && displayedRoute.view !== 'goldenglow-home' && displayedRoute.view !== 'surtr-home' && displayedRoute.view !== 'surtr-s3' && displayedRoute.view !== 'surtr-s3-comparison' && displayedRoute.view !== 'surtr-skill-comparison' && displayedRoute.view !== 'surtr-total-damage' && displayedRoute.view !== 'surtr-duration' && displayedRoute.view !== 'surtr-remnant-attacks' && displayedRoute.view !== 'goldenglow-guide' && displayedRoute.view !== 'goldenglow-performance' && displayedRoute.view !== 'goldenglow-target-switch' && displayedRoute.view !== 'goldenglow-target-switch-two' && displayedRoute.view !== 'goldenglow-target-switch-three' && displayedRoute.view !== 'goldenglow-single-trial' && displayedRoute.view !== 'goldenglow-trial-benchmark' && <section className="error-box" role="alert">{error}</section>}

        {/* Keep the directory mounted while viewing a detail page so filters, sort and charts survive returning. */}
        {operatorDirectoryVisited && (displayedRoute.view === 'operators' || displayedRoute.view === 'operator-detail') && (
          <div hidden={displayedRoute.view !== 'operators'}>
            <PanelStateScope.Provider value="operators">
              <OperatorDatabase rows={classifiedRows} loading={loading} />
            </PanelStateScope.Provider>
          </div>
        )}

        {/* Keep DC3 inputs across export and operator detail, but release dialog and scroll effects while away. */}
        {dc3Route && (
          <Activity mode={displayedRoute.view === dc3Route.view ? 'visible' : 'hidden'}>
            <PanelStateScope.Provider value={dc3Route.view} key={dc3Route.view}>
              {dc3Route.view === 'damage-three-coverage'
                ? <DamageCalculatorThreeCoveragePage rows={classifiedRows} loading={loading} onOpenOperatorDetail={openOperatorDetail} />
                : dc3Route.view === 'damage-three-comparison'
                  ? <DamageCalculatorThreeComparisonPage rows={classifiedRows} loading={loading} />
                  : <DamageCalculatorThree key={createDamageCalculatorThreeHash(dc3Route.selection)}
                    rows={classifiedRows} loading={loading} initialSelection={dc3Route.selection} archived={dc3Route.view === 'dc3-legacy'} />}
            </PanelStateScope.Provider>
          </Activity>
        )}

        {displayedRoute.view === 'home' ? (
          <HomePage />
        ) : displayedRoute.view === 'page-defaults' && PageDefaultsPage ? (
          <Suspense fallback={<p className="calculator-loading" role="status">{pageTitle}を読み込み中…</p>}>
            <PageDefaultsPage initialPage={displayedRoute.page} />
          </Suspense>
        ) : displayedRoute.view === 'physical-arts-lab' ? (
          <PhysicalArtsLabPage />
        ) : displayedRoute.view === 'normal-elite-lab' ? (
          <NormalEliteLabPage />
        ) : displayedRoute.view === 'normal-elite-stats' ? (
          <Suspense fallback={<p className="calculator-loading" role="status">ステータス比較を読み込み中…</p>}>
            <NormalEliteStatsPage key={displayedRoute.exportReturn} exportReturn={displayedRoute.exportReturn} />
          </Suspense>
        ) : displayedRoute.view === 'normal-elite-standardized' ? (
          <Suspense fallback={<p className="calculator-loading" role="status">標準化ステータス比較を読み込み中…</p>}>
            <NormalEliteStandardizedPage key={displayedRoute.exportReturn} exportReturn={displayedRoute.exportReturn} />
          </Suspense>
        ) : displayedRoute.view === 'normal-elite-conversion' ? (
          <Suspense fallback={<p className="calculator-loading" role="status">{pageTitle}を読み込み中…</p>}>
            <NormalEliteConversionPage key={displayedRoute.exportReturn} exportReturn={displayedRoute.exportReturn} />
          </Suspense>
        ) : displayedRoute.view === 'normal-elite-bubbles' ? (
          <Suspense fallback={<p className="calculator-loading" role="status">{pageTitle}を読み込み中…</p>}>
            <NormalEliteBubblesPage key={displayedRoute.exportReturn} exportReturn={displayedRoute.exportReturn} />
          </Suspense>
        ) : displayedRoute.view === 'normal-elite-rank-spawns' ? (
          <Suspense fallback={<p className="calculator-loading" role="status">{pageTitle}を読み込み中…</p>}>
            <NormalEliteRankSpawnsPage key={displayedRoute.exportReturn} exportReturn={displayedRoute.exportReturn} />
          </Suspense>
        ) : displayedRoute.view === 'mech-accord-lab' ? (
          <MechAccordLabPage />
        ) : displayedRoute.view === 'gg-s3-distribution' ? (
          <Suspense fallback={<p className="calculator-loading" role="status">攻撃倍率分布を読み込み中…</p>}>
            <GgS3DistributionPage key={displayedRoute.exportReturn} exportReturn={displayedRoute.exportReturn} />
          </Suspense>
        ) : displayedRoute.view === 'lab-notebook' || displayedRoute.view === 'lab-script' ? (
          <LabNotebookPage key={`${displayedRoute.view}:${displayedRoute.lab}`} lab={displayedRoute.lab}
            kind={displayedRoute.view === 'lab-script' ? 'script' : 'notebook'} />
        ) : displayedRoute.view === 'skill-stage-definitions' ? (
          <Suspense fallback={<p className="calculator-loading" role="status">段階定義を読み込み中…</p>}>
            <SkillStageDefinitionsPage />
          </Suspense>
        ) : displayedRoute.view === 'physical-arts-votes' ? (
          <Suspense fallback={<p className="calculator-loading" role="status">得票を読み込み中…</p>}>
            <PhysicalArtsVotesPage key={displayedRoute.exportReturn} exportReturn={displayedRoute.exportReturn}
              rows={classifiedRows} operatorAppellations={operatorAppellations}
              loading={loading} skillError={error} onRetrySkills={() => void load()} />
          </Suspense>
        ) : displayedRoute.view === 'physical-arts-relative-damage-margin' ? (
          <Suspense fallback={<p className="calculator-loading" role="status">ダメージ差の集計を読み込み中…</p>}>
            <PhysicalArtsRelativeDamageMarginPage key={displayedRoute.exportReturn} exportReturn={displayedRoute.exportReturn} />
          </Suspense>
        ) : displayedRoute.view === 'physical-arts-enemy-damage-totals' ? (
          <Suspense fallback={<p className="calculator-loading" role="status">合計ダメージの集計を読み込み中…</p>}>
            <PhysicalArtsEnemyDamageTotalsPage key={displayedRoute.exportReturn} exportReturn={displayedRoute.exportReturn} />
          </Suspense>
        ) : displayedRoute.view === 'physical-arts-operator-coverage' ? (
          <Suspense fallback={<p className="calculator-loading" role="status">集計対象を読み込み中…</p>}>
            <PhysicalArtsOperatorCoveragePage key={JSON.stringify([displayedRoute.conditions, displayedRoute.exportReturn])} exportReturn={displayedRoute.exportReturn}
              initialConditions={displayedRoute.conditions} rows={classifiedRows} roster={talentOperators}
              operatorAppellations={operatorAppellations} loading={loading} skillError={error} onRetrySkills={() => void load()} />
          </Suspense>
        ) : displayedRoute.view === 'physical-arts-enemy-damage' ? (
          <Suspense fallback={<p className="calculator-loading" role="status">ダメージ比較を読み込み中…</p>}>
            <PhysicalArtsEnemyDamagePage key={displayedRoute.exportReturn} exportReturn={displayedRoute.exportReturn}
              rows={classifiedRows} operatorAppellations={operatorAppellations}
              loading={loading} skillError={error} onRetrySkills={() => void load()} />
          </Suspense>
        ) : displayedRoute.view === 'physical-arts-enemy-stat-level' ? (
          <Suspense fallback={<p className="calculator-loading" role="status">敵の水準を読み込み中…</p>}>
            <PhysicalArtsEnemyStatLevelPage key={JSON.stringify([displayedRoute.enemyId, displayedRoute.exportReturn])}
              initialEnemyId={displayedRoute.enemyId} exportReturn={displayedRoute.exportReturn} />
          </Suspense>
        ) : displayedRoute.view === 'graph-export' ? (
          <Suspense fallback={<p className="calculator-loading" role="status">グラフ出力を読み込み中…</p>}>
            <GraphExportPage key={displayedRoute.draftId ?? 'sample'} draftId={displayedRoute.draftId} />
          </Suspense>
        ) : displayedRoute.view === 'dc3-home' ? (
          <Dc3HomePage />
        ) : displayedRoute.view === 'archive' ? (
          <ArchivePage />
        ) : displayedRoute.view === 'operator-pca' ? (
          <Suspense fallback={<p className="calculator-loading" role="status">オペレーター主成分分析を読み込み中…</p>}>
            <OperatorPcaPage rows={rows} loading={loading} onOpenOperatorDetail={openOperatorDetail} />
          </Suspense>
        ) : displayedRoute.view === 'operator-pca-two' ? (
          <Suspense fallback={<p className="calculator-loading" role="status">オペレーター主成分分析２を読み込み中…</p>}>
            <OperatorPcaFourStatsPage rows={rows} loading={loading} />
          </Suspense>
        ) : displayedRoute.view === 'operator-sd' ? (
          <Suspense fallback={<p className="calculator-loading" role="status">オペレーターSDを読み込み中…</p>}>
            <OperatorSdPage />
          </Suspense>
        ) : displayedRoute.view === 'operator-wiki-views' ? (
          <Suspense fallback={<p className="calculator-loading" role="status">Wiki 閲覧数を読み込み中…</p>}>
            <OperatorWikiViewsPage operators={operatorRecords} loading={loading} />
          </Suspense>
        ) : displayedRoute.view === 'code-analysis' ? (
          <CodeAnalysisPage />
        ) : displayedRoute.view === 'sources' ? (
          <DataSourcesPage />
        ) : displayedRoute.view === 'slide-maker' ? (
          <SlideMakerPage />
        ) : displayedRoute.view === 'damage-verification' ? (
          <ManualDamageVerificationPage />
        ) : displayedRoute.view === 'goldenglow-home' ? (
          <GoldenglowHomePage />
        ) : displayedRoute.view === 'surtr-home' ? (
          <SurtrHomePage />
        ) : displayedRoute.view === 'surtr-s3' ? (
          <SurtrS3Page rows={classifiedRows} loading={loading} error={error} onRetry={() => void load()} />
        ) : displayedRoute.view === 'surtr-s3-comparison' ? (
          <SurtrS3ComparisonPage rows={classifiedRows} loading={loading} error={error} onRetry={() => void load()} />
        ) : displayedRoute.view === 'surtr-skill-comparison' ? (
          <SurtrSkillComparisonPage rows={classifiedRows} loading={loading} error={error} onRetry={() => void load()} />
        ) : displayedRoute.view === 'surtr-total-damage' ? (
          <SurtrTotalDamagePage rows={classifiedRows} loading={loading} error={error} onRetry={() => void load()} />
        ) : displayedRoute.view === 'surtr-duration' ? (
          <SurtrDurationPage rows={classifiedRows} loading={loading} error={error} onRetry={() => void load()} />
        ) : displayedRoute.view === 'surtr-remnant-attacks' ? (
          <SurtrRemnantAttacksPage rows={classifiedRows} loading={loading} error={error} onRetry={() => void load()} />
        ) : displayedRoute.view === 'goldenglow-guide' ? (
          <GoldenglowGuidePage rows={classifiedRows} loading={loading} error={error} onRetry={() => void load()} />
        ) : displayedRoute.view === 'goldenglow-performance' ? (
          <GoldenglowPerformancePage rows={classifiedRows} loading={loading} error={error} onRetry={() => void load()} />
        ) : displayedRoute.view === 'goldenglow-target-switch' ? (
          <GoldenglowTargetSwitchPage rows={classifiedRows} loading={loading} error={error} onRetry={() => void load()} footerContainer={footerContainer} />
        ) : displayedRoute.view === 'goldenglow-target-switch-two' ? (
          <GoldenglowTargetSwitchTwoPage rows={classifiedRows} loading={loading} error={error} onRetry={() => void load()} />
        ) : displayedRoute.view === 'goldenglow-target-switch-three' ? (
          <GoldenglowTargetSwitchThreePage rows={classifiedRows} loading={loading} error={error} onRetry={() => void load()} />
        ) : displayedRoute.view === 'goldenglow-trial-benchmark' ? (
          <GoldenglowTrialBenchmarkPage rows={classifiedRows} loading={loading} error={error} onRetry={() => void load()} />
        ) : displayedRoute.view === 'goldenglow-single-trial' ? (
          <Suspense fallback={<p className="calculator-loading" role="status">単発シミュレーションを読み込み中…</p>}>
            <GoldenglowSingleTrialPage rows={classifiedRows} loading={loading} error={error} onRetry={() => void load()} footerContainer={footerContainer} />
          </Suspense>
        ) : displayedRoute.view === 'damage' ? (
          <DamageCalculator
            rows={classifiedRows}
            loading={loading}
            onOpenOperatorDetail={openOperatorDetail}
          />
        ) : displayedRoute.view === 'damage-two' ? (
          <DamageCalculatorTwo rows={classifiedRows} loading={loading} />
        ) : displayedRoute.view === 'damage-three-power-by-year' ? (
          <Suspense fallback={<p className="calculator-loading" role="status">火力水準の比較を読み込み中…</p>}>
            <DamageThreePowerByYearPage rows={classifiedRows} loading={loading} error={error} onRetry={() => void load()} />
          </Suspense>
        ) : displayedRoute.view === 'damage-three-attribute-comparison' ? (
          <PanelStateScope.Provider value="damage-three-attribute-comparison">
            <DamageCalculatorThreeAttributePage key={createDamageCalculatorThreeAttributeHash(displayedRoute.selection)}
              rows={classifiedRows} loading={loading} initialSelection={displayedRoute.selection} />
          </PanelStateScope.Provider>
        ) : displayedRoute.view === 'damage-three-skill-attribute-matrix' ? (
          <DamageThreeSkillAttributeMatrixPage rows={classifiedRows} loading={loading} />
        ) : displayedRoute.view === 'attribute-effects' ? (
          <Suspense fallback={<p className="calculator-loading" role="status">属性限定効果一覧を読み込み中…</p>}>
            <AttributeEffectCatalogPage rows={classifiedRows} operators={talentOperators} loading={loading} />
          </Suspense>
        ) : displayedRoute.view === 'physical-arts-comparison' ? (
          <PhysicalArtsComparisonPage />
        ) : displayedRoute.view === 'comparison' ? (
          <OperatorComparison
            rows={classifiedRows}
            loading={loading}
            onOpenOperatorDetail={openOperatorDetail}
          />
        ) : displayedRoute.view === 'enemies' ? (
          <EnemyDatabase />
        ) : displayedRoute.view === 'enemies-2' ? (
          <Suspense fallback={<p className="calculator-loading" role="status">敵データベース2を読み込み中…</p>}>
            <EnemyDatabase2 />
          </Suspense>
        ) : displayedRoute.view === 'enemy-analysis' ? (
          <EnemyAnalysis />
        ) : displayedRoute.view === 'enemy-regression' ? (
          <Suspense fallback={<p className="calculator-loading" role="status">敵の重回帰分析を読み込み中…</p>}>
            <EnemyRegressionPage />
          </Suspense>
        ) : displayedRoute.view === 'enemy-wiki-stats' ? (
          <Suspense fallback={<p className="calculator-loading" role="status">敵別 Wiki 集計を読み込み中…</p>}>
            <EnemyWikiStatsPage />
          </Suspense>
        ) : displayedRoute.view === 'enemy-immunities' ? (
          <Suspense fallback={<p className="calculator-loading" role="status">敵の状態異常耐性を読み込み中…</p>}>
            <EnemyImmunityPage />
          </Suspense>
        ) : displayedRoute.view === 'enemy-rating-pairs' ? (
          <Suspense fallback={<p className="calculator-loading" role="status">防御力と術耐性の組み合わせを読み込み中…</p>}>
            <EnemyRatingPairsPage />
          </Suspense>
        ) : displayedRoute.view === 'enemy-defense-resistance' ? (
          <Suspense fallback={<p className="calculator-loading" role="status">防御力と術耐性の対応を読み込み中…</p>}>
            <EnemyDefenseResistancePage />
          </Suspense>
        ) : displayedRoute.view === 'bar-chart-workbench' ? (
          <Suspense fallback={<p className="calculator-loading" role="status">棒グラフ作成を読み込み中…</p>}>
            <BarChartWorkbenchPage skills={classifiedRows} skillsLoading={loading} skillsError={error}
              requestSkills={() => {
                if (skillDataRequestStarted.current && !error) return
                skillDataRequestStarted.current = true
                void load()
              }} />
          </Suspense>
        ) : displayedRoute.view === 'enemy-defense-resistance-formula' ? (
          <Suspense fallback={<p className="calculator-loading" role="status">防御力・術耐性の対応式を読み込み中…</p>}>
            <EnemyDefenseResistanceFormulaPage />
          </Suspense>
        ) : displayedRoute.view === 'enemy-map-coverage' ? (
          <Suspense fallback={<p className="calculator-loading" role="status">集計マップ確認を読み込み中…</p>}>
            <EnemyMapCoveragePage />
          </Suspense>
        ) : displayedRoute.view === 'main-enemy-trends' ? (
          <Suspense fallback={<p className="calculator-loading" role="status">メイン敵ステータス推移を読み込み中…</p>}>
            <MainEnemyTrendsPage />
          </Suspense>
        ) : displayedRoute.view === 'main-enemy-spawns' ? (
          <Suspense fallback={<p className="calculator-loading" role="status">メインストーリーの出現敵一覧を読み込み中…</p>}>
            <MainStoryEnemySpawnsPage key={displayedRoute.exportReturn} exportReturn={displayedRoute.exportReturn} />
          </Suspense>
        ) : displayedRoute.view === 'roguelike' ? (
          <Suspense fallback={<p className="calculator-loading" role="status">統合戦略を読み込み中…</p>}>
            <IntegratedStrategiesPage />
          </Suspense>
        ) : displayedRoute.view === 'td-maps' ? (
          <Suspense fallback={<p className="calculator-loading" role="status">TDマップを読み込み中…</p>}>
            <TdMapPage stageCode={displayedRoute.stageCode} />
          </Suspense>
        ) : displayedRoute.view === 'ink-pavilion' ? (
          <Suspense fallback={<p className="calculator-loading" role="status">{pageTitle}を読み込み中…</p>}>
            <InkPavilionPage key={displayedRoute.exportReturn} exportReturn={displayedRoute.exportReturn}
              operators={talentOperators} skills={rows} operatorsLoading={loading} operatorError={error}
              onLoadOperators={requestOperatorData} onRetryOperators={() => void load()} />
          </Suspense>
        ) : displayedRoute.view === 'maps' ? (
          <Suspense fallback={<p className="calculator-loading" role="status">マップデータベースを読み込み中…</p>}>
            <MapDatabase />
          </Suspense>
        ) : displayedRoute.view === 'skills' ? (
          <SkillDirectory
            rows={classifiedRows}
            loading={loading}
            onOpenOperatorDetail={openOperatorDetail}
          />
        ) : displayedRoute.view === 'skill-classification' ? (
          <SkillCoarseClassificationPage rows={rows} loading={loading} onOpenOperatorDetail={openOperatorDetail} />
        ) : displayedRoute.view === 'skill-kmeans' ? (
          <Suspense fallback={<p className="calculator-loading" role="status">K-means 学習ラボを読み込み中…</p>}>
            <SkillKMeansPage rows={rows} loading={loading} onOpenOperatorDetail={openOperatorDetail} />
          </Suspense>
        ) : displayedRoute.view === 'skill-dps-analysis' ? (
          <Suspense fallback={<p className="calculator-loading" role="status">スキルDPS分析を読み込み中…</p>}>
            <SkillDpsAnalysisPage rows={classifiedRows} loading={loading} error={error} />
          </Suspense>
        ) : displayedRoute.view === 'skill-numeric-statistics' ? (
          <Suspense fallback={<p className="calculator-loading" role="status">スキル数値分析を読み込み中…</p>}>
            <SkillNumericStatisticsPage rows={rows} loading={loading} error={error} />
          </Suspense>
        ) : displayedRoute.view === 'skill-hdbscan' ? (
          <Suspense fallback={<p className="calculator-loading" role="status">HDBSCAN 学習ラボを読み込み中…</p>}>
            <SkillHdbscanPage rows={rows} loading={loading} onOpenOperatorDetail={openOperatorDetail} />
          </Suspense>
        ) : displayedRoute.view === 'skill-hierarchical' ? (
          <Suspense fallback={<p className="calculator-loading" role="status">階層クラスタリング 学習ラボを読み込み中…</p>}>
            <SkillHierarchicalPage rows={rows} loading={loading} onOpenOperatorDetail={openOperatorDetail} />
          </Suspense>
        ) : displayedRoute.view === 'talent-classification' ? (
          <TalentCoarseClassificationPage rows={rows} loading={loading} onOpenOperatorDetail={openOperatorDetail} />
        ) : displayedRoute.view === 'trait-classification' ? (
          <TraitCoarseClassificationPage rows={rows} loading={loading} onOpenOperatorDetail={openOperatorDetail} />
        ) : displayedRoute.view === 'trait-structure' ? (
          <TraitStructurePage rows={rows} loading={loading} initialSelection={displayedRoute.selection}
            invalidSelection={displayedRoute.invalidSelection} />
        ) : displayedRoute.view === 'structure-coverage' ? (
          <StructureCoveragePage rows={rows} loading={loading} onOpenOperatorDetail={openOperatorDetail} />
        ) : displayedRoute.view === 'talent-structure' ? (
          <TalentStructurePage rows={rows} loading={loading} initialSelection={displayedRoute.selection}
            invalidSelection={displayedRoute.invalidSelection} />
        ) : displayedRoute.view === 'skill-effects' ? (
          <SkillEffectsPage
            rows={classifiedRows}
            loading={loading}
            initialSelection={displayedRoute.selection}
          />
        ) : displayedRoute.view === 'skill-summary' ? (
          <SkillSummaryPage
            rows={classifiedRows}
            loading={loading}
            initialSelection={displayedRoute.selection}
          />
        ) : displayedRoute.view === 'skill-structure' ? (
          <SkillStructurePage
            rows={classifiedRows}
            loading={loading}
            initialSelection={displayedRoute.selection}
          />
        ) : displayedRoute.view === 'skill-json' ? (
          <SkillJsonPage
            key={displayedRoute.selection
              ? JSON.stringify(displayedRoute.selection)
              : 'skill-json-default'}
            rows={classifiedRows}
            loading={loading}
            initialSelection={displayedRoute.selection}
          />
        ) : displayedRoute.view === 'skill-json-overview' ? (
          <SkillJsonOverviewPage rows={classifiedRows} loading={loading} />
        ) : displayedRoute.view === 'operator-detail' ? (
          loading ? (
            <OperatorDetailRouteState title="オペレーター詳細を読み込んでいます" breadcrumbs={operatorBreadcrumbs} />
          ) : detailOperator ? (
            <OperatorDetailPage
              operator={detailOperator}
              comparisonOperators={operatorRecords}
              skills={detailOperatorSkills}
              overrides={overrides}
              onOverride={updateOverride}
              breadcrumbs={operatorBreadcrumbs}
            />
          ) : (
            <OperatorDetailRouteState
              title="オペレーターが見つかりません"
              description="URLに対応するオペレーターを確認できませんでした。"
              breadcrumbs={operatorBreadcrumbs}
            />
          )
        ) : null}
        </PanelStateScope.Provider>
        </PageToolsTarget.Provider>
        </main>
        <footer className="site-footer" ref={setFooterContainer}>
          <a
            href={ARKNIGHTS_GAMEDATA_REPOSITORY.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="ArknightsAssets/ArknightsGamedata を開く（新しいタブ）"
          >
            Data: {ARKNIGHTS_GAMEDATA_REPOSITORY.name} (JP)
          </a>
          <a href="#/sources">参照元とデータ利用について</a>
        </footer>
      </div>

      {route.view === 'operator-detail' && detailBackgroundRoute && detailOperator && (
        (detailBackgroundRoute.view === 'skill-classification' || detailBackgroundRoute.view === 'talent-classification' || detailBackgroundRoute.view === 'trait-classification') ? <OperatorProfileModal
          key={detailOperator.operatorId}
          operator={detailOperator}
          comparisonOperators={operatorRecords}
          skills={detailOperatorSkills}
          overrides={overrides}
          onOverride={updateOverride}
          onClose={closeOperatorDetail}
        /> : <OperatorDetailModal
          operator={detailOperator}
          comparisonOperators={operatorRecords}
          skills={detailOperatorSkills}
          overrides={overrides}
          onOverride={updateOverride}
          onClose={closeOperatorDetail}
        />
      )}
    </div>
  )
}

function OperatorDetailRouteState({
  title,
  description,
  breadcrumbs,
}: {
  title: string
  description?: string
  breadcrumbs?: PageBreadcrumbsProps
}) {
  return (
    <div className={breadcrumbs ? 'page-heading-with-breadcrumbs' : undefined}>
      {breadcrumbs && <PageBreadcrumbs {...breadcrumbs} />}
      <section className="operator-detail-route-state" role="status">
        {!breadcrumbs && <span className="page-kicker">OPERATOR DETAIL</span>}
        <h1>{title}</h1>
        {description && <p>{description}</p>}
        {!breadcrumbs && <a className="button secondary" href="#/operators">オペレーターデータベースへ戻る</a>}
      </section>
    </div>
  )
}

function loadOverrides(): Record<string, SkillClassificationOverride> {
  try {
    const value = localStorage.getItem(OVERRIDE_STORAGE_KEY)
    const parsed = value ? JSON.parse(value) as Record<string, unknown> : {}
    const result: Record<string, SkillClassificationOverride> = {}

    for (const [skillId, candidate] of Object.entries(parsed)) {
      if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) continue
      const raw = candidate as Record<string, unknown>
      const override: SkillClassificationOverride = {}

      if (isMember(raw.effectWindow, EFFECT_WINDOWS)) override.effectWindow = raw.effectWindow as EffectWindowType
      if (isMember(raw.activationTrigger, ACTIVATION_TRIGGERS)) override.activationTrigger = raw.activationTrigger as ActivationTriggerType
      if (isMemberArray(raw.damageComponents, DAMAGE_COMPONENT_TYPES)) override.damageComponents = raw.damageComponents as DamageComponentType[]
      if (isMemberArray(raw.conditions, SKILL_CONDITION_TYPES)) override.conditions = raw.conditions as SkillConditionType[]
      if (Object.keys(override).length > 0) result[skillId] = override
    }

    return result
  } catch {
    return {}
  }
}

function isMember<T extends string>(value: unknown, options: readonly T[]): value is T {
  return typeof value === 'string' && options.includes(value as T)
}

function isMemberArray<T extends string>(value: unknown, options: readonly T[]): value is T[] {
  return Array.isArray(value) && value.every((item) => isMember(item, options))
}
