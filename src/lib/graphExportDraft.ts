import type { VoteDisplayUnit } from '../components/DamageThreeOperatorVoteTables'
import type { EnemyAggregationScope } from '../components/EnemyAggregationScopeSelector'
import type { MainStoryChapterSpawnConditions } from '../components/mainStoryChapterSpawnImage'
import type { TableChartView } from '../components/PageViewSwitch'
import type { EnemyOperatorVoteSummary, EnemySkillVoteSummary, WeightedVotes } from './damageThreeEnemySpawnAdvantage'
import type { VoteSort } from './damageThreeVoteList'
import { ENEMY_STAT_LEVEL_CHART_VIEWS, type EnemyStatLevelChartMode, type EnemyStatLevelResult } from './enemyStatLevel.ts'
import { GG_S3_V1, type GgS3DistributionBin } from './ggS3Distribution.ts'
import { isInkPavilionAppearanceVersion, type InkPavilionAppearanceVersion } from './inkPavilionAppearance.ts'
import { INK_PAVILION_ENEMY_CLASS_VERSION } from './inkPavilionEnemyClasses.ts'
import { isInkPavilionAttackRangeView, type InkPavilionAttackRangeView } from './inkPavilionPlacement.ts'
import {
  INK_PAVILION_ROUTE_CLASS_DISPLAY_VERSION, INK_PAVILION_ROUTE_CLASS_VERSION, type InkPavilionRouteClassDisplayVersion,
} from './inkPavilionRouteClasses.ts'
import {
  isInkPavilionRouteOpacity, isInkPavilionRouteSelection, isInkPavilionRouteView,
  type InkPavilionRouteOpacity, type InkPavilionRouteSelection, type InkPavilionRouteView,
} from './inkPavilionRoutes.ts'
import {
  getInkPavilionRouteData, INK_PAVILION_ROUTE_SECTION_VERSION, isInkPavilionRouteSection, type InkPavilionRouteSection,
} from './inkPavilionRouteSections.ts'
import { MAIN_STORY_SPAWN_AGGREGATION_VERSION, type MainStorySpawnChapterRow, type MainStorySpawnChapterSort, type MainStorySpawnSort } from './mainStoryEnemySpawns.ts'
import { NORMAL_ELITE_AGGREGATION_VERSION, NORMAL_ELITE_METRICS } from './normalEliteStats.ts'
import { STANDARDIZED_METRICS, STANDARDIZED_STATS_VERSION, type StandardizedRow, type StandardizedStatistic } from './normalEliteStandardized.ts'
import { isNormalEliteBoxSeries, type NormalEliteBoxSeries } from './normalEliteBoxplot.ts'
import {
  BUBBLES_VERSION, bubbleGroupLabel, bubbleRangeLabel, isBubbleData, isBubbleSelection,
  type BubbleData, type BubbleSelection,
} from './normalEliteBubbles.ts'
import { isBubbleCorrelationSnapshot, type BubbleCorrelationSection } from './normalEliteBubbleCorrelation.ts'
import {
  CONVERSION_ENEMIES, CONVERSION_VERSION, conversionSelectionLabel, isConversionEnemy, isConversionReference, isConversionSelection,
  type ConversionEnemy, type ConversionReference, type ConversionSelection,
} from './normalEliteConversion.ts'
import {
  isRankSpawnBins, isRankSpawnMetric, isRankSpawnView, rankSpawnTitle, RANK_SPAWNS_VERSION,
  type RankSpawnBin, type RankSpawnMetric, type RankSpawnView,
} from './normalEliteRankSpawns.ts'
import {
  isNormalEliteStatsSelection, NORMAL_ELITE_STATISTICS, type NormalEliteStatsSelection, type NormalEliteV1Selection,
} from './normalEliteStatsTable.ts'
import { isOperatorCoverageDensity, MAX_OPERATOR_COVERAGE_COLUMNS, MAX_OPERATOR_COVERAGE_ROWS } from './operatorCoverageLayout.ts'
import { PROFESSION_ORDER, type ProfessionId } from './operatorFilters.ts'
import type { OperatorCoverageRow, OperatorCoverageStatus } from './physicalArtsOperatorCoverage'
import type { EnemyDamageTotalsResult } from './physicalArtsEnemyDamageTotals'
import {
  RELATIVE_DAMAGE_MARGIN_BIN_WIDTH, type RelativeDamageMarginResult, type RelativeDamageMarginWinner,
} from './physicalArtsRelativeDamageMargin.ts'
import { isRelativeDamageOutputSelection, type RelativeDamageOutputSelection } from './physicalArtsRelativeDamageOutput.ts'
import type { SkillStageHistoryEntry } from './skillStageDefinitionVersions'
import {
  SKILL_DAMAGE_RATE_BIN_WIDTH, SKILL_DAMAGE_RATE_MAX, SKILL_DAMAGE_RATE_MIN, type SkillDamageRateHistogram,
} from './skillDamageRateHistogram.ts'
import {
  GG_S3_DISTRIBUTION_HASH, GRAPH_EXPORT_HASH, INK_PAVILION_HASH, MAIN_STORY_SPAWNS_HASH,
  NORMAL_ELITE_BUBBLES_HASH, NORMAL_ELITE_CONVERSION_HASH, NORMAL_ELITE_RANK_SPAWNS_HASH, NORMAL_ELITE_STATS_HASH, NORMAL_ELITE_STANDARDIZED_HASH,
  PHYSICAL_ARTS_ENEMY_DAMAGE_HASH, PHYSICAL_ARTS_ENEMY_DAMAGE_TOTALS_HASH,
  PHYSICAL_ARTS_ENEMY_STAT_LEVEL_HASH, PHYSICAL_ARTS_OPERATOR_COVERAGE_HASH, PHYSICAL_ARTS_RELATIVE_DAMAGE_MARGIN_HASH, PHYSICAL_ARTS_VOTES_HASH,
  SKILL_STAGE_DEFINITIONS_HASH, isVoteEnemyLevels, parseHashRoute, type PhysicalArtsVoteConditions,
} from './routes.ts'

interface ImageDocument {
  title: string
  conditions: readonly string[]
}

interface SkillStageHistoryDocument extends ImageDocument {
  kind: 'skill-stage-history'
  rows: readonly SkillStageHistoryEntry[]
}

export interface GraphExportBreakdownDocument extends ImageDocument {
  kind: 'vote-breakdown'
  votes: WeightedVotes
}

export interface GraphExportOperatorVoteDocument extends ImageDocument {
  kind: 'operator-vote-breakdown'
  operator: EnemyOperatorVoteSummary
  unit: VoteDisplayUnit
  footerConditions?: readonly string[]
}

export type OperatorVoteTableRow = Pick<EnemyOperatorVoteSummary, 'operatorId' | 'operatorName' | 'votes'>
export interface SkillVoteTableRow {
  id: string
  operator: Pick<EnemyOperatorVoteSummary, 'operatorName'>
  skill: Pick<EnemySkillVoteSummary, 'skillIndex' | 'skillName'>
  votes: WeightedVotes
}

export interface GraphExportTableDocument extends ImageDocument {
  kind: 'vote-table'
  filenameConditions?: readonly string[]
  table:
    | { view: 'overall'; votes: WeightedVotes }
    | { view: 'operator-list'; rows: readonly OperatorVoteTableRow[]; unit: VoteDisplayUnit }
    | { view: 'operator-detail'; operator: EnemyOperatorVoteSummary; unit: VoteDisplayUnit }
    | { view: 'skill-list'; rows: readonly SkillVoteTableRow[]; unit: VoteDisplayUnit; page: number }
}

export interface GraphExportEnemyDamageDocument extends ImageDocument {
  kind: 'enemy-damage-comparison'
  footerConditions?: readonly string[]
  physical: number
  arts: number
  unitLabel: string
}

export interface GraphExportEnemyDamageTotalsDocument extends ImageDocument {
  kind: 'enemy-damage-totals'
  aggregationVersion: string
  entryId: string
  unitLabel: string
  footerConditions?: readonly string[]
  result: EnemyDamageTotalsResult
}

