import type { PlayableOperatorRecord } from './arknightsData.ts'
import { OPERATOR_INITIALS } from '../types/skill.ts'
import { getOperatorInitial } from './operatorFilters.ts'
import { createOperatorNameMatcher, type FilterState } from './operatorSearchFilters.ts'

export type SdOperator = Pick<PlayableOperatorRecord, 'operatorId' | 'operatorName' | 'profession' | 'rarity'> & {
  appellation?: string
}
export const SD_PAGE_SIZE = 12
const order = new Intl.Collator('ja', { numeric: true })

export function getSdCandidates(
  operators: readonly SdOperator[],
  { query, profession, rarity }: Pick<FilterState, 'query' | 'profession' | 'rarity'>,
) {
  const matchesName = createOperatorNameMatcher(query)
  return operators.filter(operator =>
    (profession === 'ALL' || profession === operator.profession)
    && (rarity === 'ALL' || rarity === operator.rarity)
    && matchesName(operator.operatorName, operator.appellation),
  ).sort((a, b) =>
    OPERATOR_INITIALS.indexOf(getOperatorInitial(a.operatorName)) - OPERATOR_INITIALS.indexOf(getOperatorInitial(b.operatorName))
    || order.compare(a.operatorName, b.operatorName) || order.compare(a.operatorId, b.operatorId))
}

// Keep the selected operator and the visible page together, including when a
// preferred operator is outside the first twelve or a filter excludes them.
export function getSdPage(candidates: readonly SdOperator[], selectedId: string) {
  const index = Math.max(0, candidates.findIndex(operator => operator.operatorId === selectedId))
  const page = Math.floor(index / SD_PAGE_SIZE)
  const pageCount = Math.ceil(candidates.length / SD_PAGE_SIZE)
  const start = page * SD_PAGE_SIZE
  const visible = candidates.slice(start, start + SD_PAGE_SIZE)
  const rangeLabel = pageCount > 1 ? `${start + 1}–${start + visible.length} / ${candidates.length}名` : `${candidates.length}名`
  return { visible, selected: candidates[index], page, pageCount, rangeLabel }
}
