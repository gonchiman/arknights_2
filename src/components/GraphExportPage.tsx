import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import type { ChartDirectoryWriter } from '../lib/chartDirectoryDestination'
import type { ChartImageFileDestination } from '../lib/chartImageDestination'
import { createChartImageFilename, withChartImageAspect } from '../lib/chartImageFilename'
import { validateChartFilename } from '../lib/chartImageFilenameValidation'
import { ENEMY_STAT_LEVEL_CHART_VIEWS } from '../lib/enemyStatLevel'
import {
  getGraphExportDirectoryDestination, getGraphExportDirectoryPicker, GRAPH_EXPORT_DIRECTORY_NAME, GraphExportDirectoryError,
  readGraphExportDirectory, selectGraphExportDirectory, type GraphExportDirectory,
} from '../lib/graphExportDirectory'
import {
  graphExportReturnHash, readGraphExportDraft, type GraphExportDocument, type GraphExportLabId,
  type GraphExportInkPavilionDocument, type GraphExportMainStorySpawnListDocument,
  type GraphExportOperatorVoteDocument, type GraphExportTableDocument, type VoteReturnView,
} from '../lib/graphExportDraft'
import {
  getSelectedVoteListChartRange, getVoteListChartRanges, initialVoteListChartRange, initialVoteListSelectionPage,
} from '../lib/graphExportVoteListRange'
import { INK_PAVILION_ROUTE_VIEW_LABELS } from '../lib/inkPavilionRoutes'
import { readLocalGraphExportLabel, writeLocalGraphExport } from '../lib/localGraphExport'
import { HOME_LINK, PHYSICAL_ARTS_ENEMY_DAMAGE_ITEM, PHYSICAL_ARTS_ENEMY_STAT_LEVEL_ITEM, PHYSICAL_ARTS_LAB_ITEM, PHYSICAL_ARTS_VOTES_ITEM, STANDARD_PAGE_TITLES } from '../lib/navigation'
import { MAX_OPERATOR_COVERAGE_IMAGE_COLUMNS, MAX_OPERATOR_COVERAGE_IMAGE_TILES } from '../lib/operatorCoverageLayout'
import { getRelativeDamageOutputLabel } from '../lib/physicalArtsRelativeDamageOutput'
import { GRAPH_EXPORT_HASH } from '../lib/routes'
import { ComparisonTableImagePreview } from './ComparisonTableImageFrame'
import { fractionalVoteNote, VOTE_DISPLAY_UNITS } from './DamageThreeOperatorVoteTables'
import {
  ChartFrameImagePreview, prepareChartImage, savePreparedChartImage,
  type DamageCalculatorThreeAttributeChartImageSnapshot,
} from './DamageCalculatorThreeAttributeChartImageDialog'
import { EnemyStatLevelLegend, EnemyStatLevelResult, enemyStatLevelCountLabel } from './EnemyStatLevelResult'
import { GG_S3_SCALE_AXIS, GgS3DistributionChart } from './GgS3DistributionChart'
import { bubblesChartImage, bubblesComposition, prepareBubbleCorrelationImage } from './GraphExportBubbles'
import { conversionComposition, ConversionDisplayOptions } from './GraphExportConversion'
import { FolderOutputTarget, FolderPreviewPicker, useFolderExport } from './GraphExportFolderBatch'
import { rankSpawnsChartImage, rankSpawnsComposition } from './GraphExportRankSpawns'
import { prepareStandardizedTableImage, standardizedChartImage, standardizedComposition } from './GraphExportStandardized'
import { GraphExportEnemyDamage } from './GraphExportEnemyDamage'
import { isDataTableDocument, prepareDataTableImage, type DataTableDocument } from './GraphExportDataTable'
import { dc3CoverageImage } from './GraphExportDc3Chart'
import { dc3CoverageRanges } from '../lib/dc3CoverageImageRanges'
import {
  GraphExportOperatorVoteChart, GraphExportOperatorVotes,
  getGraphExportOperatorVoteChartHeight, getGraphExportOperatorVotesHeight,
} from './GraphExportOperatorVotes'
import { createGraphExportVoteBreakdownImage } from './GraphExportVoteBreakdown'
import {
  getTableExportRanges, getTableRowRanges, initialTableExportRange, prepareOperatorVoteBreakdownTableImage, prepareVoteTableImage,
  VOTE_EXPORT_ASPECT, VOTE_EXPORT_HEIGHT, VOTE_EXPORT_WIDTH,
} from './GraphExportVoteTable'
import { createGraphExportVoteListChartImage } from './GraphExportVoteListChart'
import { GraphExportVoteListSelection } from './GraphExportVoteListSelection'
import { createInkPavilionEnemyImage } from './InkPavilionEnemyImage'
import { createInkPavilionRouteTimelineChartImage, INK_PAVILION_ROUTE_TIMELINE_LABEL } from './InkPavilionRouteTimelineChartImage'
import { createInkPavilionBoardChartImage } from './InkPavilionTerrainChartImage'
import { createInkPavilionWaveImage } from './InkPavilionWaveTable'
import { createMainStoryChapterSpawnChartImage } from './MainStoryChapterSpawnChart'
import { createMainStoryChapterSpawnImage } from './mainStoryChapterSpawnImage'
import { MainStoryChapterSpawnTable } from './MainStoryChapterSpawnTable'
import { MainStorySpawnExportData } from './MainStorySpawnExportData'
import { useMainStorySpawnOutput, type MainStorySpawnImageSelection } from './MainStorySpawnOutputSettings'
import { DEFAULT_CONVERSION_VISIBILITY } from './NormalEliteConversionChart'
import { OperatorCoverageGrid, OperatorCoverageLegend } from './OperatorCoverageGrid'
import { OutputImageSaveButton } from './OutputImageSaveButton'
import { PageBreadcrumbs } from './PageBreadcrumbs'
import { PageLayout, PageOutputHeader } from './PageLayout'
import { PageViewSwitch, viewLabel } from './PageViewSwitch'
import { PhysicalArtsEnemyDamageTotalsResult } from './PhysicalArtsEnemyDamageTotalsResult'
import { RelativeDamageMarginPlot, RelativeDamageMarginTable } from './PhysicalArtsRelativeDamageMarginResult'
import { generatePreparedTableImagePng, prepareComparisonTableImage, savePreparedTableImage } from './prepareComparisonTableImage'
import { SkillDamageRateHistogramChart, SKILL_DAMAGE_RATE_TITLE } from './SkillDamageRateHistogram'
import { SkillStageHistoryTable, STAGE_HISTORY_TITLE } from './SkillStageHistoryTable'
import { generateChartImageBatchPng, useImageBatchSave, type ChartImageBatchOutput } from './useChartImageBatchSave'
import './GraphExportPage.css'

