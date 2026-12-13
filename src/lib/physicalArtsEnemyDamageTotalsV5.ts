import { PHYSICAL_ARTS_ENEMY_DAMAGE_TOTALS_V4 } from './physicalArtsEnemyDamageTotalsV4.ts'

export const PHYSICAL_ARTS_ENEMY_DAMAGE_TOTALS_V5 = {
  ...PHYSICAL_ARTS_ENEMY_DAMAGE_TOTALS_V4,
  version: 'v5',
  summary: '出力型に「全体」を追加し、全出力型の有効な段階をスキルごとに平均する。',
  previousVersion: PHYSICAL_ARTS_ENEMY_DAMAGE_TOTALS_V4.version,
  allOutputKind: 'ALL',
  outputKindSelection: 'one-kind-or-all',
  allOutputKinds: {
    stageSelection: 'all-comparable-stages',
    perStageUnit: 'one-output-event-of-its-kind',
    perOperatorWeighting: 'equal-skills',
  },
} as const
