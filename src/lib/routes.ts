import type { EnemyAggregationScope } from '../components/EnemyAggregationScopeSelector'
import type { EnemyLevelType } from '../types/enemy'
import type { ADVANTAGE_POLICIES } from './damageThreeAdvantageChart'
import type { DamageThreeSkillFilterValues } from './damageThreeSkillFilters'
import { isEnemyLevelSelection } from './enemyLevelSelection.ts'
import { isPageDefaultsTarget, type PageDefaults } from './pageDefaults.ts'

export type OperatorDetailSource = 'goldenglow-home' | 'surtr-home' | 'damage-three' | 'dc3-legacy'

export const PAGE_DEFAULTS_HASH = '#/dev/page-defaults'
export const GRAPH_EXPORT_HASH = '#/charts/export'
export const INK_PAVILION_HASH = '#/maps/crisis-5/ink-pavilion'
export const MAIN_STORY_SPAWNS_HASH = '#/analysis/enemies/main-spawns'
export const NORMAL_ELITE_LAB_HASH = '#/labs/physical-arts/normal-elite'
export const NORMAL_ELITE_STATS_HASH = `${NORMAL_ELITE_LAB_HASH}/stats`
export const NORMAL_ELITE_STANDARDIZED_HASH = `${NORMAL_ELITE_LAB_HASH}/standardized`
export const NORMAL_ELITE_CONVERSION_HASH = `${NORMAL_ELITE_LAB_HASH}/z-score`
export const NORMAL_ELITE_BUBBLES_HASH = `${NORMAL_ELITE_LAB_HASH}/bubbles`
export const NORMAL_ELITE_RANK_SPAWNS_HASH = `${NORMAL_ELITE_LAB_HASH}/rank-spawns`
export const MECH_ACCORD_LAB_HASH = '#/labs/physical-arts/mech-accord'
export const GG_S3_DISTRIBUTION_HASH = `${MECH_ACCORD_LAB_HASH}/gg-s3-distribution`
export const LAB_HASHES = {
  'physical-arts-lab': '#/labs/physical-arts',
  'normal-elite-lab': NORMAL_ELITE_LAB_HASH,
  'mech-accord-lab': MECH_ACCORD_LAB_HASH,
} as const
export type LabId = keyof typeof LAB_HASHES
export const LAB_SCRIPT_HASH = `${LAB_HASHES['physical-arts-lab']}/script`
export const SKILL_STAGE_DEFINITIONS_HASH = '#/labs/physical-arts/skill-stage-definitions'
export const PHYSICAL_ARTS_VOTES_HASH = '#/labs/physical-arts/votes'
export const PHYSICAL_ARTS_OPERATOR_COVERAGE_HASH = '#/labs/physical-arts/operator-coverage'
export const PHYSICAL_ARTS_RELATIVE_DAMAGE_MARGIN_HASH = '#/labs/physical-arts/relative-damage-margin'
export const PHYSICAL_ARTS_ENEMY_DAMAGE_TOTALS_HASH = '#/labs/physical-arts/enemy-damage-totals'
export const PHYSICAL_ARTS_ENEMY_DAMAGE_HASH = '#/labs/physical-arts/enemy-damage'
export const PHYSICAL_ARTS_ENEMY_STAT_LEVEL_HASH = '#/labs/physical-arts/enemy-stat-level'

type PhysicalArtsAnalysisView = 'physical-arts-votes' | 'physical-arts-enemy-damage'
  | 'physical-arts-relative-damage-margin' | 'physical-arts-enemy-damage-totals'
  | 'normal-elite-stats' | 'normal-elite-standardized' | 'normal-elite-conversion' | 'normal-elite-bubbles'
  | 'normal-elite-rank-spawns'
  | 'gg-s3-distribution'

export interface PhysicalArtsVoteConditions {
  aggregationVersion: string
  scope: EnemyAggregationScope
  enemyLevels?: readonly EnemyLevelType[]
  kind: DamageThreeSkillFilterValues['kind']
  policy: typeof ADVANTAGE_POLICIES[number][0]
}

const PHYSICAL_ARTS_OUTPUT_KINDS = ['ALL', 'NORMAL', 'NEXT_ATTACK', 'COUNTER', 'SKILL_ACTION'] as const

export function isVoteEnemyLevels(value: unknown): value is readonly EnemyLevelType[] {
  return Array.isArray(value) && isEnemyLevelSelection(value)
}