const PAGE = STANDARD_PAGE_TITLES['graph-export']
const SETTINGS = '出力設定'
const PREVIEW = 'プレビュー'
const COMPOSITION = '画像の構成'
const INK_PAVILION_MODE_LABELS: Record<GraphExportInkPavilionDocument['mode'], string> = {
  terrain: '地形', enemies: '出現敵', routes: '移動経路', waves: 'ウェーブ',
}
const VOTE_COMPOSITIONS = [['combined', '棒グラフ＋テーブル'], ['chart', '棒グラフのみ'], ['table', 'テーブルのみ']] as const
const INK_PAVILION_ROUTE_COMPOSITIONS = [
  ['current', '表示中の経路'], ['timeline', INK_PAVILION_ROUTE_TIMELINE_LABEL],
] as const
const ASPECT_RATIO = VOTE_EXPORT_WIDTH / VOTE_EXPORT_HEIGHT
const IMAGE_SIZE = `${VOTE_EXPORT_WIDTH.toLocaleString('ja-JP')} × ${VOTE_EXPORT_HEIGHT.toLocaleString('ja-JP')} px（16:9）`
const LAB_DIRECTORIES: Record<GraphExportLabId, string> = { 'physical-arts': PHYSICAL_ARTS_LAB_ITEM.label }
type FileAction = 'save' | 'change'
type VoteComposition = typeof VOTE_COMPOSITIONS[number][0]
type InkPavilionRouteComposition = typeof INK_PAVILION_ROUTE_COMPOSITIONS[number][0]
type FileFormat = 'png' | 'zip'
type FilenameKey = FileFormat | `${VoteComposition | InkPavilionRouteComposition}:${FileFormat}`
type BatchOutput = ChartImageBatchOutput | { filename: string; prepared: ReturnType<typeof prepareVoteTableImage> }
const SAMPLE: GraphExportDocument = {
  kind: 'vote-breakdown',
  title: 'スルト S1 レーヴァテインの得票内訳',
  votes: { physicalWins: 7229, ties: 901, artsWins: 3279, count: 11409 },
  conditions: ['集計版 v12', 'メインストーリー', 'スキル単位', '属性限定効果を除外', '全出力型', '出現回数 11,409'],
}

function canChooseVoteComposition(document: GraphExportDocument) {
  return document.kind === 'operator-vote-breakdown' || (document.kind === 'vote-table' && document.table.view !== 'operator-detail')
}

function isInkPavilionRouteExport(document: GraphExportDocument): document is Extract<GraphExportInkPavilionDocument, { mode: 'routes' }> {
  return document.kind === 'ink-pavilion' && document.mode === 'routes'
}

function operatorVoteFilenameParts(document: GraphExportOperatorVoteDocument, composition: VoteComposition) {
  return [
    viewLabel(VOTE_COMPOSITIONS, composition),
    ...document.conditions,
    ...(document.footerConditions ?? []),
    ...(composition === 'chart' ? [] : [viewLabel(VOTE_DISPLAY_UNITS, document.unit)]),
  ]
}

function voteListFilenameParts(document: GraphExportTableDocument, composition: VoteComposition, rangeLabel?: string) {
  const conditions = document.filenameConditions ?? document.conditions
  const table = document.table
  const hiddenUnit = composition === 'chart' && 'unit' in table ? viewLabel(VOTE_DISPLAY_UNITS, table.unit) : null
  return [
    ...(rangeLabel ? [rangeLabel] : []),
    viewLabel(VOTE_COMPOSITIONS, composition),
    ...conditions.filter(condition => condition !== hiddenUnit),
  ]
}

function prepareBatchChart(key: string, image: DamageCalculatorThreeAttributeChartImageSnapshot): ChartImageBatchOutput {
  const { frameProps, output } = prepareChartImage(image, VOTE_EXPORT_ASPECT)
  const filename = withChartImageAspect(createChartImageFilename(image.title, image.filenameParts), ASPECT_RATIO)
  return { key, frame: frameProps, output, filename }
}

function prepareBatchTable(prepared: ReturnType<typeof prepareComparisonTableImage>) {
  return { prepared, filename: withChartImageAspect(prepared.filename, ASPECT_RATIO) }
}