export interface GraphExportTableImageSource {
  columns: readonly { label: string; numeric?: boolean; swatch?: 'physical' | 'arts' }[]
  rows: readonly (readonly string[])[]
  rangeLabel?: string
}

export type EnemyDamageTotalsTableImageSource = GraphExportTableImageSource

export interface Dc3CoverageRow {
  label: string
  unit: string
  countUnit?: string
  total: number
  buckets: { key: string; label: string; color: string; count: number }[]
}

export type Dc3ImageDocument = ImageDocument & (
  | { kind: 'dc3-table'; table: GraphExportTableImageSource }
  | { kind: 'dc3-coverage'; rows: Dc3CoverageRow[]; groupSize?: number }
)

export type GraphExportGgS3DistributionDocument = ImageDocument & {
  aggregationVersion: string
  analysisVersion: string
} & (
  | { kind: 'gg-s3-distribution'; table: GraphExportTableImageSource }
  | { kind: 'gg-s3-distribution-chart'; bins: readonly GgS3DistributionBin[]; footerConditions: readonly string[] }
)

export interface GraphExportNormalEliteStatsDocument extends ImageDocument {
  kind: 'normal-elite-stats'
  aggregationVersion: string
  table: GraphExportTableImageSource
}

export interface GraphExportStandardizedDocument extends ImageDocument {
  kind: 'normal-elite-standardized'
  aggregationVersion: typeof NORMAL_ELITE_AGGREGATION_VERSION
  analysisVersion: typeof STANDARDIZED_STATS_VERSION
  selection: Pick<NormalEliteStatsSelection, 'scope' | 'unit' | 'mode'> & { statistic: StandardizedStatistic }
  rows: readonly StandardizedRow[]
}

export interface GraphExportConversionDocument extends ImageDocument {
  kind: 'normal-elite-conversion'
  aggregationVersion: typeof NORMAL_ELITE_AGGREGATION_VERSION
  analysisVersion: typeof CONVERSION_VERSION
  selection: ConversionSelection
  reference: ConversionReference
  otherReferences?: Partial<Record<ConversionEnemy, ConversionReference>>
}

export interface GraphExportBubblesDocument extends ImageDocument {
  kind: 'normal-elite-bubbles'
  aggregationVersion: typeof NORMAL_ELITE_AGGREGATION_VERSION
  analysisVersion: 'v2' | 'v3' | typeof BUBBLES_VERSION
  selection: BubbleSelection
  data: BubbleData
  correlations?: readonly BubbleCorrelationSection[]
}

export type GraphExportRankSpawnsDocument = ImageDocument & {
  kind: 'normal-elite-rank-spawns'
  aggregationVersion: typeof NORMAL_ELITE_AGGREGATION_VERSION
  metric: RankSpawnMetric
  bins: RankSpawnBin[]
} & (
  | { analysisVersion: 'v1'; view?: never; grouped?: boolean }
  | { analysisVersion: typeof RANK_SPAWNS_VERSION; view: RankSpawnView; grouped: boolean }
)

export interface GraphExportNormalEliteBoxplotDocument extends ImageDocument {
  kind: 'normal-elite-boxplot'
  aggregationVersion: string
  footerConditions?: readonly string[]
  series: readonly NormalEliteBoxSeries[]
  otherSeries?: Partial<Record<NormalEliteStatsSelection['metric'], readonly NormalEliteBoxSeries[]>>
  selection: Pick<NormalEliteStatsSelection, 'metric' | 'range' | 'scope' | 'unit'>
}

export interface GraphExportEnemyDamageTotalsTableDocument extends ImageDocument {
  kind: 'enemy-damage-totals-table'
  aggregationVersion: string
  table: EnemyDamageTotalsTableImageSource
  footerConditions?: readonly string[]
}

export interface GraphExportSkillDamageRateHistogramDocument extends ImageDocument {
  kind: 'enemy-damage-totals-histogram'
  aggregationVersion: string
  result: SkillDamageRateHistogram
  footerConditions?: readonly string[]
  filenameConditions?: readonly string[]
}

export interface GraphExportEnemyStatLevelDocument extends ImageDocument {
  kind: 'enemy-stat-level'
  result: EnemyStatLevelResult
  aggregationVersion: string
  chartMode?: EnemyStatLevelChartMode
}

export interface GraphExportRelativeDamageMarginDocument extends ImageDocument {
  kind: 'relative-damage-margin'
  outputKind: RelativeDamageOutputSelection
  operator?: { id: string; name: string }
  skill?: { key: string; name: string; index: number }
  result: RelativeDamageMarginResult
}

export interface GraphExportOperatorCoverageDocument extends ImageDocument {
  kind: 'operator-coverage'
  tiles: readonly Pick<OperatorCoverageRow, 'operatorId' | 'operatorName' | 'status'>[]
  filteredTiles?: GraphExportOperatorCoverageDocument['tiles']
  columns: number
  counts: Readonly<Record<OperatorCoverageStatus, number>>
  range: { start: number; end: number; total: number }
}

export interface GraphExportMainStorySpawnListDocument extends ImageDocument {
  kind: 'main-story-spawn-list'
  stageIds: readonly string[]
  currentPageRange: { start: number; end: number }
  totalRows: number
}

export interface GraphExportMainStoryChapterDocument extends ImageDocument {
  kind: 'main-story-chapter-spawns'
  format: TableChartView
  selection: MainStoryChapterSpawnConditions & { rows: readonly MainStorySpawnChapterRow[] }
}

export type GraphExportInkPavilionDocument = ImageDocument & {
  kind: 'ink-pavilion'
  dataVersion: 1
  includeConditional: boolean
} & (
  | { mode: 'terrain'; appearanceVersion?: InkPavilionAppearanceVersion; routeSelection?: never; routeView?: never
      trafficVersion?: never; routeSection?: never; routeSectionVersion?: never; enemyClassVersion?: never }
  | { mode: 'enemies'; appearanceVersion?: never; routeSelection?: never; routeView?: never
      trafficVersion?: never; routeSection?: never; routeSectionVersion?: never
      enemyClassVersion?: typeof INK_PAVILION_ENEMY_CLASS_VERSION }
  | { mode: 'waves'; appearanceVersion?: never; routeSelection?: never; routeView?: never
      trafficVersion?: never; routeSection?: never; routeSectionVersion?: never; enemyClassVersion?: never }
  | { mode: 'routes'; appearanceVersion: InkPavilionAppearanceVersion; routeSelection: InkPavilionRouteSelection
      routeView?: InkPavilionRouteView; trafficVersion?: 1 | 2
      routeSection?: InkPavilionRouteSection; routeSectionVersion?: typeof INK_PAVILION_ROUTE_SECTION_VERSION
      routeClassVersion?: InkPavilionRouteClassDisplayVersion; enemyClassVersion?: never }
)

export type GraphExportVoteDocument = GraphExportBreakdownDocument | GraphExportOperatorVoteDocument | GraphExportTableDocument
export type GraphExportDocument = GraphExportVoteDocument | GraphExportEnemyDamageDocument | GraphExportEnemyStatLevelDocument
  | Dc3ImageDocument
  | GraphExportRelativeDamageMarginDocument | GraphExportOperatorCoverageDocument | GraphExportMainStorySpawnListDocument
  | GraphExportMainStoryChapterDocument | GraphExportInkPavilionDocument | GraphExportNormalEliteStatsDocument
  | GraphExportStandardizedDocument | GraphExportConversionDocument | GraphExportBubblesDocument | GraphExportRankSpawnsDocument
  | SkillStageHistoryDocument | GraphExportNormalEliteBoxplotDocument | GraphExportGgS3DistributionDocument
  | GraphExportEnemyDamageTotalsDocument | GraphExportEnemyDamageTotalsTableDocument | GraphExportSkillDamageRateHistogramDocument
export type GraphExportLabId = 'physical-arts'

interface VoteReturnConditions extends PhysicalArtsVoteConditions {
  scrollY: number
  scrollLeft: number
}

interface VoteListSelection {
  query: string
  selectedId: string | null
  profession?: ProfessionId
  rarity?: number
}

interface VoteListReturnView extends VoteListSelection {
  operatorId?: string
  unit: VoteDisplayUnit
  page: number
}