export type AppRoute =
  | { view: 'home' }
  | { view: 'page-defaults'; page?: keyof PageDefaults }
  | { view: LabId }
  | { view: 'lab-notebook'; lab: LabId }
  | { view: 'lab-script'; lab: 'physical-arts-lab' }
  | { view: 'skill-stage-definitions' }
  | { view: PhysicalArtsAnalysisView; exportReturn?: string }
  | { view: 'physical-arts-operator-coverage'; conditions?: Partial<PhysicalArtsVoteConditions>; exportReturn?: string }
  | { view: 'physical-arts-enemy-stat-level'; enemyId?: string; exportReturn?: string }
  | { view: 'graph-export'; draftId: string | null }
  | { view: 'dc3-home' }
  | { view: 'archive' }
  | { view: 'skills' }
  | { view: 'skill-classification' }
  | { view: 'skill-dps-analysis' }
  | { view: 'skill-numeric-statistics' }
  | { view: 'attribute-effects' }
  | { view: 'skill-kmeans' }
  | { view: 'skill-hdbscan' }
  | { view: 'skill-hierarchical' }
  | { view: 'talent-classification' }
  | { view: 'trait-classification' }
  | { view: 'trait-structure'; selection?: TraitRouteSelection; invalidSelection?: boolean }
  | { view: 'talent-structure'; selection?: TalentRouteSelection; invalidSelection?: boolean }
  | { view: 'skill-effects'; selection?: SkillEffectsRouteSelection }
  | { view: 'skill-summary'; selection?: SkillRouteSelection }
  | { view: 'skill-structure'; selection?: SkillRouteSelection }
  | { view: 'structure-coverage' }
  | { view: 'operators' }
  | { view: 'operator-pca' }
  | { view: 'operator-pca-two' }
  | { view: 'operator-wiki-views' }
  | { view: 'operator-sd' }
  | { view: 'operator-detail'; operatorId: string; source?: OperatorDetailSource }
  | { view: 'skill-json'; selection?: SkillJsonRouteSelection }
  | { view: 'skill-json-overview' }
  | { view: 'code-analysis' }
  | { view: 'damage' }
  | { view: 'damage-two' }
  | { view: 'damage-three'; selection?: SkillRouteSelection }
  | { view: 'dc3-legacy'; selection?: SkillRouteSelection }
  | { view: 'damage-three-coverage' }
  | { view: 'damage-three-comparison' }
  | { view: 'damage-three-power-by-year' }
  | { view: 'damage-three-attribute-comparison'; selection?: DamageThreeAttributeRouteSelection }
  | { view: 'damage-three-skill-attribute-matrix' }
  | { view: 'physical-arts-comparison' }
  | { view: 'damage-verification' }
  | { view: 'goldenglow-home' }
  | { view: 'surtr-home' }
  | { view: 'surtr-s3' }
  | { view: 'surtr-s3-comparison' }
  | { view: 'surtr-skill-comparison' }
  | { view: 'surtr-total-damage' }
  | { view: 'surtr-duration' }
  | { view: 'surtr-remnant-attacks' }
  | { view: 'goldenglow-guide' }
  | { view: 'goldenglow-performance' }
  | { view: 'goldenglow-target-switch' }
  | { view: 'goldenglow-target-switch-two' }
  | { view: 'goldenglow-target-switch-three' }
  | { view: 'goldenglow-single-trial' }
  | { view: 'goldenglow-trial-benchmark' }
  | { view: 'comparison' }
  | { view: 'enemies' }
  | { view: 'enemies-2' }
  | { view: 'enemy-analysis' }
  | { view: 'enemy-wiki-stats' }
  | { view: 'enemy-regression' }
  | { view: 'enemy-immunities' }
  | { view: 'enemy-rating-pairs' }
  | { view: 'enemy-defense-resistance' }
  | { view: 'enemy-defense-resistance-formula' }
  | { view: 'enemy-map-coverage' }
  | { view: 'main-enemy-trends' }
  | { view: 'main-enemy-spawns'; exportReturn?: string }
  | { view: 'maps' }
  | { view: 'td-maps'; stageCode?: string }
  | { view: 'ink-pavilion'; exportReturn?: string }
  | { view: 'roguelike' }
  | { view: 'sources' }
  | { view: 'slide-maker' }
  | { view: 'bar-chart-workbench' }

const LEGACY_CLASSIFIER_SKILL_ROUTE_PREFIX = '#/skills/'
const OPERATOR_SKILL_ROUTE_PREFIX = '#/operators/skills/'
const OPERATOR_DETAIL_ROUTE_PREFIX = '#/operators/'
const SKILL_JSON_ROUTE = '#/skill-json'
const SKILL_EFFECTS_ROUTE = '#/skill-effects'
const SKILL_SUMMARY_ROUTE = '#/skill-summary'
const SKILL_STRUCTURE_ROUTE = '#/skill-structure'
const TALENT_STRUCTURE_ROUTE = '#/talent-structure'
const TRAIT_STRUCTURE_ROUTE = '#/trait-structure'
const DAMAGE_THREE_ROUTE = '#/damage-3'
export const DC3_LEGACY_HASH = '#/archive/damage-3'
const DAMAGE_THREE_ATTRIBUTE_ROUTE = '#/damage-3/attribute-comparison'

