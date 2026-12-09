import type { VoteDisplayUnit } from '../components/DamageThreeOperatorVoteTables'
import type { EnemyAggregationScope } from '../components/EnemyAggregationScopeSelector'
import type { ADVANTAGE_POLICIES } from './damageThreeAdvantageChart'
import type { EnemyOperatorVoteSummary, EnemySkillVoteSummary, WeightedVotes } from './damageThreeEnemySpawnAdvantage'
import type { DamageThreeSkillFilterValues } from './damageThreeSkillFilters'
import type { VoteSort } from './damageThreeVoteList'
import { PROFESSION_ORDER, type ProfessionId } from './operatorFilters.ts'
import { GRAPH_EXPORT_HASH, PHYSICAL_ARTS_ENEMY_DAMAGE_HASH, PHYSICAL_ARTS_VOTES_HASH } from './routes.ts'

interface ImageDocument {
  title: string
  conditions: readonly string[]
}

export interface GraphExportBreakdownDocument extends ImageDocument {
  kind: 'vote-breakdown'
  votes: WeightedVotes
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

export type GraphExportVoteDocument = GraphExportBreakdownDocument | GraphExportTableDocument
export type GraphExportDocument = GraphExportVoteDocument | GraphExportEnemyDamageDocument
export type GraphExportLabId = 'physical-arts'

interface VoteReturnConditions {
  aggregationVersion: string
  scope: EnemyAggregationScope
  kind: DamageThreeSkillFilterValues['kind']
  policy: typeof ADVANTAGE_POLICIES[number][0]
  scrollY: number
  scrollLeft: number
}

interface VoteListReturnView {
  query: string
  unit: VoteDisplayUnit
  page: number
  selectedId: string | null
  profession?: ProfessionId
  rarity?: number
}

export type VoteReturnView = VoteReturnConditions & (
  | { tab: 'overall' }
  | ({ tab: 'operators' } & VoteListReturnView)
  | ({ tab: 'skills'; sort: VoteSort } & VoteListReturnView)
)

export interface EnemyDamageReturnView {
  tab: 'enemy-damage-comparison'
  aggregationVersion: string
  entryId: string
  enemyId: string
}

type GraphExportDraftSource = {
  sourceLab: GraphExportLabId
}

export type GraphExportDraft = GraphExportDraftSource & (
  | { document: GraphExportVoteDocument; returnView: VoteReturnView }
  | { document: GraphExportEnemyDamageDocument; returnView: EnemyDamageReturnView }
)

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

function validTable(value: unknown): boolean {
  if (!record(value)) return false
  if (value.view === 'overall') return validVotes(value.votes)
  if (!isUnit(value.unit)) return false
  switch (value.view) {
    case 'operator-list':
      return Array.isArray(value.rows) && value.rows.every(validOperator)
    case 'operator-detail': {
      const operator = value.operator
      return record(operator) && validOperator(operator) && Array.isArray(operator.skills)
        && operator.skills.every(skill => record(skill) && typeof skill.key === 'string' && validSkill(skill) && validVotes(skill.votes))
    }
    case 'skill-list':
      return isIndex(value.page) && Array.isArray(value.rows) && value.rows.every(row =>
        record(row) && typeof row.id === 'string' && record(row.operator) && typeof row.operator.operatorName === 'string'
        && validSkill(row.skill) && validVotes(row.votes))
    default:
      return false
  }
}

function validDocument(value: unknown): value is GraphExportDocument {
  if (!record(value) || !nonempty(value.title) || !strings(value.conditions)) return false
  if (value.kind === 'enemy-damage-comparison') {
    return nonnegative(value.physical) && nonnegative(value.arts) && nonempty(value.unitLabel)
      && (value.footerConditions === undefined || strings(value.footerConditions))
  }
  return value.kind === 'vote-breakdown' ? validVotes(value.votes)
    : value.kind === 'vote-table' && validTable(value.table) && (value.filenameConditions === undefined || strings(value.filenameConditions))
}

function validView(value: unknown): value is VoteReturnView {
  if (!record(value) || typeof value.aggregationVersion !== 'string' || !value.aggregationVersion
    || (value.scope !== 'all' && value.scope !== 'main') || (value.policy !== 'apply' && value.policy !== 'excludeAttributeEffects')
    || typeof value.kind !== 'string' || !['ALL', 'NORMAL', 'NEXT_ATTACK', 'COUNTER', 'SKILL_ACTION'].includes(value.kind)
    || !nonnegative(value.scrollY) || !nonnegative(value.scrollLeft)) return false
  if (value.tab === 'overall') return true
  const { profession, rarity } = value
  if (typeof value.query !== 'string' || !isUnit(value.unit) || !isIndex(value.page)
    || (value.selectedId !== null && (typeof value.selectedId !== 'string' || !value.selectedId))
    || (profession !== undefined && !PROFESSION_ORDER.some(id => id === profession))
    || (rarity !== undefined && (!isIndex(rarity) || rarity < 1 || rarity > 6))) return false
  return value.tab === 'operators' || (value.tab === 'skills' && record(value.sort)
    && typeof value.sort.key === 'string' && skillSortKeys.includes(value.sort.key)
    && (value.sort.direction === 'asc' || value.sort.direction === 'desc'))
}

function validEnemyDamageView(value: Record<string, unknown>): value is Record<string, unknown> & EnemyDamageReturnView {
  return value.tab === 'enemy-damage-comparison' && nonempty(value.aggregationVersion)
    && nonempty(value.entryId) && nonempty(value.enemyId)
}

export function readGraphExportDraft(id: string): GraphExportDraft | null {
  try {
    const saved = window.sessionStorage.getItem(STORAGE_PREFIX + id)
    const draft: unknown = saved && JSON.parse(saved)
    if (!record(draft) || !validDocument(draft.document) || !record(draft.returnView)) return null
    // The physical-arts lab was the only producer before sourceLab was recorded.
    const sourceLab = draft.sourceLab === undefined ? 'physical-arts' : draft.sourceLab
    if (sourceLab !== 'physical-arts') return null
    const view = draft.returnView
    if (draft.document.kind === 'enemy-damage-comparison') {
      return validEnemyDamageView(view) ? { sourceLab, document: draft.document, returnView: view } : null
    }
    // The original v1 breakdown always opened from a selected row of the skills tab.
    const returnView = view.tab === undefined && draft.document.kind === 'vote-breakdown' && typeof view.selectedId === 'string'
      ? { ...view, tab: 'skills' } : view
    return validView(returnView) ? { sourceLab, document: draft.document, returnView } : null
  } catch {
    return null
  }
}

export function graphExportReturnHash(id: string, aggregationVersion: string, tab?: GraphExportDraft['returnView']['tab']) {
  const hash = tab === 'enemy-damage-comparison' ? PHYSICAL_ARTS_ENEMY_DAMAGE_HASH : PHYSICAL_ARTS_VOTES_HASH
  return hash + '?' + new URLSearchParams({ exportReturn: id, aggregationVersion })
}

export function openGraphExport(draft: GraphExportDraft) {
  // Each history entry keeps the result of its own completed calculation.
  const id = Array.from(crypto.getRandomValues(new Uint32Array(4)), word => word.toString(16).padStart(8, '0')).join('')
  window.sessionStorage.setItem(STORAGE_PREFIX + id, JSON.stringify(draft))
  window.history.replaceState(window.history.state, '', graphExportReturnHash(id, draft.returnView.aggregationVersion, draft.returnView.tab))
  window.location.hash = GRAPH_EXPORT_HASH + '?' + new URLSearchParams({ draft: id })
}