function createGraphExportImage(
  document: Exclude<GraphExportDocument, GraphExportTableDocument | GraphExportMainStorySpawnListDocument
    | DataTableDocument | { kind: 'skill-stage-history' | 'normal-elite-boxplot' | 'normal-elite-conversion' | 'dc3-coverage' }>,
  composition: VoteComposition,
  coveragePage: number | null,
): DamageCalculatorThreeAttributeChartImageSnapshot | null {
  if (document.kind === 'ink-pavilion') {
    return document.mode === 'terrain' || document.mode === 'routes' ? createInkPavilionBoardChartImage(document) : null
  }
  if (document.kind === 'main-story-chapter-spawns') {
    return document.format === 'chart' ? createMainStoryChapterSpawnChartImage(document.selection) : null
  }
  if (document.kind === 'normal-elite-standardized') {
    return document.selection.mode === 'chart' ? standardizedChartImage(document) : null
  }
  if (document.kind === 'normal-elite-bubbles') return document.correlations ? null : bubblesChartImage(document)
  if (document.kind === 'normal-elite-rank-spawns') return rankSpawnsChartImage(document)
  if (document.kind === 'gg-s3-distribution-chart') {
    const { title, conditions, footerConditions, bins, aggregationVersion, analysisVersion } = document
    return {
      title, conditions: conditions.slice(0, 1),
      footerNote: [...conditions.slice(1), ...footerConditions].join('・'),
      filenameParts: ['棒グラフ', ...conditions, `試算${analysisVersion}`, `敵集計${aggregationVersion}`],
      outputWidth: VOTE_EXPORT_WIDTH, naturalChartHeight: 360, axisTitle: GG_S3_SCALE_AXIS, legend: null,
      chart: size => <GgS3DistributionChart bins={bins} imagePlotSize={size} />,
    }
  }
  if (document.kind === 'operator-coverage') {
    const { tiles, columns, counts, range } = document
    const start = coveragePage === null ? 0 : coveragePage * MAX_OPERATOR_COVERAGE_IMAGE_TILES
    const maximumTiles = coveragePage === null ? undefined
      : document.filteredTiles?.slice(start, start + MAX_OPERATOR_COVERAGE_IMAGE_TILES)
    const imageTiles = maximumTiles ?? tiles
    const imageColumns = maximumTiles ? Math.min(MAX_OPERATOR_COVERAGE_IMAGE_COLUMNS, imageTiles.length) : columns
    const rowCount = Math.ceil(imageTiles.length / imageColumns)
    const total = range.total.toLocaleString('ja-JP')
    const rangeLabel = maximumTiles
      ? maximumTiles.length === range.total ? `全${total}人`
        : `全${total}人のうち${(start + 1).toLocaleString('ja-JP')}–${(start + imageTiles.length).toLocaleString('ja-JP')}人目`
      : `全${total}人のうち${range.start.toLocaleString('ja-JP')}–${range.end.toLocaleString('ja-JP')}人目`
    return {
      title: document.title,
      conditions: [...document.conditions.slice(0, 2), rangeLabel],
      footerNote: document.conditions.slice(2).join('・'),
      filenameParts: maximumTiles ? [rangeLabel, '最大密度', ...document.conditions] : [rangeLabel, ...document.conditions],
      outputWidth: VOTE_EXPORT_WIDTH,
      naturalChartHeight: maximumTiles ? rowCount * 20.5 + 6 : rowCount * 44 + 16,
      axisTitle: '',
      className: maximumTiles ? 'graph-export-operator-coverage-image is-maximum-density' : 'graph-export-operator-coverage-image',
      legend: <OperatorCoverageLegend counts={counts} />,
      chart: () => <OperatorCoverageGrid tiles={imageTiles} columns={imageColumns} />,
    }
  }
  if (document.kind === 'enemy-stat-level') {
    const conditions = [...document.conditions, `敵集計 ${document.aggregationVersion}`]
    const modeLabel = ENEMY_STAT_LEVEL_CHART_VIEWS.find(([mode]) => mode !== 'breakdown' && mode === document.chartMode)?.[1]
    return {
      title: document.title,
      conditions: [...conditions, enemyStatLevelCountLabel(document.result.total)],
      filenameParts: modeLabel ? [...conditions, modeLabel] : conditions,
      outputWidth: VOTE_EXPORT_WIDTH,
      naturalChartHeight: 360,
      axisTitle: '',
      className: 'graph-export-enemy-stat-level-image',
      legend: modeLabel ? null : <EnemyStatLevelLegend image />,
      chart: () => <EnemyStatLevelResult result={document.result} chartMode={document.chartMode} />,
    }
  }
  if (document.kind === 'enemy-damage-comparison') {
    const footerConditions = document.footerConditions ?? []
    return {
      title: document.title,
      conditions: document.conditions,
      footerNote: footerConditions.join('・'),
      filenameParts: [...document.conditions, ...footerConditions],
      outputWidth: VOTE_EXPORT_WIDTH,
      naturalChartHeight: 360,
      axisTitle: '',
      className: 'graph-export-enemy-damage-image',
      legend: null,
      chart: () => <GraphExportEnemyDamage physical={document.physical} arts={document.arts} unitLabel={document.unitLabel} />,
    }
  }
  if (document.kind === 'enemy-damage-totals') {
    const { title, conditions, footerConditions = [], result, unitLabel } = document
    return {
      title,
      conditions,
      footerNote: footerConditions.join('・'),
      filenameParts: [...conditions, unitLabel, ...footerConditions],
      outputWidth: VOTE_EXPORT_WIDTH,
      naturalChartHeight: 360,
      axisTitle: '',
      className: 'graph-export-enemy-damage-totals-image',
      legend: null,
      chart: () => <PhysicalArtsEnemyDamageTotalsResult result={result} unitLabel={unitLabel} image />,
    }
  }
  if (document.kind === 'enemy-damage-totals-histogram') {
    const { title, conditions, footerConditions = [], filenameConditions, result } = document
    return {
      title,
      conditions,
      footerNote: footerConditions.join('・'),
      filenameParts: filenameConditions ?? [...conditions, ...footerConditions],
      outputWidth: VOTE_EXPORT_WIDTH,
      naturalChartHeight: 360,
      axisTitle: '',
      className: 'graph-export-skill-damage-rate-histogram-image',
      legend: null,
      chart: () => <SkillDamageRateHistogramChart result={result} image />,
    }
  }
  if (document.kind === 'relative-damage-margin') {
    const { result, outputKind, conditions, skill } = document
    const operatorName = document.operator?.name
    const skillLabel = skill ? `S${skill.index} ${skill.name}` : undefined
    const selectionLabels = [operatorName, skillLabel].filter(label => label !== undefined)
    const outputLabel = getRelativeDamageOutputLabel(outputKind)
    return {
      title: document.title,
      conditions: [...selectionLabels, ...conditions],
      filenameParts: selectionLabels.length
        ? [...selectionLabels, outputLabel, ...conditions.filter(condition => condition !== outputLabel)]
        : conditions,
      outputWidth: VOTE_EXPORT_WIDTH,
      naturalChartHeight: 360,
      axisTitle: '',
      className: 'graph-export-relative-damage-image',
      legend: null,
      chart: () => <div className="graph-export-relative-damage-content">
        <RelativeDamageMarginPlot result={result} outputKind={outputKind} operatorName={operatorName} skillLabel={skillLabel} image />
        <RelativeDamageMarginTable result={result} operatorName={operatorName} skillLabel={skillLabel} />
      </div>,
    }
  }
  if (document.kind === 'operator-vote-breakdown') {
    if (composition === 'table') return null
    const chartOnly = composition === 'chart'
    const { operator, unit } = document
    const voteNote = chartOnly ? undefined : fractionalVoteNote([operator.votes, ...operator.skills.map(skill => skill.votes)], unit)
    return {
      title: document.title,
      conditions: document.conditions,
      footerNote: [document.footerConditions?.join('・'), voteNote].filter(Boolean).join('\n'),
      filenameParts: operatorVoteFilenameParts(document, composition),
      outputWidth: VOTE_EXPORT_WIDTH,
      naturalChartHeight: chartOnly ? getGraphExportOperatorVoteChartHeight(document.operator)
        : getGraphExportOperatorVotesHeight(document.operator),
      axisTitle: '',
      className: 'graph-export-operator-votes-image',
      legend: null,
      chart: ({ width }) => chartOnly ? <GraphExportOperatorVoteChart operator={document.operator} width={width} />
        : <GraphExportOperatorVotes operator={document.operator} unit={document.unit} width={width} />,
    }
  }
  return createGraphExportVoteBreakdownImage({
    title: document.title,
    votes: document.votes,
    conditions: document.conditions,
    filenameParts: document.conditions,
    showTable: true,
  })
}