export interface TraitRouteSelection {
  operatorId: string
}

export type TalentRouteSelection = {
  operatorId: string
  talentIndex: number
} & ({ moduleId: string; moduleLevel: 1 | 2 | 3 } | { moduleId?: undefined; moduleLevel?: undefined })

export interface SkillRouteSelection {
  operatorId: string
  skillIndex: number
  skillId: string
  levelIndex: number
}

export type DamageThreeAttributeRouteSelection = SkillRouteSelection | { operatorId: string; attack: 'normal' }

export type SkillJsonRouteSelection = SkillRouteSelection
export type SkillEffectsRouteSelection = SkillRouteSelection

export function createOperatorDetailHash(
  operatorId: string,
  options?: { source?: OperatorDetailSource },
): string {
  const sourceQuery = options?.source === 'goldenglow-home' ? '?from=goldenglow'
    : options?.source === 'surtr-home' ? '?from=surtr'
      : options?.source === 'damage-three' ? '?from=damage-3'
        : options?.source === 'dc3-legacy' ? '?from=dc3-legacy' : ''
  return `${OPERATOR_DETAIL_ROUTE_PREFIX}${encodeURIComponent(operatorId)}${sourceQuery}`
}

export function createSkillJsonHash(selection: SkillJsonRouteSelection): string {
  return createSkillSelectionHash(SKILL_JSON_ROUTE, selection)
}

export function createSkillEffectsHash(selection: SkillEffectsRouteSelection): string {
  return createSkillSelectionHash(SKILL_EFFECTS_ROUTE, selection)
}

export function createSkillSummaryHash(selection: SkillRouteSelection): string {
  return createSkillSelectionHash(SKILL_SUMMARY_ROUTE, selection)
}

export function createSkillStructureHash(selection: SkillRouteSelection): string {
  return createSkillSelectionHash(SKILL_STRUCTURE_ROUTE, selection)
}

export function createDamageCalculatorThreeHash(selection?: SkillRouteSelection): string {
  return selection ? createSkillSelectionHash(DAMAGE_THREE_ROUTE, selection) : DAMAGE_THREE_ROUTE
}

export function createDamageCalculatorThreeAttributeHash(selection?: DamageThreeAttributeRouteSelection): string {
  if (!selection) return DAMAGE_THREE_ATTRIBUTE_ROUTE
  if ('attack' in selection) {
    assertRouteId(selection.operatorId, 'operatorId')
    const query = new URLSearchParams({ operatorId: selection.operatorId, attack: selection.attack })
    return `${DAMAGE_THREE_ATTRIBUTE_ROUTE}?${query.toString()}`
  }
  return createSkillSelectionHash(DAMAGE_THREE_ATTRIBUTE_ROUTE, selection)
}

export function createTalentStructureHash(selection: TalentRouteSelection): string {
  assertRouteId(selection.operatorId, 'operatorId')
  assertInteger(selection.talentIndex, 0, 'talentIndex')
  const query = new URLSearchParams({ operatorId: selection.operatorId, talentIndex: String(selection.talentIndex) })
  if (selection.moduleId !== undefined || selection.moduleLevel !== undefined) {
    assertRouteId(selection.moduleId, 'moduleId')
    if (selection.moduleLevel !== 1 && selection.moduleLevel !== 2 && selection.moduleLevel !== 3) {
      throw new RangeError('moduleLevel must be 1, 2 or 3')
    }
    query.set('moduleId', selection.moduleId)
    query.set('moduleLevel', String(selection.moduleLevel))
  }
  return `${TALENT_STRUCTURE_ROUTE}?${query.toString()}`
}

export function createTraitStructureHash(selection: TraitRouteSelection): string {
  assertRouteId(selection.operatorId, 'operatorId')
  const query = new URLSearchParams({ operatorId: selection.operatorId })
  return `${TRAIT_STRUCTURE_ROUTE}?${query.toString()}`
}

function createSkillSelectionHash(route: string, selection: SkillRouteSelection): string {
  assertRouteId(selection.operatorId, 'operatorId')
  assertRouteId(selection.skillId, 'skillId')
  assertInteger(selection.skillIndex, 1, 'skillIndex')
  assertInteger(selection.levelIndex, 0, 'levelIndex')

  const query = new URLSearchParams({
    operatorId: selection.operatorId,
    skillIndex: String(selection.skillIndex),
    skillId: selection.skillId,
    levelIndex: String(selection.levelIndex),
  })
  return `${route}?${query.toString()}`
}

