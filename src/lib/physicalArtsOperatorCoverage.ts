import type { PlayableOperatorRecord } from './arknightsData.ts'
import type { DamageThreeAttributeEntry } from './damageCalculatorThreeAttributeComparison.ts'
import type { EnemyOperatorVoteSummary } from './damageThreeEnemySpawnAdvantage.ts'
import type { DamageThreeSkillFilterValues } from './damageThreeSkillFilters.ts'

export type OperatorCoverageStatus = 'full' | 'partial' | 'outside'

export const OPERATOR_COVERAGE_LABELS: Record<OperatorCoverageStatus, string> = {
  full: '全スキル対象',
  partial: '一部スキル対象',
  outside: '対象外',
}

export interface OperatorCoverageRow extends Omit<PlayableOperatorRecord, 'operatorProfile'> {
  validSkills: number
  status: OperatorCoverageStatus
  reason: string | null
}

type CoverageEntry = Pick<DamageThreeAttributeEntry, 'kind' | 'capability'> & {
  skill: Pick<DamageThreeAttributeEntry['skill'], 'operatorId'>
}

export function buildPhysicalArtsOperatorCoverage(
  roster: readonly Omit<PlayableOperatorRecord, 'operatorProfile'>[],
  votes: readonly EnemyOperatorVoteSummary[],
  entries: readonly CoverageEntry[],
  kind: DamageThreeSkillFilterValues['kind'],
): OperatorCoverageRow[] {
  const validSkillsByOperator = new Map(votes.map(({ operatorId, skills }) =>
    [operatorId, skills.filter(skill => skill.votes.count > 0).length] as const))
  const supported = new Set<string>()
  const supportedInKind = new Set<string>()
  for (const { skill, kind: entryKind, capability } of entries) {
    if (!capability.supported) continue
    supported.add(skill.operatorId)
    if (kind === 'ALL' || entryKind === kind) supportedInKind.add(skill.operatorId)
  }

  return roster.map(({ operatorId, operatorName, displayNumber, profession, rarity, nameInitial, totalSkills }) => {
    const meta = { operatorId, operatorName, displayNumber, profession, rarity, nameInitial, totalSkills }
    const validSkills = validSkillsByOperator.get(operatorId) ?? 0
    if (validSkills > 0) {
      const status = validSkills === totalSkills ? 'full' : 'partial'
      return { ...meta, validSkills, status, reason: null }
    }
    const reason = !totalSkills ? 'スキル枠なし'
      : !supported.has(operatorId) ? 'DC3の属性変更に対応する段階なし'
        : !supportedInKind.has(operatorId) ? '選択した出力型に対応する段階なし'
          : '対応段階あり・有効票なし'
    return { ...meta, validSkills, status: 'outside', reason }
  })
}