export type VoteReturnView = VoteReturnConditions & (
  | { tab: 'overall' }
  | ({ tab: 'operators' } & VoteListReturnView)
  | ({ tab: 'skills'; sort: VoteSort } & VoteListReturnView)
)

export interface OperatorCoverageReturnView extends Omit<VoteReturnConditions, 'scrollLeft'>, VoteListSelection {
  tab: 'operator-coverage'
  status: 'all' | 'included' | 'outside'
  sort: 'name' | 'skills'
  offset: number
  density?: number
}

export interface EnemyDamageReturnView {
  tab: 'enemy-damage-comparison'
  aggregationVersion: string
  entryId: string
  enemyId: string
}

const ENEMY_DAMAGE_TOTALS_VALUE_SORT_KEYS = ['name', 'physicalTotal', 'artsTotal', 'difference', 'relativeDifference'] as const
const ENEMY_DAMAGE_TOTALS_SORT_KEYS = [...ENEMY_DAMAGE_TOTALS_VALUE_SORT_KEYS, 'skillCount'] as const
const ENEMY_DAMAGE_TOTALS_SKILL_SORT_KEYS = [...ENEMY_DAMAGE_TOTALS_VALUE_SORT_KEYS, 'skillIndex', 'skillName'] as const

interface EnemyDamageTotalsListConditions {
  query: string
  profession?: ProfessionId
  rarity?: number
  page: number
  outputKind: RelativeDamageOutputSelection
  sortDirection: 'ascending' | 'descending'
  scrollLeft: number
}

export interface EnemyDamageTotalsListState extends EnemyDamageTotalsListConditions {
  sortKey: typeof ENEMY_DAMAGE_TOTALS_SORT_KEYS[number]
  operatorId?: string
}

export interface EnemyDamageTotalsSkillListState extends EnemyDamageTotalsListConditions {
  sortKey: typeof ENEMY_DAMAGE_TOTALS_SKILL_SORT_KEYS[number]
  skillId?: string
  view?: 'table' | 'histogram'
}

export interface EnemyDamageTotalsReturnView {
  tab: 'enemy-damage-totals'
  aggregationVersion: string
  entryId: string
  scrollY: number
  activeTab?: 'operators' | 'skills' | 'individual'
  listState?: EnemyDamageTotalsListState
  skillListState?: EnemyDamageTotalsSkillListState
}

type EnemyDamageTotalsTableReturnView = EnemyDamageTotalsReturnView & (
  | { activeTab: 'operators'; listState: EnemyDamageTotalsListState }
  | { activeTab: 'skills'; skillListState: EnemyDamageTotalsSkillListState & { view?: 'table' } }
)

type SkillDamageRateHistogramReturnView = EnemyDamageTotalsReturnView & {
  activeTab: 'skills'
  skillListState: EnemyDamageTotalsSkillListState & { view: 'histogram'; skillId?: never }
}

export type NormalEliteStatsReturnView = (NormalEliteStatsSelection | NormalEliteV1Selection) & {
  tab: 'normal-elite-stats'
  aggregationVersion: string
}

export interface EnemyStatLevelReturnView {
  tab: 'enemy-stat-level'
  aggregationVersion: string
  enemyId: string
  scope: EnemyAggregationScope
}

export interface RelativeDamageMarginReturnView {
  tab: 'relative-damage-margin'
  aggregationVersion: string
  outputKind: RelativeDamageOutputSelection
  operatorId?: string
  skillKey?: string
  scrollY: number
}

export interface MainStorySpawnReturnView {
  tab: 'main-story-spawns'
  aggregationVersion: typeof MAIN_STORY_SPAWN_AGGREGATION_VERSION
  section: 'list' | 'chapters'
  chapterView: TableChartView
  chapterSort: MainStorySpawnChapterSort
  chapter: string
  stageId: string
  query: string
  view: 'units' | 'counts'
  sort: MainStorySpawnSort
  page: number
}

export type InkPavilionReturnView = {
  tab: 'ink-pavilion'
  aggregationVersion: 'v1'
  includeConditional: boolean
  routeView?: InkPavilionRouteView
  routeSection?: InkPavilionRouteSection
  showPlacement?: boolean
  placementRouteOpacity?: InkPavilionRouteOpacity
  attackRangeView?: InkPavilionAttackRangeView
  selectedOperatorId?: string | null
} & (
  | { mode: 'terrain'; routeSelection?: InkPavilionRouteSelection; showRoutes?: never }
  | { mode: 'enemies' | 'waves'; routeSelection?: InkPavilionRouteSelection; showRoutes?: boolean }
  | { mode: 'routes'; routeSelection: InkPavilionRouteSelection; showRoutes?: never }
)

type GraphExportDraftSource = {
  sourceLab: GraphExportLabId
}

export type GraphExportDraft = (GraphExportDraftSource & (
  | { document: SkillStageHistoryDocument; returnView: { tab: 'skill-stage-definitions'; aggregationVersion?: never } }
  | { document: GraphExportVoteDocument; returnView: VoteReturnView }
  | { document: GraphExportEnemyDamageDocument; returnView: EnemyDamageReturnView }
  | { document: GraphExportEnemyDamageTotalsDocument; returnView: EnemyDamageTotalsReturnView }
  | { document: GraphExportEnemyDamageTotalsTableDocument; returnView: EnemyDamageTotalsTableReturnView }
  | { document: GraphExportSkillDamageRateHistogramDocument; returnView: SkillDamageRateHistogramReturnView }
  | { document: GraphExportGgS3DistributionDocument; returnView: { tab: 'gg-s3-distribution'; aggregationVersion: string } }
  | { document: GraphExportNormalEliteStatsDocument | GraphExportNormalEliteBoxplotDocument; returnView: NormalEliteStatsReturnView }
  | { document: GraphExportStandardizedDocument; returnView: { tab: 'normal-elite-standardized'; aggregationVersion: string; settingsOpen: boolean } }
  | { document: GraphExportConversionDocument; returnView: {
      tab: 'normal-elite-conversion'; aggregationVersion: string; settingsOpen: boolean; detailOpen: boolean
    } }
  | { document: GraphExportBubblesDocument; returnView: { tab: 'normal-elite-bubbles'; aggregationVersion: string } }
  | { document: GraphExportRankSpawnsDocument; returnView: { tab: 'normal-elite-rank-spawns'; aggregationVersion: string } }
  | { document: GraphExportEnemyStatLevelDocument; returnView: EnemyStatLevelReturnView }
  | { document: GraphExportRelativeDamageMarginDocument; returnView: RelativeDamageMarginReturnView }
  | { document: GraphExportOperatorCoverageDocument; returnView: OperatorCoverageReturnView }
)) | { sourceLab?: never; document: GraphExportMainStorySpawnListDocument | GraphExportMainStoryChapterDocument; returnView: MainStorySpawnReturnView }
  | { sourceLab?: never; document: GraphExportInkPavilionDocument; returnView: InkPavilionReturnView }
  | { sourceLab?: never; document: Dc3ImageDocument; returnView: { tab: 'dc3'; hash: string; aggregationVersion?: never } }

const STORAGE_PREFIX = 'arknights-graph-export:v1:'
const skillSortKeys = ['operator', 'skillIndex', 'skillName', 'physicalWins', 'ties', 'artsWins', 'count']

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

function nonnegative(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
}