export function createPhysicalArtsEnemyStatLevelHash(enemyId?: string): string {
  if (enemyId === undefined) return PHYSICAL_ARTS_ENEMY_STAT_LEVEL_HASH
  assertRouteId(enemyId, 'enemyId')
  const query = new URLSearchParams({ enemyId })
  return `${PHYSICAL_ARTS_ENEMY_STAT_LEVEL_HASH}?${query}`
}

export function createPhysicalArtsOperatorCoverageHash({
  aggregationVersion, scope, kind, policy, enemyLevels,
}: PhysicalArtsVoteConditions): string {
  const query = new URLSearchParams({ aggregationVersion, scope, kind, policy })
  for (const level of enemyLevels ?? []) query.append('enemyLevel', level)
  return `${PHYSICAL_ARTS_OPERATOR_COVERAGE_HASH}?${query}`
}

export function createLabNotebookHash(lab: LabId): string {
  return `${LAB_HASHES[lab]}/notebook`
}

export function createPageDefaultsHash(page: keyof PageDefaults): string {
  return `${PAGE_DEFAULTS_HASH}?page=${page}`
}

export function parseHashRoute(hash: string): AppRoute {
  if (hash === '' || hash === '#' || hash === '#/') return { view: 'home' }
  for (const lab of Object.keys(LAB_HASHES) as LabId[]) {
    if (hash === LAB_HASHES[lab]) return { view: lab }
    if (hash === createLabNotebookHash(lab)) return { view: 'lab-notebook', lab }
  }
  if (hash === LAB_SCRIPT_HASH) return { view: 'lab-script', lab: 'physical-arts-lab' }
  if (hash === SKILL_STAGE_DEFINITIONS_HASH) return { view: 'skill-stage-definitions' }
  if (import.meta.env?.DEV && (hash === PAGE_DEFAULTS_HASH || hash.startsWith(`${PAGE_DEFAULTS_HASH}?`))) {
    const pages = new URLSearchParams(hash.slice(PAGE_DEFAULTS_HASH.length + 1)).getAll('page')
    const [page] = pages
    return pages.length === 1 && isPageDefaultsTarget(page)
      ? { view: 'page-defaults', page } : { view: 'page-defaults' }
  }
  if (hash === GRAPH_EXPORT_HASH) return { view: 'graph-export', draftId: null }
  if (hash.startsWith(`${GRAPH_EXPORT_HASH}?`)) {
    const params = new URLSearchParams(hash.slice(GRAPH_EXPORT_HASH.length + 1))
    return { view: 'graph-export', draftId: params.has('draft') ? readRouteId(params, 'draft') ?? '' : null }
  }
  const physicalArtsAnalysis = parsePhysicalArtsAnalysisRoute(hash, PHYSICAL_ARTS_VOTES_HASH, 'physical-arts-votes')
    ?? parsePhysicalArtsAnalysisRoute(hash, PHYSICAL_ARTS_ENEMY_DAMAGE_HASH, 'physical-arts-enemy-damage')
    ?? parsePhysicalArtsAnalysisRoute(hash, PHYSICAL_ARTS_RELATIVE_DAMAGE_MARGIN_HASH, 'physical-arts-relative-damage-margin')
    ?? parsePhysicalArtsAnalysisRoute(hash, PHYSICAL_ARTS_ENEMY_DAMAGE_TOTALS_HASH, 'physical-arts-enemy-damage-totals')
    ?? parsePhysicalArtsAnalysisRoute(hash, NORMAL_ELITE_STATS_HASH, 'normal-elite-stats')
    ?? parsePhysicalArtsAnalysisRoute(hash, NORMAL_ELITE_STANDARDIZED_HASH, 'normal-elite-standardized')
    ?? parsePhysicalArtsAnalysisRoute(hash, NORMAL_ELITE_CONVERSION_HASH, 'normal-elite-conversion')
    ?? parsePhysicalArtsAnalysisRoute(hash, NORMAL_ELITE_BUBBLES_HASH, 'normal-elite-bubbles')
    ?? parsePhysicalArtsAnalysisRoute(hash, NORMAL_ELITE_RANK_SPAWNS_HASH, 'normal-elite-rank-spawns')
    ?? parsePhysicalArtsAnalysisRoute(hash, GG_S3_DISTRIBUTION_HASH, 'gg-s3-distribution')
  if (physicalArtsAnalysis) return physicalArtsAnalysis
  if (hash === PHYSICAL_ARTS_OPERATOR_COVERAGE_HASH) return { view: 'physical-arts-operator-coverage' }
  if (hash.startsWith(`${PHYSICAL_ARTS_OPERATOR_COVERAGE_HASH}?`)) {
    const params = new URLSearchParams(hash.slice(PHYSICAL_ARTS_OPERATOR_COVERAGE_HASH.length + 1))
    const aggregationVersion = readRouteId(params, 'aggregationVersion')
    const [scope] = params.getAll('scope')
    const enemyLevels = params.getAll('enemyLevel')
    const kind = PHYSICAL_ARTS_OUTPUT_KINDS.find(value => params.getAll('kind').length === 1 && value === params.get('kind'))
    const [policy] = params.getAll('policy')
    const exportReturn = readRouteId(params, 'exportReturn')
    const conditions: Partial<PhysicalArtsVoteConditions> = {}
    if (aggregationVersion !== null) conditions.aggregationVersion = aggregationVersion
    if (params.getAll('scope').length === 1 && (scope === 'main' || scope === 'all')) conditions.scope = scope
    if (isVoteEnemyLevels(enemyLevels)) conditions.enemyLevels = enemyLevels
    if (kind !== undefined) conditions.kind = kind
    if (params.getAll('policy').length === 1 && (policy === 'excludeAttributeEffects' || policy === 'apply')) conditions.policy = policy
    return {
      view: 'physical-arts-operator-coverage',
      ...(Object.keys(conditions).length ? { conditions } : {}),
      ...(exportReturn === null ? {} : { exportReturn }),
    }
  }
  if (hash === PHYSICAL_ARTS_ENEMY_STAT_LEVEL_HASH) return { view: 'physical-arts-enemy-stat-level' }
  if (hash.startsWith(`${PHYSICAL_ARTS_ENEMY_STAT_LEVEL_HASH}?`)) {
    const params = new URLSearchParams(hash.slice(PHYSICAL_ARTS_ENEMY_STAT_LEVEL_HASH.length + 1))
    if (params.has('enemyId') || params.has('exportReturn') || params.has('aggregationVersion')) {
      const enemyId = readRouteId(params, 'enemyId')
      const exportReturn = readRouteId(params, 'exportReturn')
      return {
        view: 'physical-arts-enemy-stat-level',
        ...(enemyId === null ? {} : { enemyId }),
        ...(exportReturn === null ? {} : { exportReturn }),
      }
    }
  }
  if (hash === '#/dc3') return { view: 'dc3-home' }
  if (hash === '#/archive') return { view: 'archive' }
  if (hash === '#/structure-coverage') return { view: 'structure-coverage' }
  if (hash === TRAIT_STRUCTURE_ROUTE) return { view: 'trait-structure' }
  if (hash.startsWith(`${TRAIT_STRUCTURE_ROUTE}?`)) {
    const params = new URLSearchParams(hash.slice(TRAIT_STRUCTURE_ROUTE.length + 1))
    if (!params.has('operatorId')) return { view: 'trait-structure' }
    const operatorId = readRouteId(params, 'operatorId')
    return operatorId === null
      ? { view: 'trait-structure', invalidSelection: true }
      : { view: 'trait-structure', selection: { operatorId } }
  }
  if (hash === TALENT_STRUCTURE_ROUTE) return { view: 'talent-structure' }
  if (hash.startsWith(`${TALENT_STRUCTURE_ROUTE}?`)) {
    const params = new URLSearchParams(hash.slice(TALENT_STRUCTURE_ROUTE.length + 1))
    const hasModule = params.has('moduleId') || params.has('moduleLevel')
    if (!params.has('operatorId') && !params.has('talentIndex') && !hasModule) return { view: 'talent-structure' }
    const operatorId = readRouteId(params, 'operatorId')
    const talentIndex = readInteger(params, 'talentIndex', 0)
    if (operatorId === null || talentIndex === null) return { view: 'talent-structure', invalidSelection: true }
    if (!hasModule) return { view: 'talent-structure', selection: { operatorId, talentIndex } }
    const moduleId = readRouteId(params, 'moduleId')
    const moduleLevel = readInteger(params, 'moduleLevel', 1)
    if (moduleId === null || (moduleLevel !== 1 && moduleLevel !== 2 && moduleLevel !== 3)) {
      return { view: 'talent-structure', invalidSelection: true }
    }
    return { view: 'talent-structure', selection: { operatorId, talentIndex, moduleId, moduleLevel } }
  }
  if (
    hash.startsWith(OPERATOR_SKILL_ROUTE_PREFIX)
    || hash.startsWith(LEGACY_CLASSIFIER_SKILL_ROUTE_PREFIX)
  ) {
    return { view: 'operators' }
  }
  if (hash === '#/operators') return { view: 'operators' }
  if (hash === '#/operators/sd') return { view: 'operator-sd' }
  if (hash.startsWith(OPERATOR_DETAIL_ROUTE_PREFIX)) {
    const detailPath = hash.slice(OPERATOR_DETAIL_ROUTE_PREFIX.length)
    const queryIndex = detailPath.indexOf('?')
    const encodedOperatorId = queryIndex < 0 ? detailPath : detailPath.slice(0, queryIndex)
    if (!encodedOperatorId || encodedOperatorId.includes('/')) return { view: 'operators' }

    try {
      const operatorId = decodeURIComponent(encodedOperatorId)
      if (!operatorId) return { view: 'operators' }

      const sources = new URLSearchParams(queryIndex < 0 ? '' : detailPath.slice(queryIndex + 1)).getAll('from')
      if (sources.length === 1) {
        if (sources[0] === 'goldenglow') return { view: 'operator-detail', operatorId, source: 'goldenglow-home' }
        if (sources[0] === 'surtr') return { view: 'operator-detail', operatorId, source: 'surtr-home' }
        if (sources[0] === 'damage-3') return { view: 'operator-detail', operatorId, source: 'damage-three' }
        if (sources[0] === 'dc3-legacy') return { view: 'operator-detail', operatorId, source: 'dc3-legacy' }
      }
      return { view: 'operator-detail', operatorId }
    } catch {
      return { view: 'operators' }
    }
  }
  if (hash === '#/skill-json/overview') return { view: 'skill-json-overview' }
  if (hash === SKILL_STRUCTURE_ROUTE) return { view: 'skill-structure' }
  if (hash.startsWith(`${SKILL_STRUCTURE_ROUTE}?`)) {
    return parseSkillSelectionRoute('skill-structure', hash.slice(SKILL_STRUCTURE_ROUTE.length + 1))
  }
  if (hash === SKILL_SUMMARY_ROUTE) return { view: 'skill-summary' }
  if (hash.startsWith(`${SKILL_SUMMARY_ROUTE}?`)) {
    return parseSkillSelectionRoute('skill-summary', hash.slice(SKILL_SUMMARY_ROUTE.length + 1))
  }
  if (hash === SKILL_EFFECTS_ROUTE) return { view: 'skill-effects' }
  if (hash.startsWith(`${SKILL_EFFECTS_ROUTE}?`)) {
    return parseSkillSelectionRoute('skill-effects', hash.slice(SKILL_EFFECTS_ROUTE.length + 1))
  }
  if (hash === SKILL_JSON_ROUTE) return { view: 'skill-json' }
  if (hash.startsWith(`${SKILL_JSON_ROUTE}?`)) {
    return parseSkillSelectionRoute('skill-json', hash.slice(SKILL_JSON_ROUTE.length + 1))
  }
  if (hash === '#/damage') return { view: 'damage' }
  if (hash === '#/damage-2') return { view: 'damage-two' }
  if (hash === '#/damage-3/coverage') return { view: 'damage-three-coverage' }
  if (hash === '#/damage-3/comparison') return { view: 'damage-three-comparison' }
  if (hash === '#/damage-3/power-by-year') return { view: 'damage-three-power-by-year' }
  if (matchesEnemyAggregationRoute(hash, '#/damage-3/skill-attribute-matrix')) return { view: 'damage-three-skill-attribute-matrix' }
  if (hash === '#/damage-3/physical-arts-comparison') return { view: 'physical-arts-comparison' }
  if (hash === DAMAGE_THREE_ATTRIBUTE_ROUTE) return { view: 'damage-three-attribute-comparison' }
  if (hash.startsWith(`${DAMAGE_THREE_ATTRIBUTE_ROUTE}?`)) {
    return parseSkillSelectionRoute('damage-three-attribute-comparison', hash.slice(DAMAGE_THREE_ATTRIBUTE_ROUTE.length + 1))
  }
  if (hash === DC3_LEGACY_HASH) return { view: 'dc3-legacy' }
  if (hash.startsWith(`${DC3_LEGACY_HASH}?`)) {
    return parseSkillSelectionRoute('dc3-legacy', hash.slice(DC3_LEGACY_HASH.length + 1))
  }
  if (hash === DAMAGE_THREE_ROUTE) return { view: 'damage-three' }
  if (hash.startsWith(`${DAMAGE_THREE_ROUTE}?`)) {
    return parseSkillSelectionRoute('damage-three', hash.slice(DAMAGE_THREE_ROUTE.length + 1))
  }
  if (hash === '#/analysis/damage-verification') return { view: 'damage-verification' }
  if (hash === '#/analysis/code') return { view: 'code-analysis' }
  if (hash === '#/analysis/operators/pca') return { view: 'operator-pca' }
  if (hash === '#/analysis/operators/pca-2') return { view: 'operator-pca-two' }
  if (hash === '#/analysis/operators/wiki-views') return { view: 'operator-wiki-views' }
  if (hash === '#/analysis/skills/kmeans') return { view: 'skill-kmeans' }
  if (hash === '#/analysis/skills/dps-relationships') return { view: 'skill-dps-analysis' }
  if (hash === '#/analysis/skills/statistics') return { view: 'skill-numeric-statistics' }
  if (hash === '#/analysis/skills/attribute-effects') return { view: 'attribute-effects' }
  if (hash === '#/analysis/skills/hdbscan') return { view: 'skill-hdbscan' }
  if (hash === '#/analysis/skills/hierarchical') return { view: 'skill-hierarchical' }
  if (hash === '#/analysis/goldenglow') return { view: 'goldenglow-home' }
  if (hash === '#/analysis/surtr') return { view: 'surtr-home' }
  if (hash === '#/analysis/surtr/s3') return { view: 'surtr-s3' }
  if (hash === '#/analysis/surtr/s3-comparison') return { view: 'surtr-s3-comparison' }
  if (hash === '#/analysis/surtr/s2-s3-comparison') return { view: 'surtr-skill-comparison' }
  if (hash === '#/analysis/surtr/total-damage') return { view: 'surtr-total-damage' }
  if (hash === '#/analysis/surtr/duration') return { view: 'surtr-duration' }
  if (hash === '#/analysis/surtr/remnant-attacks') return { view: 'surtr-remnant-attacks' }
  if (hash === '#/analysis/goldenglow/performance') return { view: 'goldenglow-performance' }
  if (hash === '#/analysis/goldenglow/explosion') return { view: 'goldenglow-guide' }
  if (hash === '#/analysis/goldenglow/target-switch') return { view: 'goldenglow-target-switch' }
  if (hash === '#/analysis/goldenglow/target-switch-2') return { view: 'goldenglow-target-switch-two' }
  if (hash === '#/analysis/goldenglow/target-switch-3') return { view: 'goldenglow-target-switch-three' }
  if (hash === '#/analysis/goldenglow/single-trial') return { view: 'goldenglow-single-trial' }
  if (hash === '#/analysis/goldenglow/trial-benchmark') return { view: 'goldenglow-trial-benchmark' }
  if (hash === '#/guides/goldenglow-explosion') return { view: 'goldenglow-guide' }
  if (hash === '#/analysis/goldenglow-performance') return { view: 'goldenglow-performance' }
  if (hash === '#/analysis/goldenglow-target-switch') return { view: 'goldenglow-target-switch' }
  if (hash === '#/comparison') return { view: 'comparison' }
  if (hash === '#/enemies') return { view: 'enemies' }
  if (hash === '#/enemies-2') return { view: 'enemies-2' }
  if (matchesEnemyAggregationRoute(hash, '#/analysis/enemies')) return { view: 'enemy-analysis' }
  if (hash === '#/analysis/enemies/wiki-stats') return { view: 'enemy-wiki-stats' }
  if (hash === '#/analysis/enemies/regression') return { view: 'enemy-regression' }
  if (matchesEnemyAggregationRoute(hash, '#/analysis/enemies/immunities')) return { view: 'enemy-immunities' }
  if (matchesEnemyAggregationRoute(hash, '#/analysis/enemies/rating-pairs')) return { view: 'enemy-rating-pairs' }
  if (matchesEnemyAggregationRoute(hash, '#/analysis/enemies/defense-resistance')) return { view: 'enemy-defense-resistance' }
  if (matchesEnemyAggregationRoute(hash, '#/analysis/enemies/defense-resistance/formula')) return { view: 'enemy-defense-resistance-formula' }
  if (matchesEnemyAggregationRoute(hash, '#/analysis/enemies/maps')) return { view: 'enemy-map-coverage' }
  if (hash === '#/analysis/enemies/main-trends') return { view: 'main-enemy-trends' }
  if (hash === MAIN_STORY_SPAWNS_HASH) return { view: 'main-enemy-spawns' }
  if (hash.startsWith(`${MAIN_STORY_SPAWNS_HASH}?`)) {
    const exportReturn = readRouteId(new URLSearchParams(hash.slice(MAIN_STORY_SPAWNS_HASH.length + 1)), 'exportReturn')
    return exportReturn === null ? { view: 'main-enemy-spawns' } : { view: 'main-enemy-spawns', exportReturn }
  }
  if (hash === '#/maps') return { view: 'maps' }
  if (hash === INK_PAVILION_HASH) return { view: 'ink-pavilion' }
  if (hash.startsWith(`${INK_PAVILION_HASH}?`)) {
    const exportReturn = readRouteId(new URLSearchParams(hash.slice(INK_PAVILION_HASH.length + 1)), 'exportReturn')
    return exportReturn === null ? { view: 'ink-pavilion' } : { view: 'ink-pavilion', exportReturn }
  }
  if (hash === '#/maps/td') return { view: 'td-maps' }
  if (hash.startsWith('#/maps/td?')) {
    const stageCode = new URLSearchParams(hash.slice('#/maps/td?'.length)).get('stage')
    return stageCode ? { view: 'td-maps', stageCode } : { view: 'td-maps' }
  }
  if (hash === '#/roguelike') return { view: 'roguelike' }
  if (hash === '#/sources') return { view: 'sources' }
  if (hash === '#/slide-maker') return { view: 'slide-maker' }
  if (matchesEnemyAggregationRoute(hash, '#/charts/bar')) return { view: 'bar-chart-workbench' }
  if (hash === '#/skills') return { view: 'skills' }
  if (hash === '#/skill-classification') return { view: 'skill-classification' }
  if (hash === '#/talent-classification') return { view: 'talent-classification' }
  if (hash === '#/trait-classification') return { view: 'trait-classification' }
  return { view: 'operators' }
}