function GraphExportEditor({ document, returnView, subfolderName, spawnSelection = null }: {
  document: GraphExportDocument
  returnView?: VoteReturnView
  subfolderName?: string
  spawnSelection?: MainStorySpawnImageSelection | null
}) {
  const table = document.kind === 'vote-table' ? document : null
  const dc3Table = document.kind === 'dc3-table' ? document : null
  const dc3Chart = document.kind === 'dc3-coverage' ? document : null
  const dc3Ranges = useMemo(() => dc3Chart ? dc3CoverageRanges(dc3Chart.rows, dc3Chart.groupSize) : [], [dc3Chart])
  const enemyLevels = returnView?.enemyLevels
  const list = table?.table.view === 'operator-list' || table?.table.view === 'skill-list' ? table.table : null
  const chooseVoteComposition = canChooseVoteComposition(document)
  const [composition, setComposition] = useState<VoteComposition>(table && !chooseVoteComposition ? 'table' : 'combined')
  const [routeComposition, setRouteComposition] = useState<InkPavilionRouteComposition>('current')
  const chooseRouteComposition = isInkPavilionRouteExport(document)
  const compositionLabel = chooseRouteComposition ? viewLabel(INK_PAVILION_ROUTE_COMPOSITIONS, routeComposition)
    : chooseVoteComposition ? viewLabel(VOTE_COMPOSITIONS, composition) : null
  const showVoteTableChart = Boolean(table && composition !== 'table')
  const coverageCount = document.kind === 'operator-coverage' ? document.filteredTiles?.length ?? 0 : 0
  const coveragePageCount = Math.ceil(coverageCount / MAX_OPERATOR_COVERAGE_IMAGE_TILES)
  const [coveragePage, setCoveragePage] = useState<number | null>(null)

  const tableRanges = useMemo(() => table ? getTableExportRanges(table)
    : dc3Table ? getTableRowRanges(dc3Table.table.rows.length) : [], [table, dc3Table])
  const chartRanges = useMemo(() => list ? getVoteListChartRanges(list.rows.length) : [], [list])
  const [tableRange, setTableRange] = useState(() => table ? initialTableExportRange(table, returnView) : '0')
  const [tablePreviewRange, setTablePreviewRange] = useState(tableRange)
  const [chartRange, setChartRange] = useState(() => list ? initialVoteListChartRange(list, returnView) : '0')
  const [chartPreviewRange, setChartPreviewRange] = useState(chartRange)
  const [selectedRows, setSelectedRows] = useState<readonly number[]>([])
  const ranges = dc3Chart ? dc3Ranges : showVoteTableChart ? chartRanges : tableRanges
  const range = showVoteTableChart ? chartRange : tableRange
  const previewRange = showVoteTableChart ? chartPreviewRange : tablePreviewRange
  const setRange = showVoteTableChart ? setChartRange : setTableRange
  const setPreviewRange = showVoteTableChart ? setChartPreviewRange : setTablePreviewRange
  const choosingRows = showVoteTableChart && chartRange === 'selected'
  const selectedChartRange = useMemo(() => list && getSelectedVoteListChartRange(list.rows.length, selectedRows), [list, selectedRows])
  const chartPage = choosingRows ? selectedChartRange : chartRanges.find(option => option.id === chartPreviewRange)
  const archive = range === 'all'
  const format = archive ? 'zip' : 'png'
  const selectedComposition = chooseRouteComposition ? routeComposition : composition
  const filenameKey: FilenameKey = compositionLabel ? `${selectedComposition}:${format}` : format
  const [readyTable, setReadyTable] = useState<ReturnType<typeof prepareVoteTableImage> | null>(null)
  const [customFilenames, setCustomFilenames] = useState<Partial<Record<FilenameKey, string | null>>>({})
  const [fileAction, setFileAction] = useState<FileAction | null>(null)
  const saving = fileAction !== null
  const [saveStatus, setSaveStatus] = useState('')
  const [saveError, setSaveError] = useState<{ action: FileAction; message: string } | null>(null)
  const fileActionInProgress = useRef(false)
  const [directoryPicker] = useState(getGraphExportDirectoryPicker)
  const [localDirectory, setLocalDirectory] = useState<string | null>()
  const [folderRegistration, setFolderRegistration] = useState<GraphExportDirectory | null | 'unreadable'>()
  const folder = folderRegistration === 'unreadable' ? null : folderRegistration
  const baseDestinationLabel = localDirectory ?? folder?.label
  const destinationLabel = baseDestinationLabel && (subfolderName ? `${baseDestinationLabel} / ${subfolderName}` : baseDestinationLabel)
  const filenameInput = useRef<HTMLInputElement>(null)
  const filenameId = useId()
  const rangeId = useId()
  const previewRangeId = useId()
  const spawnOutput = useMainStorySpawnOutput(spawnSelection, saving, clearSaveStatus)
  const [conversionVisibility, setConversionVisibility] = useState(DEFAULT_CONVERSION_VISIBILITY)
  const series = useFolderExport(document, conversionVisibility)
  const allImages = series.page !== null
  const chart = useMemo(() => {
    if (document.kind === 'normal-elite-boxplot' || document.kind === 'normal-elite-conversion') return series.preview.image ?? null
    if (document.kind === 'vote-table') {
      if (composition === 'table' || (list && !chartPage)) return null
      return createGraphExportVoteListChartImage(document, chartPage?.rowIndices, chartPage?.label,
        composition, voteListFilenameParts(document, composition, chartPage?.label), enemyLevels)
    }
    if (document.kind === 'main-story-spawn-list' || document.kind === 'skill-stage-history' || isDataTableDocument(document)) return null
    if (isInkPavilionRouteExport(document) && routeComposition === 'timeline') {
      return createInkPavilionRouteTimelineChartImage(document)
    }
    if (document.kind === 'dc3-coverage') return dc3CoverageImage(document, dc3Ranges[Number(previewRange)])
    return createGraphExportImage(document, composition, coveragePage)
  }, [chartPage, composition, coveragePage, document, enemyLevels, list, routeComposition, series.preview, dc3Ranges, previewRange])
  const preparedChart = useMemo(() => chart && prepareChartImage(chart, VOTE_EXPORT_ASPECT), [chart])
  const preparedTable = useMemo(() => {
    if (table) return showVoteTableChart ? null : prepareVoteTableImage(table, previewRange, enemyLevels)
    if (isDataTableDocument(document)) return prepareDataTableImage(document, previewRange)
    if (document.kind === 'normal-elite-bubbles') return prepareBubbleCorrelationImage(document)
    if (document.kind === 'normal-elite-standardized') {
      return document.selection.mode === 'table' ? prepareStandardizedTableImage(document) : null
    }
    if (document.kind === 'normal-elite-conversion') return series.preview.prepared ?? null
    if (document.kind === 'skill-stage-history') {
      return prepareComparisonTableImage({
        title: document.title, conditions: document.conditions,
        filenameConditions: [document.rows[0].version, ...document.conditions],
        table: <SkillStageHistoryTable rows={document.rows} />,
      }, VOTE_EXPORT_ASPECT, VOTE_EXPORT_WIDTH)
    }
    if (document.kind === 'operator-vote-breakdown' && composition === 'table') {
      return prepareOperatorVoteBreakdownTableImage(document, operatorVoteFilenameParts(document, composition))
    }
    if (spawnOutput.snapshot) return prepareComparisonTableImage(spawnOutput.snapshot, VOTE_EXPORT_ASPECT, VOTE_EXPORT_WIDTH)
    if (document.kind === 'ink-pavilion') {
      if (document.mode === 'enemies' || document.mode === 'waves') {
        const snapshot = document.mode === 'enemies' ? createInkPavilionEnemyImage(document) : createInkPavilionWaveImage(document)
        return prepareComparisonTableImage(snapshot, VOTE_EXPORT_ASPECT, VOTE_EXPORT_WIDTH)
      }
      return null
    }
    if (document.kind !== 'main-story-chapter-spawns' || document.format !== 'table') return null
    const snapshot = createMainStoryChapterSpawnImage({
      ...document.selection, table: <MainStoryChapterSpawnTable rows={document.selection.rows} />,
    })
    return prepareComparisonTableImage(snapshot, VOTE_EXPORT_ASPECT, VOTE_EXPORT_WIDTH)
  }, [document, composition, enemyLevels, table, showVoteTableChart, previewRange, spawnOutput.snapshot, series.preview])
  const onTableReady = useCallback((size: { width: number; height: number }) => {
    setReadyTable(size.width === VOTE_EXPORT_WIDTH && size.height === VOTE_EXPORT_HEIGHT ? preparedTable : null)
  }, [preparedTable])
  const onTableError = useCallback(() => setReadyTable(null), [])
  const outputError = spawnOutput.selectionError ?? preparedTable?.aspectError ?? preparedChart?.aspectError
  const totalRows = table && 'rows' in table.table ? table.table.rows.length : dc3Table?.table.rows.length ?? dc3Chart?.rows.length ?? 0
  const defaultFilename = archive ? createChartImageFilename(document.title, [
    `全${totalRows}行`, ...(table && showVoteTableChart ? voteListFilenameParts(table, composition)
      : table?.filenameConditions ?? document.conditions), `幅${VOTE_EXPORT_WIDTH}px`,
  ]) : preparedTable?.filename ?? createChartImageFilename(document.title, chart?.filenameParts ?? document.conditions)
  const autoFilename = withChartImageAspect(defaultFilename, ASPECT_RATIO)
  const customFilename = customFilenames[filenameKey] ?? null
  const filename = customFilename ?? (archive ? autoFilename.replace(/\.png$/i, '.zip') : autoFilename)
  const filenameError = allImages ? null : validateChartFilename(filename, archive ? /\.zip$/i : /\.png$/i)
  const invalid = Boolean(outputError || filenameError) || (preparedTable ? readyTable !== preparedTable : !preparedChart)
  const batchOutputs = useMemo<BatchOutput[]>(() => {
    if (allImages) return series.images.map(item => item.prepared
      ? prepareBatchTable(item.prepared) : prepareBatchChart(item.key, item.image))
    if (archive && dc3Chart) return dc3Ranges.map(page => prepareBatchChart(page.id, dc3CoverageImage(dc3Chart, page)))
    if (archive && dc3Table) return tableRanges.map(({ id }) => prepareBatchTable(prepareDataTableImage(dc3Table, id)))
    if (!archive || !table) return []
    if (composition !== 'table') {
      return chartRanges.flatMap(page => {
        const chartImage = createGraphExportVoteListChartImage(table, page.rowIndices, page.label,
          composition, voteListFilenameParts(table, composition, page.label))
        return chartImage ? [prepareBatchChart(page.id, chartImage)] : []
      })
    }
    return tableRanges.map(({ id }) => prepareBatchTable(prepareVoteTableImage(table, id)))
  }, [allImages, series.images, archive, chartRanges, composition, table, dc3Table, tableRanges, dc3Chart, dc3Ranges])
  const batch = useImageBatchSave({
    outputs: batchOutputs, archive, folderExport: allImages, invalid,
    onClose: () => setSaveStatus(allImages ? `PNGを${batchOutputs.length}枚保存しました。` : 'ZIPを出力しました。'),
  }, output => 'prepared' in output ? generatePreparedTableImagePng(output.prepared, output.filename) : generateChartImageBatchPng(output))
  const loadingFolder = localDirectory === undefined || (!localDirectory && directoryPicker !== undefined && folder === undefined)
  const saveDisabled = saving || invalid
  const pageOptions = ranges.map(option => <option key={option.id} value={option.id}>{option.label}</option>)
  const location = document.kind === 'normal-elite-conversion' ? [PREVIEW, document.title, conversionComposition(document)]
    : document.kind === 'normal-elite-bubbles' ? [PREVIEW, document.title, bubblesComposition(document)]
    : document.kind === 'normal-elite-rank-spawns' ? [PREVIEW, document.title, rankSpawnsComposition(document.grouped)]
    : compositionLabel ? [PREVIEW, document.title, compositionLabel] : [PREVIEW, series.preview?.image?.title ?? document.title]
  const chartKey = compositionLabel ? [selectedComposition, chartPage?.rowIndices.join(',')].join(':')
    : document.kind === 'normal-elite-conversion' ? autoFilename
    : dc3Chart ? previewRange : series.preview?.key ?? coveragePage ?? undefined

  useEffect(() => {
    const controller = new AbortController()
    async function readDestination() {
      const label = await readLocalGraphExportLabel(controller.signal).catch(() => null)
      if (controller.signal.aborted) return
      setLocalDirectory(label)
      if (label || !directoryPicker) return
      const savedFolder = await readGraphExportDirectory().catch(() => 'unreadable' as const)
      if (!controller.signal.aborted) setFolderRegistration(savedFolder)
    }
    void readDestination()
    return () => controller.abort()
  }, [directoryPicker])

  function clearSaveStatus() {
    setSaveStatus('')
    setSaveError(null)
    batch.reset()
  }

  function changeComposition(value: VoteComposition) {
    if (value === composition) return
    setComposition(value)
    setReadyTable(null)
    clearSaveStatus()
  }

  async function runFileAction(action: FileAction, run: () => Promise<void>) {
    if (fileActionInProgress.current) return
    fileActionInProgress.current = true
    setFileAction(action)
    // On retry the folder batch retains its generated PNGs and first unfinished index.
    setSaveStatus('')
    setSaveError(null)
    if (!allImages) batch.reset()
    try {
      await run()
    } catch (cause) {
      const message = cause instanceof GraphExportDirectoryError ? cause.message
        : action === 'change' ? '保存先を変更できませんでした。'
          : `${archive ? 'ZIP' : '画像'}を保存できませんでした。もう一度お試しください。`
      setSaveError({ action, message })
    } finally {
      fileActionInProgress.current = false
      setFileAction(null)
    }
  }

  async function changeFolder() {
    if (!directoryPicker) return
    await runFileAction('change', async () => {
      const next = await selectGraphExportDirectory(directoryPicker)
      if (next) {
        clearSaveStatus()
        setFolderRegistration(next)
      }
    })
  }

  async function saveImage(chooseLocation = false) {
    if (saveDisabled || (chooseLocation && loadingFolder)) return
    await runFileAction('save', async () => {
      const selectedFilename = filename.trim()
      let destination: ChartImageFileDestination | undefined
      let savedFilename: string | undefined
      let directoryWriteError: GraphExportDirectoryError | undefined
      let writer: ChartDirectoryWriter | undefined
      if (chooseLocation && localDirectory) {
        writer = {
          type: 'directory', name: localDirectory,
          write: (name, blob) => writeLocalGraphExport(name, blob, format, subfolderName),
        }
      } else if (chooseLocation && directoryPicker) {
        const registeredFolder = folder ?? await selectGraphExportDirectory(directoryPicker)
        if (!registeredFolder) return
        if (!folder) setFolderRegistration(registeredFolder)
        writer = await getGraphExportDirectoryDestination(registeredFolder, format, subfolderName)
      }
      if (allImages) {
        if (!writer) throw new GraphExportDirectoryError('フォルダー保存を利用できません。')
        return batch.saveFolder(writer)
      }
      if (writer) {
        const directory = writer
        destination = {
          type: 'file',
          async write(blob) {
            try {
              savedFilename = await directory.write(selectedFilename, blob)
            } catch (cause) {
              if (cause instanceof GraphExportDirectoryError) directoryWriteError = cause
              throw cause
            }
          },
        }
      }
      if (archive) {
        await batch.save(selectedFilename, destination ?? chooseLocation)
        if (directoryWriteError) throw directoryWriteError
      } else {
        const target = destination ?? (chooseLocation ? batch.picker : undefined)
        const saved = preparedTable ? await savePreparedTableImage(preparedTable, selectedFilename, target)
          : preparedChart && await savePreparedChartImage(preparedChart, selectedFilename, target)
        if (saved && !savedFilename) setSaveStatus(target ? '画像を保存しました。' : 'ダウンロードを開始しました。')
      }
      if (savedFilename) setSaveStatus(`保存しました · ${savedFilename}`)
    })
  }

  return <>
    <section className="graph-export-settings" aria-label={SETTINGS}>
      <PageOutputHeader band="section" segments={[SETTINGS]}><h2>{SETTINGS}</h2></PageOutputHeader>
      <div className="graph-export-options">
        {series.original && <FolderOutputTarget series={series} disabled={saving || loadingFolder}
          folderAvailable={loadingFolder || !!localDirectory || !!directoryPicker} onChange={clearSaveStatus} />}
        {document.kind === 'normal-elite-conversion' && document.selection.mode === 'chart' &&
          <ConversionDisplayOptions visibility={conversionVisibility} disabled={saving} onChange={value => {
            setConversionVisibility(value)
            clearSaveStatus()
          }} />}
        {compositionLabel && <div className="graph-export-composition-choice">
          <span>{COMPOSITION}</span>
          {chooseRouteComposition
            ? <PageViewSwitch label={COMPOSITION} views={INK_PAVILION_ROUTE_COMPOSITIONS} selected={routeComposition}
              disabled={saving} onChange={value => {
                if (value === routeComposition) return
                setRouteComposition(value)
                clearSaveStatus()
              }} />
            : <PageViewSwitch label={COMPOSITION} views={VOTE_COMPOSITIONS} selected={composition}
              disabled={saving} onChange={changeComposition} />}
        </div>}
        {coveragePageCount > 0 && <label><span id={rangeId}>出力範囲</span>
          <select aria-labelledby={rangeId} value={coveragePage ?? ''} disabled={saving} onChange={event => {
            setCoveragePage(event.target.value === '' ? null : Number(event.target.value))
            clearSaveStatus()
          }}>
            <option value="">現在のページ</option>
            {Array.from({ length: coveragePageCount }, (_, index) => {
              const first = index * MAX_OPERATOR_COVERAGE_IMAGE_TILES + 1
              const last = Math.min(first + MAX_OPERATOR_COVERAGE_IMAGE_TILES - 1, coverageCount)
              return <option value={index} key={index}>{coveragePageCount === 1
                ? `最大（全${coverageCount}人）` : `最大（${first}–${last} / ${coverageCount}人）`}</option>
            })}
          </select>
        </label>}
        {ranges.length > 0 && <label><span id={rangeId}>出力範囲</span>
          <select aria-labelledby={rangeId} value={range} disabled={saving} onChange={event => {
            const next = event.target.value
            setRange(next)
            if (next !== 'all' && next !== 'selected') setPreviewRange(next)
            clearSaveStatus()
          }}>
            {pageOptions}
            {ranges.length > 1 && <option value="all">全{totalRows}行（{ranges.length}枚・ZIP）</option>}
            {showVoteTableChart && list && <option value="selected">選択した行</option>}
          </select>
        </label>}
        {archive && <label><span id={previewRangeId}>プレビューする範囲</span>
          <select aria-labelledby={previewRangeId} value={previewRange} disabled={saving}
            onChange={event => setPreviewRange(event.target.value)}>{pageOptions}</select>
        </label>}
        <span className="graph-export-size">{IMAGE_SIZE}</span>
      </div>
      {choosingRows && list && <GraphExportVoteListSelection table={list} selectedRows={selectedRows}
        initialPage={initialVoteListSelectionPage(list, returnView)} disabled={saving} onChange={rows => {
          setSelectedRows(rows)
          clearSaveStatus()
        }} />}
      {spawnOutput.settings}
      {outputError && <p role="alert" className="chart-image-save-error">{outputError}</p>}
      {!allImages && <div className="graph-export-filename">
        <label htmlFor={filenameId}>ファイル名</label>
        <input ref={filenameInput} id={filenameId} type="text" value={filename} disabled={saving}
          autoComplete="off" spellCheck={false} aria-invalid={!!filenameError}
          aria-describedby={filenameError ? `${filenameId}-error` : undefined}
          onChange={event => {
            setCustomFilenames({ ...customFilenames, [filenameKey]: event.target.value })
            clearSaveStatus()
          }} />
        {customFilename !== null && <button type="button" className="button secondary" disabled={saving} onClick={() => {
          setCustomFilenames({ ...customFilenames, [filenameKey]: null })
          clearSaveStatus()
          filenameInput.current?.focus()
        }}>自動名に戻す</button>}
        {filenameError && <p id={`${filenameId}-error`} role="alert" className="chart-image-save-error">{filenameError}</p>}
      </div>}
      {(localDirectory || directoryPicker) && <div className="graph-export-folder">
        <span>保存先</span>
        <span className="graph-export-folder-name">
          {loadingFolder ? '確認中…' : destinationLabel ?? (folderRegistration === 'unreadable' ? '確認できません' : '未登録')}
        </span>
        {!localDirectory && folder && <button type="button" className="button secondary" aria-label="保存先を変更" aria-haspopup="dialog"
          disabled={saving} onClick={() => void changeFolder()}>変更</button>}
        {!loadingFolder && !localDirectory && !folder && <span className="graph-export-folder-name">
          ドキュメント内に「{GRAPH_EXPORT_DIRECTORY_NAME}」を作成して選択
        </span>}
      </div>}
      {saveError?.action === 'change' && <p role="alert" className="chart-image-save-error">{saveError.message}</p>}
    </section>
    <section className="graph-export-output" aria-label={PREVIEW}>
      <PageOutputHeader band="section" segments={location} actions={allImages
        ? <button type="button" className="button graph-export-download" disabled={saveDisabled || loadingFolder}
          aria-haspopup={!localDirectory && !folder ? 'dialog' : undefined} onClick={() => void saveImage(true)}>
          {batch.folderProgress && !saving
            ? `残り${batch.folderProgress.total - batch.folderProgress.completed}枚を保存`
            : `PNGを${batchOutputs.length}枚保存`}
        </button> : <>
        <button type="button" className="button secondary graph-export-download" disabled={saveDisabled}
          onClick={() => void saveImage()}>{archive ? 'ZIPをダウンロード' : 'ダウンロード'}</button>
        {(localDirectory || directoryPicker || batch.picker) && <OutputImageSaveButton disabled={saveDisabled || loadingFolder}
          opensDialog={!localDirectory && !folder}
          label={archive ? 'ZIPを保存' : undefined} onClick={() => void saveImage(true)} />}
      </>}>
        <h2>{PREVIEW}</h2>
      </PageOutputHeader>
      <div role="status" className="graph-export-save-status">
        {batch.saving ? batch.progress || (archive ? 'ZIPを準備中…' : 'PNGを準備中…')
          : fileAction === 'save' ? `${archive ? 'ZIP' : '画像'}を保存中…` : saveStatus}
      </div>
      {saveError?.action === 'save' && <p role="alert" className="chart-image-save-error">{saveError.message}</p>}
      {batch.error && !saveError && !saving && <p role="alert" className="chart-image-save-error">
        {typeof batch.error === 'string' ? batch.error : 'ZIPを保存できませんでした。もう一度お試しください。'}
      </p>}
      {allImages && <FolderPreviewPicker series={series} disabled={saving} />}
      {!outputError && preparedTable && <ComparisonTableImagePreview key={series.preview?.key ?? previewRange}
        {...preparedTable.frameProps} output={preparedTable.output} page onLayoutReady={onTableReady} onLayoutError={onTableError} />}
      {!outputError && preparedChart && <ChartFrameImagePreview key={chartKey}
        {...preparedChart.frameProps} output={preparedChart.output} page />}
    </section>
  </>
}