function nonempty(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

function validVotes(value: unknown): value is WeightedVotes {
  if (!record(value)) return false
  const { physicalWins, ties, artsWins, count } = value
  if (!nonnegative(physicalWins) || !nonnegative(ties) || !nonnegative(artsWins) || !nonnegative(count)) return false
  return Math.abs(physicalWins + ties + artsWins - count) <= 1e-8 * Math.max(1, count)
}

function isUnit(value: unknown) {
  return value === 'votes' || value === 'rate'
}

function isIndex(value: unknown): value is number {
  return nonnegative(value) && Number.isSafeInteger(value)
}

function strings(value: unknown) {
  return Array.isArray(value) && value.every(item => typeof item === 'string')
}

function validOperator(value: unknown) {
  return record(value) && typeof value.operatorId === 'string' && typeof value.operatorName === 'string' && validVotes(value.votes)
}

function validSkill(value: unknown) {
  return record(value) && isIndex(value.skillIndex) && typeof value.skillName === 'string'
}

function validOperatorWithSkills(value: unknown) {
  return record(value) && validOperator(value) && Array.isArray(value.skills)
    && value.skills.every(skill => record(skill) && typeof skill.key === 'string' && validSkill(skill) && validVotes(skill.votes))
}

function validTable(value: unknown): boolean {
  if (!record(value)) return false
  if (value.view === 'overall') return validVotes(value.votes)
  if (!isUnit(value.unit)) return false
  switch (value.view) {
    case 'operator-list':
      return Array.isArray(value.rows) && value.rows.every(validOperator)
    case 'operator-detail':
      return validOperatorWithSkills(value.operator)
    case 'skill-list':
      return isIndex(value.page) && Array.isArray(value.rows) && value.rows.every(row =>
        record(row) && typeof row.id === 'string' && record(row.operator) && typeof row.operator.operatorName === 'string'
        && validSkill(row.skill) && validVotes(row.votes))
    default:
      return false
  }
}

function validStatLevelDistribution(value: unknown, total: number): boolean {
  if (!record(value)) return false
  let count = 0
  for (const split of [value.lower, value.equal, value.higher]) {
    if (!record(split) || !nonnegative(split.count) || !nonnegative(split.share)
      || split.share > 1 + 1e-8 || Math.abs(split.share - split.count / total) > 1e-8) return false
    count += split.count
  }
  return Math.abs(count - total) <= 1e-8 * Math.max(1, total)
}

function validStatLevelRow(value: unknown, key: string, label: string, total: number): value is Record<string, unknown> {
  if (!record(value) || value.key !== key || value.label !== label) return false
  if (value.value === null) return value.rating === null && value.distribution === null
  return typeof value.value === 'number' && Number.isFinite(value.value)
    && (value.rating === null || nonempty(value.rating)) && validStatLevelDistribution(value.distribution, total)
}

function validStatLevelResult(value: unknown): boolean {
  if (!record(value) || !nonnegative(value.total) || value.total === 0
    || !Array.isArray(value.rows) || value.rows.length !== 2) return false
  const [defense, resistance] = value.rows
  return validStatLevelRow(defense, 'defense', '防御力', value.total)
    && validStatLevelRow(resistance, 'magicResistance', '術耐性', value.total)
    && (defense.value !== null || resistance.value !== null)
}

function validRelativeMarginWinner(value: unknown): value is RelativeDamageMarginWinner {
  if (!record(value) || !nonnegative(value.votes)) return false
  if (value.votes === 0) return value.median === null && value.p90 === null
  return nonnegative(value.median) && value.median > 0 && nonnegative(value.p90)
    && value.median <= value.p90 && value.p90 <= 100
}

function validRelativeMarginSkill(value: unknown, operatorId: string): boolean {
  if (!record(value) || !nonempty(value.key) || !nonempty(value.name) || !isIndex(value.index) || value.index === 0) return false
  // createSkillJsonSelectionKey encodes the owning operator, slot, and skill ID.
  const key: unknown = JSON.parse(value.key)
  return Array.isArray(key) && key.length === 3 && key[0] === operatorId && key[1] === value.index && typeof key[2] === 'string'
}

function validRelativeDamageMarginResult(value: unknown): boolean {
  if (!record(value)) return false
  const { physical, arts, ties, totalVotes, stageCount, skillCount, bins } = value
  if (!validRelativeMarginWinner(physical) || !validRelativeMarginWinner(arts)
    || !validVotes({ physicalWins: physical.votes, artsWins: arts.votes, ties, count: totalVotes })
    || !isIndex(stageCount) || !isIndex(skillCount) || skillCount > stageCount
    || !Array.isArray(bins) || bins.length !== 200 / RELATIVE_DAMAGE_MARGIN_BIN_WIDTH) return false
  if (!bins.every((bin, index) => {
    const lower = index * RELATIVE_DAMAGE_MARGIN_BIN_WIDTH - 100
    return record(bin) && bin.lower === lower && bin.upper === lower + RELATIVE_DAMAGE_MARGIN_BIN_WIDTH && nonnegative(bin.votes)
  })) return false
  const sum = (side: readonly { votes: number }[]) => side.reduce((total, bin) => total + bin.votes, 0)
  const half = bins.length / 2
  return Math.abs(sum(bins.slice(0, half)) - arts.votes) <= 1e-8 * Math.max(1, arts.votes)
    && Math.abs(sum(bins.slice(half)) - physical.votes) <= 1e-8 * Math.max(1, physical.votes)
}

function validChapterSpawnSelection(value: unknown): boolean {
  return record(value) && typeof value.query === 'string' && nonempty(value.sortLabel) && nonempty(value.scopeLabel)
    && isIndex(value.confirmedCount) && isIndex(value.stageCount) && isIndex(value.partialStageCount)
    && Array.isArray(value.rows) && value.rows.length > 0 && value.rows.every(row => record(row)
      && isIndex(row.chapter) && isIndex(row.count) && isIndex(row.stageCount) && isIndex(row.partialStageCount))
}

function validOperatorCoverageTile(tile: unknown): boolean {
  return record(tile) && nonempty(tile.operatorId) && nonempty(tile.operatorName)
    && (tile.status === 'full' || tile.status === 'partial' || tile.status === 'outside')
}

function validOperatorCoverageDocument(value: Record<string, unknown>): boolean {
  const { tiles, filteredTiles, columns, counts, range } = value
  if (!isIndex(columns) || columns < 3 || columns > MAX_OPERATOR_COVERAGE_COLUMNS
    || !Array.isArray(tiles) || !tiles.length || tiles.length > columns * MAX_OPERATOR_COVERAGE_ROWS
    || !record(range) || !isIndex(range.start) || !isIndex(range.end) || !isIndex(range.total)
    || range.start < 1 || range.end - range.start + 1 !== tiles.length || range.end > range.total || !record(counts)) return false
  const { full, partial, outside } = counts
  if (!isIndex(full) || !isIndex(partial) || !isIndex(outside) || full + partial + outside < range.total
    || !tiles.every(validOperatorCoverageTile)) return false
  if (filteredTiles === undefined) return true
  const pageStart = range.start - 1
  return Array.isArray(filteredTiles) && filteredTiles.length === range.total
    && filteredTiles.every(validOperatorCoverageTile)
    && tiles.every((tile, index) => {
      const filteredTile = filteredTiles[pageStart + index]
      return filteredTile.operatorId === tile.operatorId && filteredTile.operatorName === tile.operatorName
        && filteredTile.status === tile.status
    })
}

function validTableImageSource(value: unknown): value is GraphExportTableImageSource {
  if (!record(value)) return false
  const { columns, rows, rangeLabel } = value
  return (rangeLabel === undefined || nonempty(rangeLabel))
    && Array.isArray(columns) && columns.length > 0 && columns.every(column => record(column) && nonempty(column.label)
      && (column.numeric === undefined || typeof column.numeric === 'boolean')
      && (column.swatch === undefined || column.swatch === 'physical' || column.swatch === 'arts'))
    && Array.isArray(rows) && rows.length > 0
    && rows.every(row => strings(row) && row.length === columns.length)
}

function validSkillDamageRateHistogram(value: unknown): value is SkillDamageRateHistogram {
  if (!record(value)) return false
  const { bins, skillCount, ties, below, above, unavailable } = value
  const binCount = (SKILL_DAMAGE_RATE_MAX - SKILL_DAMAGE_RATE_MIN) / SKILL_DAMAGE_RATE_BIN_WIDTH
  if (!isIndex(skillCount) || skillCount === 0 || !isIndex(ties) || !isIndex(below) || !isIndex(above)
    || !isIndex(unavailable) || !Array.isArray(bins) || bins.length !== binCount) return false
  let total = ties + below + above + unavailable
  for (const [index, bin] of bins.entries()) {
    const lower = SKILL_DAMAGE_RATE_MIN + index * SKILL_DAMAGE_RATE_BIN_WIDTH
    if (!record(bin) || bin.lower !== lower || bin.upper !== lower + SKILL_DAMAGE_RATE_BIN_WIDTH || !isIndex(bin.count)) return false
    total += bin.count
  }
  return total === skillCount
}

function validStandardizedRows(rows: unknown): rows is StandardizedRow[] {
  if (!Array.isArray(rows) || rows.length !== STANDARDIZED_METRICS.length) return false
  return STANDARDIZED_METRICS.every(({ key, label }, index) => {
    const row: unknown = rows[index]
    if (!record(row) || row.key !== key || row.label !== label
      || !isIndex(row.normalCount) || !isIndex(row.eliteCount)) return false
    const { normalRaw, eliteRaw, normalZ, eliteZ, difference } = row
    if (![normalRaw, eliteRaw, normalZ, eliteZ, difference].every(n => n === null || Number.isFinite(n))) return false
    if (normalZ === null && eliteZ === null) return difference === null
    return row.normalCount > 0 && row.eliteCount > 0 && normalRaw !== null && eliteRaw !== null
      && typeof normalZ === 'number' && typeof eliteZ === 'number' && difference === eliteZ - normalZ
  })
}

function validDc3Bars(value: unknown): value is Dc3CoverageRow[] {
  return Array.isArray(value) && value.length > 0 && value.every(row => {
    if (!record(row) || !nonempty(row.label) || !nonempty(row.unit) || !isIndex(row.total)
      || (row.countUnit !== undefined && !nonempty(row.countUnit))
      || !Array.isArray(row.buckets) || !row.buckets.length) return false
    let total = 0
    for (const bucket of row.buckets) {
      if (!record(bucket) || !nonempty(bucket.key) || !nonempty(bucket.label) || !isIndex(bucket.count)
        || !nonempty(bucket.color) || !/^var\(--(?:coverage-bar-(?:blue|gold|rose|gray|light-gray)|damage-three-module-partial)\)$/.test(bucket.color)) return false
      total += bucket.count
    }
    return total === row.total
  })
}

function validDocument(value: unknown): value is GraphExportDocument {
  if (!record(value) || !nonempty(value.title) || !strings(value.conditions)) return false
  if (value.kind === 'dc3-table') return validTableImageSource(value.table)
  if (value.kind === 'dc3-coverage') return validDc3Bars(value.rows)
    && (value.groupSize === undefined || (isIndex(value.groupSize) && value.groupSize > 0 && value.rows.length % value.groupSize === 0))
  if (value.kind === 'skill-stage-history') {
    const { rows } = value
    if (!Array.isArray(rows) || !rows.length) return false
    const legacy = rows[0]?.votes === undefined
    return rows.every((row, index) =>
      record(row) && row.version === 'v' + (rows.length - index) && nonempty(row.summary)
      && (legacy ? row.votes === undefined : row.votes === null || (validVotes(row.votes) && row.votes.count > 0)))
  }
  if (value.kind === 'ink-pavilion') {
    if (value.dataVersion !== 1 || typeof value.includeConditional !== 'boolean') return false
    if (value.enemyClassVersion !== undefined
      && (value.mode !== 'enemies' || value.enemyClassVersion !== INK_PAVILION_ENEMY_CLASS_VERSION)) return false
    if (value.mode === 'routes') {
      const { routeSelection, appearanceVersion, routeView, trafficVersion, routeSection, routeSectionVersion, routeClassVersion } = value
      return isInkPavilionRouteSelection(routeSelection) && isInkPavilionAppearanceVersion(appearanceVersion)
        && (routeView === undefined || isInkPavilionRouteView(routeView))
        && (trafficVersion === undefined
          || (routeView === 'estimate' && trafficVersion === 1)
          || (routeView === 'connections' && trafficVersion === 2))
        && (routeClassVersion === undefined || (trafficVersion !== undefined
          && (routeClassVersion === INK_PAVILION_ROUTE_CLASS_VERSION || routeClassVersion === INK_PAVILION_ROUTE_CLASS_DISPLAY_VERSION)))
        && (routeSection === undefined ? routeSectionVersion === undefined
          : isInkPavilionRouteSection(routeSection) && routeSectionVersion === INK_PAVILION_ROUTE_SECTION_VERSION
            && (routeSection === 'all' || trafficVersion !== undefined)
            && (routeSelection === 'all' || getInkPavilionRouteData(routeSection).groups.some(group => group.entrance === routeSelection)))
    }
    if (value.routeSelection !== undefined || value.routeView !== undefined || value.trafficVersion !== undefined
      || value.routeSection !== undefined || value.routeSectionVersion !== undefined || value.routeClassVersion !== undefined) return false
    return value.mode === 'terrain'
      ? value.appearanceVersion === undefined || isInkPavilionAppearanceVersion(value.appearanceVersion)
      : (value.mode === 'enemies' || value.mode === 'waves') && value.appearanceVersion === undefined
  }
  if (value.kind === 'enemy-damage-comparison') {
    return nonnegative(value.physical) && nonnegative(value.arts) && nonempty(value.unitLabel)
      && (value.footerConditions === undefined || strings(value.footerConditions))
  }
  if (value.kind === 'enemy-damage-totals') {
    const { result } = value
    return nonempty(value.aggregationVersion) && nonempty(value.entryId) && nonempty(value.unitLabel)
      && (value.footerConditions === undefined || strings(value.footerConditions))
      && record(result) && nonnegative(result.physical) && nonnegative(result.arts)
      && validVotes(result.votes) && result.votes.count > 0
  }
  if (value.kind === 'enemy-damage-totals-table') {
    return nonempty(value.aggregationVersion) && validTableImageSource(value.table)
      && (value.footerConditions === undefined || strings(value.footerConditions))
  }
  if (value.kind === 'gg-s3-distribution' || value.kind === 'gg-s3-distribution-chart') {
    if (value.aggregationVersion !== GG_S3_V1.enemyVersion || value.analysisVersion !== GG_S3_V1.version) return false
    if (value.kind === 'gg-s3-distribution-chart') {
      return strings(value.footerConditions) && Array.isArray(value.bins) && value.bins.length === GG_S3_V1.scales.length
        && value.bins.every((bin, i) => record(bin) && bin.scale === GG_S3_V1.scales[i]
          && nonnegative(bin.hits) && nonnegative(bin.share) && bin.share <= 100)
    }
    return validTableImageSource(value.table) && value.table.columns.length === 3
      && value.table.rows.length === GG_S3_V1.scales.length
  }
  if (value.kind === 'normal-elite-standardized') {
    const { selection } = value
    return value.aggregationVersion === NORMAL_ELITE_AGGREGATION_VERSION && value.analysisVersion === STANDARDIZED_STATS_VERSION
      && record(selection) && (selection.scope === 'main' || selection.scope === 'all')
      && (selection.unit === 'SPAWNS' || selection.unit === 'TYPES')
      && (selection.mode === 'chart' || selection.mode === 'table')
      && (selection.statistic === 'mean' || selection.statistic === 'median') && validStandardizedRows(value.rows)
  }
  if (value.kind === 'normal-elite-conversion') {
    const { selection, conditions, otherReferences } = value
    if (value.aggregationVersion !== NORMAL_ELITE_AGGREGATION_VERSION || value.analysisVersion !== CONVERSION_VERSION
      || !isConversionSelection(selection) || !isConversionReference(value.reference)
      || conditions.length !== 3 || !conditions.every(nonempty)
      || conditions[2] !== conversionSelectionLabel(selection.enemy)) return false
    const { enemy } = selection
    if (otherReferences === undefined) return !Array.isArray(enemy)
    const first = Array.isArray(enemy) ? enemy[0] : enemy
    if (!record(otherReferences) || !Object.entries(otherReferences).every(([key, reference]) =>
      key !== first && isConversionEnemy(key) && isConversionReference(reference))) return false
    return Array.isArray(enemy)
      ? enemy.slice(1).every(key => Object.hasOwn(otherReferences, key))
      : Object.keys(otherReferences).length === CONVERSION_ENEMIES.length - 1
  }
  if (value.kind === 'normal-elite-bubbles') {
    const { aggregationVersion, analysisVersion, data, selection, conditions, correlations } = value
    if (aggregationVersion !== NORMAL_ELITE_AGGREGATION_VERSION || !isBubbleData(data)
      || !isBubbleSelection(selection, data) || !conditions.every(nonempty)) return false
    if (analysisVersion === 'v2' || analysisVersion === 'v3') {
      if (selection.unit !== undefined || correlations !== undefined || conditions.length !== 4) return false
      return analysisVersion === 'v2' ? selection.mode === undefined
        : selection.mode !== undefined && selection.groups !== undefined
    }
    if (analysisVersion !== BUBBLES_VERSION || !selection.mode || !selection.unit || !selection.groups
      || conditions[0] !== 'メインストーリー' || conditions[2] !== bubbleRangeLabel(selection.limit)) return false
    if (correlations !== undefined) {
      return conditions.length === 3 && conditions[1] === bubbleGroupLabel({ ...selection, mode: 'split' })
        && isBubbleCorrelationSnapshot(correlations, selection)
    }
    return conditions.length === 4 && conditions[1] === (selection.unit === 'SPAWNS' ? '出現回数' : '種類数')
  }
  if (value.kind === 'normal-elite-rank-spawns') {
    const { aggregationVersion, analysisVersion, metric, view, grouped, conditions } = value
    if (analysisVersion === 'v1') {
      if (view !== undefined || (grouped !== undefined && typeof grouped !== 'boolean')) return false
    } else if (analysisVersion !== RANK_SPAWNS_VERSION || !isRankSpawnView(view) || typeof grouped !== 'boolean') return false
    return aggregationVersion === NORMAL_ELITE_AGGREGATION_VERSION
      && isRankSpawnMetric(metric) && isRankSpawnBins(value.bins, metric)
      && value.title === rankSpawnTitle(metric, view)
      && conditions.length === 4 && conditions[0] === 'メインストーリー' && conditions[1] === '出現回数'
      && conditions[2] === `集計版 ${aggregationVersion}` && conditions[3] === `分析版 ${analysisVersion}`
  }
  if (value.kind === 'normal-elite-stats') {
    return value.aggregationVersion === NORMAL_ELITE_AGGREGATION_VERSION
      && validTableImageSource(value.table) && value.table.columns.length === 4
  }
  if (value.kind === 'normal-elite-boxplot') {
    const { selection, otherSeries } = value
    const validSeries = (rows: unknown) => isNormalEliteBoxSeries(rows) && rows.some(row => row.validCount > 0)
    return value.aggregationVersion === NORMAL_ELITE_AGGREGATION_VERSION
      && (value.footerConditions === undefined || strings(value.footerConditions))
      && record(selection) && validSeries(value.series)
      && (otherSeries === undefined || (record(otherSeries)
        && Object.keys(otherSeries).length === NORMAL_ELITE_METRICS.length - 1
        && NORMAL_ELITE_METRICS.every(({ key }) => key === selection.metric || validSeries(otherSeries[key]))))
  }
  if (value.kind === 'enemy-damage-totals-histogram') {
    return nonempty(value.aggregationVersion) && validSkillDamageRateHistogram(value.result)
      && (value.footerConditions === undefined || strings(value.footerConditions))
      && (value.filenameConditions === undefined || strings(value.filenameConditions))
  }
  if (value.kind === 'enemy-stat-level') {
    return nonempty(value.aggregationVersion) && validStatLevelResult(value.result)
      && (value.chartMode === undefined || ENEMY_STAT_LEVEL_CHART_VIEWS.some(([mode]) => mode === value.chartMode))
  }
  if (value.kind === 'relative-damage-margin') {
    if (!isRelativeDamageOutputSelection(value.outputKind) || !validRelativeDamageMarginResult(value.result)) return false
    const { operator, skill } = value
    if (operator === undefined) return skill === undefined
    return record(operator) && nonempty(operator.id) && nonempty(operator.name)
      && (skill === undefined || validRelativeMarginSkill(skill, operator.id))
  }
  if (value.kind === 'operator-coverage') return validOperatorCoverageDocument(value)
  if (value.kind === 'main-story-spawn-list') {
    const range = value.currentPageRange
    return Array.isArray(value.stageIds) && value.stageIds.length > 0 && value.stageIds.every(nonempty)
      && isIndex(value.totalRows) && record(range) && isIndex(range.start) && isIndex(range.end)
      && range.start > 0 && range.start <= range.end && range.end <= value.totalRows
  }
  if (value.kind === 'main-story-chapter-spawns') {
    return (value.format === 'table' || value.format === 'chart') && validChapterSpawnSelection(value.selection)
  }
  if (value.kind === 'operator-vote-breakdown') {
    return validOperatorWithSkills(value.operator) && isUnit(value.unit)
      && (value.footerConditions === undefined || strings(value.footerConditions))
  }
  return value.kind === 'vote-breakdown' ? validVotes(value.votes)
    : value.kind === 'vote-table' && validTable(value.table) && (value.filenameConditions === undefined || strings(value.filenameConditions))
}

function validVoteConditions(value: Record<string, unknown>): boolean {
  return typeof value.aggregationVersion === 'string' && !!value.aggregationVersion
    && (value.enemyLevels === undefined || isVoteEnemyLevels(value.enemyLevels))
    && (value.scope === 'all' || value.scope === 'main') && (value.policy === 'apply' || value.policy === 'excludeAttributeEffects')
    && typeof value.kind === 'string' && ['ALL', 'NORMAL', 'NEXT_ATTACK', 'COUNTER', 'SKILL_ACTION'].includes(value.kind)
    && nonnegative(value.scrollY)
}

function validVoteListSelection(value: Record<string, unknown>): boolean {
  const { profession, rarity } = value
  return typeof value.query === 'string' && (value.selectedId === null || (typeof value.selectedId === 'string' && !!value.selectedId))
    && (profession === undefined || PROFESSION_ORDER.some(id => id === profession))
    && (rarity === undefined || (isIndex(rarity) && rarity >= 1 && rarity <= 6))
}

function validView(value: unknown): value is VoteReturnView {
  if (!record(value) || !validVoteConditions(value) || !nonnegative(value.scrollLeft)) return false
  if (value.tab === 'overall') return true
  if (!validVoteListSelection(value) || !isUnit(value.unit) || !isIndex(value.page)) return false
  if (value.operatorId !== undefined && (!nonempty(value.operatorId) || !nonempty(value.query))) return false
  return value.tab === 'operators' || (value.tab === 'skills' && record(value.sort)
    && typeof value.sort.key === 'string' && skillSortKeys.includes(value.sort.key)
    && (value.sort.direction === 'asc' || value.sort.direction === 'desc'))
}

function validOperatorCoverageView(value: Record<string, unknown>): value is Record<string, unknown> & OperatorCoverageReturnView {
  return value.tab === 'operator-coverage' && validVoteConditions(value) && validVoteListSelection(value)
    && (value.status === 'all' || value.status === 'included' || value.status === 'outside')
    && (value.sort === 'name' || value.sort === 'skills') && isIndex(value.offset)
    && (value.density === undefined || isOperatorCoverageDensity(value.density))
}

function validEnemyDamageView(value: Record<string, unknown>): value is Record<string, unknown> & EnemyDamageReturnView {
  return value.tab === 'enemy-damage-comparison' && nonempty(value.aggregationVersion)
    && nonempty(value.entryId) && nonempty(value.enemyId)
}

function validEnemyDamageTotalsListConditions(value: Record<string, unknown>): boolean {
  return typeof value.query === 'string' && isIndex(value.page) && nonnegative(value.scrollLeft)
    && isRelativeDamageOutputSelection(value.outputKind)
    && (value.sortDirection === 'ascending' || value.sortDirection === 'descending')
    && (value.profession === undefined || PROFESSION_ORDER.some(id => id === value.profession))
    && (value.rarity === undefined || (isIndex(value.rarity) && value.rarity >= 1 && value.rarity <= 6))
}

function validEnemyDamageTotalsListState(value: unknown): value is EnemyDamageTotalsListState {
  return record(value) && validEnemyDamageTotalsListConditions(value)
    && ENEMY_DAMAGE_TOTALS_SORT_KEYS.some(key => key === value.sortKey)
    && (value.operatorId === undefined || nonempty(value.operatorId))
}

function validEnemyDamageTotalsSkillListState(value: unknown): value is EnemyDamageTotalsSkillListState {
  return record(value) && validEnemyDamageTotalsListConditions(value)
    && ENEMY_DAMAGE_TOTALS_SKILL_SORT_KEYS.some(key => key === value.sortKey)
    && (value.skillId === undefined || nonempty(value.skillId))
    && (value.view === undefined || value.view === 'table' || value.view === 'histogram')
}

function validEnemyDamageTotalsView(value: Record<string, unknown>, aggregationVersion: string):
  value is Record<string, unknown> & EnemyDamageTotalsReturnView {
  return value.tab === 'enemy-damage-totals' && value.aggregationVersion === aggregationVersion
    && nonempty(value.entryId) && nonnegative(value.scrollY)
    && (value.activeTab === undefined || value.activeTab === 'operators'
      || value.activeTab === 'skills' || value.activeTab === 'individual')
    && (value.listState === undefined ? value.activeTab !== 'operators' : validEnemyDamageTotalsListState(value.listState))
    && (value.skillListState === undefined ? value.activeTab !== 'skills' : validEnemyDamageTotalsSkillListState(value.skillListState))
}

function validEnemyDamageTotalsTableView(value: Record<string, unknown>, aggregationVersion: string):
  value is Record<string, unknown> & EnemyDamageTotalsTableReturnView {
  return validEnemyDamageTotalsView(value, aggregationVersion)
    && ((value.activeTab === 'operators' && value.listState !== undefined)
      || (value.activeTab === 'skills' && value.skillListState !== undefined && value.skillListState.view !== 'histogram'))
}

function validSkillDamageRateHistogramView(value: Record<string, unknown>, aggregationVersion: string):
  value is Record<string, unknown> & SkillDamageRateHistogramReturnView {
  return validEnemyDamageTotalsView(value, aggregationVersion) && value.activeTab === 'skills'
    && value.skillListState?.view === 'histogram' && value.skillListState.skillId === undefined
}

function validNormalEliteStatsView(value: Record<string, unknown>, document: GraphExportNormalEliteStatsDocument | GraphExportNormalEliteBoxplotDocument):
  value is Record<string, unknown> & NormalEliteStatsReturnView {
  if (value.tab !== 'normal-elite-stats' || value.aggregationVersion !== document.aggregationVersion
    || !isNormalEliteStatsSelection(value)) return false
  if (document.kind === 'normal-elite-boxplot') {
    const { metric, range, scope, unit } = document.selection
    return value.mode === 'chart' && value.metric === metric && value.range === range && value.scope === scope && value.unit === unit
  }
  return value.mode !== 'chart'
    && document.table.rows.length === (value.mode === 'list' ? NORMAL_ELITE_METRICS.length : NORMAL_ELITE_STATISTICS.length)
}

function validEnemyStatLevelView(value: Record<string, unknown>): value is Record<string, unknown> & EnemyStatLevelReturnView {
  return value.tab === 'enemy-stat-level' && nonempty(value.aggregationVersion)
    && nonempty(value.enemyId) && (value.scope === 'main' || value.scope === 'all')
}

function validRelativeDamageMarginView(value: Record<string, unknown>): value is Record<string, unknown> & RelativeDamageMarginReturnView {
  return value.tab === 'relative-damage-margin' && nonempty(value.aggregationVersion)
    && isRelativeDamageOutputSelection(value.outputKind) && nonnegative(value.scrollY)
    && (value.operatorId === undefined || nonempty(value.operatorId))
    && (value.skillKey === undefined || nonempty(value.skillKey))
}

function validMainStorySpawnView(value: Record<string, unknown>): value is Record<string, unknown> & MainStorySpawnReturnView {
  const { chapterSort, sort } = value
  return value.tab === 'main-story-spawns' && value.aggregationVersion === MAIN_STORY_SPAWN_AGGREGATION_VERSION
    && (value.section === 'list' || value.section === 'chapters')
    && (value.chapterView === 'table' || value.chapterView === 'chart')
    && record(chapterSort) && (chapterSort.key === 'chapter' || chapterSort.key === 'count')
    && (chapterSort.direction === 'asc' || chapterSort.direction === 'desc')
    && typeof value.chapter === 'string' && typeof value.stageId === 'string' && typeof value.query === 'string'
    && (value.view === 'units' || value.view === 'counts') && isIndex(value.page)
    && record(sort) && typeof sort.key === 'string'
    && ['hp', 'attack', 'defense', 'resistance', 'stage', 'enemyName', 'wave', 'time', 'entrance', 'count'].includes(sort.key)
    && (sort.direction === 'asc' || sort.direction === 'desc')
}

function validInkPavilionView(value: Record<string, unknown>, document: GraphExportInkPavilionDocument):
  value is Record<string, unknown> & InkPavilionReturnView {
  return value.tab === 'ink-pavilion' && value.aggregationVersion === 'v1' && value.mode === document.mode
    && value.includeConditional === document.includeConditional
    && (value.showRoutes === undefined
      || ((document.mode === 'enemies' || document.mode === 'waves') && typeof value.showRoutes === 'boolean'))
    && (value.showPlacement === undefined || typeof value.showPlacement === 'boolean')
    && (value.placementRouteOpacity === undefined || isInkPavilionRouteOpacity(value.placementRouteOpacity))
    && (value.attackRangeView === undefined || isInkPavilionAttackRangeView(value.attackRangeView))
    && (value.selectedOperatorId == null || typeof value.selectedOperatorId === 'string')
    && (value.routeView === undefined || isInkPavilionRouteView(value.routeView))
    && (value.routeSection === undefined || isInkPavilionRouteSection(value.routeSection))
    && (document.mode === 'routes' ? value.routeSelection === document.routeSelection
      && (value.routeView ?? 'connections') === (document.routeView ?? 'connections')
      && (value.routeSection ?? 'all') === (document.routeSection ?? 'all')
      : value.routeSelection === undefined || isInkPavilionRouteSelection(value.routeSelection))
}

export function readGraphExportDraft(id: string): GraphExportDraft | null {
  try {
    const saved = window.sessionStorage.getItem(STORAGE_PREFIX + id)
    const draft: unknown = saved && JSON.parse(saved)
    if (!record(draft) || !validDocument(draft.document) || !record(draft.returnView)) return null
    const view = draft.returnView
    if (draft.document.kind === 'dc3-table' || draft.document.kind === 'dc3-coverage') {
      if (draft.sourceLab !== undefined || view.tab !== 'dc3' || !nonempty(view.hash)) return null
      const { view: page } = parseHashRoute(view.hash)
      if (page !== 'damage-three' && page !== 'damage-three-comparison' && page !== 'damage-three-coverage') return null
      if (draft.document.kind === 'dc3-coverage' && page !== 'damage-three-coverage') return null
      return { document: draft.document, returnView: { tab: 'dc3', hash: view.hash } }
    }
    if (draft.document.kind === 'ink-pavilion') {
      if (draft.sourceLab !== undefined || !validInkPavilionView(view, draft.document)) return null
      const { tab, aggregationVersion, mode, includeConditional, routeSelection, routeView, routeSection,
        showPlacement, placementRouteOpacity, attackRangeView, selectedOperatorId } = view
      const common = { tab, aggregationVersion, includeConditional,
        ...(routeView === undefined ? {} : { routeView }),
        ...(routeSection === undefined ? {} : { routeSection }),
        ...(showPlacement === undefined ? {} : { showPlacement }),
        ...(placementRouteOpacity === undefined ? {} : { placementRouteOpacity }),
        ...(attackRangeView === undefined ? {} : { attackRangeView }),
        ...(selectedOperatorId === undefined ? {} : { selectedOperatorId }),
      }
      const returnView: InkPavilionReturnView = mode === 'routes'
        ? { ...common, mode, routeSelection }
        : {
            ...common,
            ...(routeSelection === undefined ? {} : { routeSelection }),
            ...(mode !== 'terrain' && view.showRoutes !== undefined ? { mode, showRoutes: view.showRoutes } : { mode }),
          }
      return { document: draft.document, returnView }
    }
    if (draft.document.kind === 'main-story-spawn-list' || draft.document.kind === 'main-story-chapter-spawns') {
      const section = draft.document.kind === 'main-story-spawn-list' ? 'list' : 'chapters'
      return draft.sourceLab === undefined && validMainStorySpawnView(view) && view.section === section
        ? { document: draft.document, returnView: view } : null
    }
    // The physical-arts lab was the only producer before sourceLab was recorded.
    const sourceLab = draft.sourceLab === undefined ? 'physical-arts' : draft.sourceLab
    if (sourceLab !== 'physical-arts') return null
    if (draft.document.kind === 'skill-stage-history') {
      return view.tab === 'skill-stage-definitions'
        ? { sourceLab, document: draft.document, returnView: { tab: view.tab } } : null
    }
    if (draft.document.kind === 'enemy-damage-comparison') {
      return validEnemyDamageView(view) ? { sourceLab, document: draft.document, returnView: view } : null
    }
    if (draft.document.kind === 'enemy-damage-totals') {
      return validEnemyDamageTotalsView(view, draft.document.aggregationVersion) && view.entryId === draft.document.entryId
        ? { sourceLab, document: draft.document, returnView: view } : null
    }
    if (draft.document.kind === 'enemy-damage-totals-table') {
      return validEnemyDamageTotalsTableView(view, draft.document.aggregationVersion)
        ? { sourceLab, document: draft.document, returnView: view } : null
    }
    if (draft.document.kind === 'enemy-damage-totals-histogram') {
      return validSkillDamageRateHistogramView(view, draft.document.aggregationVersion)
        ? { sourceLab, document: draft.document, returnView: view } : null
    }
    if (draft.document.kind === 'gg-s3-distribution' || draft.document.kind === 'gg-s3-distribution-chart') {
      return view.tab === 'gg-s3-distribution' && view.aggregationVersion === draft.document.aggregationVersion
        ? { sourceLab, document: draft.document, returnView: { tab: view.tab, aggregationVersion: view.aggregationVersion } } : null
    }
    if (draft.document.kind === 'normal-elite-standardized') {
      return view.tab === draft.document.kind && view.aggregationVersion === draft.document.aggregationVersion && typeof view.settingsOpen === 'boolean'
        ? { sourceLab, document: draft.document, returnView: { tab: view.tab, aggregationVersion: view.aggregationVersion, settingsOpen: view.settingsOpen } } : null
    }
    if (draft.document.kind === 'normal-elite-conversion') {
      const { tab, aggregationVersion, settingsOpen, detailOpen } = view
      return tab === draft.document.kind && aggregationVersion === draft.document.aggregationVersion
        && typeof settingsOpen === 'boolean' && typeof detailOpen === 'boolean'
        ? { sourceLab, document: draft.document, returnView: { tab, aggregationVersion, settingsOpen, detailOpen } } : null
    }
    if (draft.document.kind === 'normal-elite-bubbles') {
      const { tab, aggregationVersion } = view
      return tab === draft.document.kind && aggregationVersion === draft.document.aggregationVersion
        ? { sourceLab, document: draft.document, returnView: { tab, aggregationVersion } } : null
    }
    if (draft.document.kind === 'normal-elite-rank-spawns') {
      const { tab, aggregationVersion } = view
      return tab === draft.document.kind && aggregationVersion === draft.document.aggregationVersion
        ? { sourceLab, document: draft.document, returnView: { tab, aggregationVersion } } : null
    }
    if (draft.document.kind === 'normal-elite-stats' || draft.document.kind === 'normal-elite-boxplot') {
      return validNormalEliteStatsView(view, draft.document)
        ? { sourceLab, document: draft.document, returnView: view } : null
    }
    if (draft.document.kind === 'enemy-stat-level') {
      return validEnemyStatLevelView(view) && view.aggregationVersion === draft.document.aggregationVersion
        ? { sourceLab, document: draft.document, returnView: view } : null
    }
    if (draft.document.kind === 'relative-damage-margin') {
      return validRelativeDamageMarginView(view) && view.outputKind === draft.document.outputKind
        && view.operatorId === draft.document.operator?.id
        && view.skillKey === draft.document.skill?.key
        ? { sourceLab, document: draft.document, returnView: view } : null
    }
    if (draft.document.kind === 'operator-coverage') {
      return validOperatorCoverageView(view) && view.offset === draft.document.range.start - 1
        ? { sourceLab, document: draft.document, returnView: view } : null
    }
    // The original v1 breakdown always opened from a selected row of the skills tab.
    const returnView = view.tab === undefined && draft.document.kind === 'vote-breakdown' && typeof view.selectedId === 'string'
      ? { ...view, tab: 'skills' } : view
    return validView(returnView) ? { sourceLab, document: draft.document, returnView } : null
  } catch {
    return null
  }
}

export function graphExportReturnHash(id: string, aggregationVersion = '', tab?: GraphExportDraft['returnView']['tab']) {
  if (tab === 'dc3') {
    const view = readGraphExportDraft(id)?.returnView
    return view?.tab === 'dc3' ? view.hash : '#/dc3'
  }
  if (tab === 'skill-stage-definitions') return SKILL_STAGE_DEFINITIONS_HASH
  if (tab === 'main-story-spawns') return MAIN_STORY_SPAWNS_HASH + '?' + new URLSearchParams({ exportReturn: id })
  if (tab === 'gg-s3-distribution') return GG_S3_DISTRIBUTION_HASH + '?' + new URLSearchParams({ exportReturn: id })
  if (tab === 'normal-elite-stats') return NORMAL_ELITE_STATS_HASH + '?' + new URLSearchParams({ exportReturn: id })
  if (tab === 'normal-elite-standardized') return NORMAL_ELITE_STANDARDIZED_HASH + '?' + new URLSearchParams({ exportReturn: id })
  if (tab === 'normal-elite-conversion') return NORMAL_ELITE_CONVERSION_HASH + '?' + new URLSearchParams({ exportReturn: id })
  if (tab === 'normal-elite-bubbles') return NORMAL_ELITE_BUBBLES_HASH + '?' + new URLSearchParams({ exportReturn: id })
  if (tab === 'normal-elite-rank-spawns') return NORMAL_ELITE_RANK_SPAWNS_HASH + '?' + new URLSearchParams({ exportReturn: id })
  if (tab === 'ink-pavilion') return INK_PAVILION_HASH + '?' + new URLSearchParams({ exportReturn: id })
  if (tab === 'relative-damage-margin') return PHYSICAL_ARTS_RELATIVE_DAMAGE_MARGIN_HASH + '?' + new URLSearchParams({ exportReturn: id })
  if (tab === 'enemy-damage-totals') return PHYSICAL_ARTS_ENEMY_DAMAGE_TOTALS_HASH + '?' + new URLSearchParams({ exportReturn: id })
  const hash = tab === 'enemy-damage-comparison' ? PHYSICAL_ARTS_ENEMY_DAMAGE_HASH
    : tab === 'enemy-stat-level' ? PHYSICAL_ARTS_ENEMY_STAT_LEVEL_HASH
      : tab === 'operator-coverage' ? PHYSICAL_ARTS_OPERATOR_COVERAGE_HASH : PHYSICAL_ARTS_VOTES_HASH
  return hash + '?' + new URLSearchParams({ exportReturn: id, aggregationVersion })
}

export function openGraphExport(draft: GraphExportDraft) {
  // Each history entry keeps the result of its own completed calculation.
  const id = Array.from(crypto.getRandomValues(new Uint32Array(4)), word => word.toString(16).padStart(8, '0')).join('')
  window.sessionStorage.setItem(STORAGE_PREFIX + id, JSON.stringify(draft))
  window.history.replaceState(window.history.state, '', graphExportReturnHash(id, draft.returnView.aggregationVersion, draft.returnView.tab))
  window.location.hash = GRAPH_EXPORT_HASH + '?' + new URLSearchParams({ draft: id })
}