function matchesEnemyAggregationRoute(hash: string, path: string): boolean {
  if (hash === path) return true
  if (!hash.startsWith(`${path}?`)) return false
  return new URLSearchParams(hash.split('?')[1] ?? '').has('aggregationVersion')
}

function parsePhysicalArtsAnalysisRoute(hash: string, path: string, view: PhysicalArtsAnalysisView): AppRoute | null {
  if (hash === path) return { view }
  if (!hash.startsWith(`${path}?`)) return null
  const params = new URLSearchParams(hash.slice(path.length + 1))
  const exportReturn = readRouteId(params, 'exportReturn')
  if (exportReturn !== null) return { view, exportReturn }
  return params.has('aggregationVersion') ? { view } : null
}

function parseSkillSelectionRoute(view: 'skill-json' | 'skill-effects' | 'skill-summary' | 'skill-structure' | 'damage-three' | 'dc3-legacy' | 'damage-three-attribute-comparison', query: string): AppRoute {
  const params = new URLSearchParams(query)
  const operatorId = readRouteId(params, 'operatorId')
  if (view === 'damage-three-attribute-comparison' && params.has('attack')) {
    const attacks = params.getAll('attack')
    const hasSkillSelection = ['skillId', 'skillIndex', 'levelIndex'].some(key => params.has(key))
    return operatorId !== null && attacks.length === 1 && attacks[0] === 'normal' && !hasSkillSelection
      ? { view, selection: { operatorId, attack: 'normal' } }
      : { view }
  }
  const skillId = readRouteId(params, 'skillId')
  const skillIndex = readInteger(params, 'skillIndex', 1)
  const levelIndex = readInteger(params, 'levelIndex', 0)

  if (operatorId === null || skillId === null || skillIndex === null || levelIndex === null) {
    return { view }
  }

  return {
    view,
    selection: { operatorId, skillIndex, skillId, levelIndex },
  }
}

