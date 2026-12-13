import { PHYSICAL_ARTS_ENEMY_DAMAGE_TOTALS_V3 } from './physicalArtsEnemyDamageTotalsV3.ts'

export const PHYSICAL_ARTS_ENEMY_DAMAGE_TOTALS_V4 = {
  ...PHYSICAL_ARTS_ENEMY_DAMAGE_TOTALS_V3,
  version: 'v4',
  summary: '「スキル別」の表示形式に、差率を1スキル1件で数えるヒストグラムを追加した。',
  previousVersion: PHYSICAL_ARTS_ENEMY_DAMAGE_TOTALS_V3.version,
  defaultSkillView: 'table',
  histogram: {
    population: 'all-filtered-skills',
    weighting: 'one-count-per-skill',
    minPercentage: -60,
    maxPercentage: 30,
    binWidthPercentagePoints: 5,
    interval: 'lower-inclusive-upper-exclusive',
    separateCounts: ['equal', 'below-range', 'at-or-above-range', 'unavailable'],
  },
} as const