export default function GraphExportPage({ draftId }: { draftId: string | null }) {
  const draft = useMemo(() => draftId !== null ? readGraphExportDraft(draftId) : null, [draftId])
  const output = draft?.document ?? SAMPLE
  const subfolderName = draft?.returnView.tab === 'dc3' ? STANDARD_PAGE_TITLES['dc3-home']
    : output.kind === 'ink-pavilion' ? STANDARD_PAGE_TITLES['ink-pavilion']
    : draft?.sourceLab ? LAB_DIRECTORIES[draft.sourceLab] : undefined
  const tableView = draft?.document.kind === 'vote-table' ? draft.document.table.view : undefined
  const source = tableView === 'overall' ? '全体の優勢率'
    : tableView === 'operator-list' || tableView === 'operator-detail' || output.kind === 'operator-vote-breakdown'
      ? 'オペレーター別の得票' : 'スキル別の得票'
  const inkPavilionRouteLabel = output.kind === 'ink-pavilion' && output.routeView
    ? ' / ' + INK_PAVILION_ROUTE_VIEW_LABELS[output.routeView] : ''
  const inkPavilionTabLabel = output.kind === 'ink-pavilion'
    ? (output.mode === 'routes' ? '地形 / 移動経路' + inkPavilionRouteLabel : INK_PAVILION_MODE_LABELS[output.mode]) : null
  const sourceLabel = draft?.returnView.tab === 'dc3' ? `DC3 / ${output.title}`
    : inkPavilionTabLabel ? `${STANDARD_PAGE_TITLES['ink-pavilion']} / ${inkPavilionTabLabel}`
    : output.kind === 'skill-stage-history' ? `${STANDARD_PAGE_TITLES['skill-stage-definitions']} / ${STAGE_HISTORY_TITLE}`
    : output.kind === 'enemy-damage-comparison' ? PHYSICAL_ARTS_ENEMY_DAMAGE_ITEM.label
    : output.kind === 'enemy-damage-totals-histogram'
      ? `${STANDARD_PAGE_TITLES['physical-arts-enemy-damage-totals']} / スキル別 / ${SKILL_DAMAGE_RATE_TITLE}`
    : output.kind === 'enemy-damage-totals' || output.kind === 'enemy-damage-totals-table'
      ? STANDARD_PAGE_TITLES['physical-arts-enemy-damage-totals']
    : output.kind === 'enemy-stat-level' ? PHYSICAL_ARTS_ENEMY_STAT_LEVEL_ITEM.label
    : output.kind === 'gg-s3-distribution' || output.kind === 'gg-s3-distribution-chart'
      ? `${STANDARD_PAGE_TITLES['mech-accord-lab']} / ${STANDARD_PAGE_TITLES['gg-s3-distribution']}`
    : output.kind === 'normal-elite-standardized' || output.kind === 'normal-elite-conversion'
      || output.kind === 'normal-elite-bubbles' || output.kind === 'normal-elite-rank-spawns'
      ? `${STANDARD_PAGE_TITLES['normal-elite-lab']} / ${STANDARD_PAGE_TITLES[output.kind]}`
    : output.kind === 'normal-elite-stats' || output.kind === 'normal-elite-boxplot'
      ? `${STANDARD_PAGE_TITLES['normal-elite-lab']} / ${STANDARD_PAGE_TITLES['normal-elite-stats']}`
    : output.kind === 'relative-damage-margin' ? STANDARD_PAGE_TITLES['physical-arts-relative-damage-margin']
    : output.kind === 'operator-coverage' ? STANDARD_PAGE_TITLES['physical-arts-operator-coverage']
      : output.kind === 'main-story-spawn-list' ? `${STANDARD_PAGE_TITLES['main-enemy-spawns']} / 出現一覧`
        : output.kind === 'main-story-chapter-spawns' ? `${STANDARD_PAGE_TITLES['main-enemy-spawns']} / 章別の出現回数`
          : `${PHYSICAL_ARTS_VOTES_ITEM.label} / ${source}`
  const returnView = draft?.returnView
  const voteView = returnView?.tab === 'overall' || returnView?.tab === 'operators' || returnView?.tab === 'skills'
    ? returnView : undefined
  const composition = output.kind === 'ink-pavilion'
    ? (output.mode === 'enemies' || output.mode === 'waves' ? 'テーブル' : INK_PAVILION_MODE_LABELS[output.mode])
    : output.kind === 'operator-coverage' ? 'オペレーター一覧'
    : output.kind === 'normal-elite-boxplot' ? '箱ひげ図'
    : output.kind === 'normal-elite-standardized' ? standardizedComposition(output)
    : output.kind === 'normal-elite-conversion' ? conversionComposition(output)
    : output.kind === 'normal-elite-bubbles' ? bubblesComposition(output)
    : output.kind === 'normal-elite-rank-spawns' ? rankSpawnsComposition(output.grouped)
    : output.kind === 'enemy-damage-totals-histogram' ? 'ヒストグラム'
    : output.kind === 'relative-damage-margin' ? 'ヒストグラム＋テーブル'
    : output.kind === 'dc3-coverage' || output.kind === 'gg-s3-distribution-chart' || (output.kind === 'main-story-chapter-spawns' && output.format === 'chart') ? '棒グラフ'
      : output.kind === 'vote-table' || output.kind === 'main-story-spawn-list' || output.kind === 'main-story-chapter-spawns'
        || isDataTableDocument(output) || output.kind === 'skill-stage-history'
      ? 'テーブル' : '棒グラフ＋テーブル'
  return <PageLayout className="graph-export-page" page="graph-export"
    settings={<PageOutputHeader band="breadcrumb" showAddressCopy={false}>
      <PageBreadcrumbs parents={[HOME_LINK]} current={PAGE} />
    </PageOutputHeader>}>
    {draftId !== null && !draft ? <div className="graph-export-unavailable">
      <p role="alert">分析結果を読み込めませんでした。</p>
      <a href={GRAPH_EXPORT_HASH}>見本データで開く</a>
    </div> : <>
      <div className="graph-export-source">
        <div>
          <span>{draft ? sourceLabel : '見本データ'}</span>
          {!canChooseVoteComposition(output) && !isInkPavilionRouteExport(output) && <dl className="graph-export-composition">
            <dt>{COMPOSITION}</dt>
            <dd>{composition}</dd>
          </dl>}
        </div>
        {returnView && draftId !== null && <a href={graphExportReturnHash(draftId, returnView.aggregationVersion, returnView.tab)}>分析結果に戻る</a>}
      </div>
      {output.kind === 'main-story-spawn-list' && returnView?.tab === 'main-story-spawns'
        ? <MainStorySpawnExportData key={draftId} document={output} returnView={returnView}>
          {selection => <GraphExportEditor document={output} spawnSelection={selection} />}
        </MainStorySpawnExportData>
        : <GraphExportEditor key={draftId} document={output} returnView={voteView} subfolderName={subfolderName} />}
    </>}
  </PageLayout>
}