function readRouteId(params: URLSearchParams, key: 'operatorId' | 'skillId' | 'moduleId' | 'draft' | 'exportReturn' | 'enemyId' | 'aggregationVersion'): string | null {
  const values = params.getAll(key)
  if (values.length !== 1 || !isValidRouteId(values[0])) return null
  return values[0]
}

function readInteger(
  params: URLSearchParams,
  key: 'skillIndex' | 'levelIndex' | 'talentIndex' | 'moduleLevel',
  minimum: number,
): number | null {
  const values = params.getAll(key)
  if (values.length !== 1 || !/^(0|[1-9]\d*)$/.test(values[0])) return null
  const value = Number(values[0])
  return Number.isSafeInteger(value) && value >= minimum ? value : null
}

function assertRouteId(value: unknown, name: string): asserts value is string {
  if (!isValidRouteId(value)) throw new TypeError(`${name} must be a non-empty ID`)
}

function assertInteger(value: number, minimum: number, name: string): void {
  if (!Number.isSafeInteger(value) || value < minimum) {
    throw new RangeError(`${name} must be an integer greater than or equal to ${minimum}`)
  }
}

function isValidRouteId(value: unknown): value is string {
  return typeof value === 'string'
    && value.length > 0
    && value.length <= 256
    && value.trim() === value
    && !/[\u0000-\u001f\u007f\ufffd]/.test(value)
}
