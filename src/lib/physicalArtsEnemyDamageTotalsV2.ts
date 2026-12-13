export const PHYSICAL_ARTS_ENEMY_DAMAGE_TOTALS_V2 = {
  version: 'v2',
  summary: '出力型別のオペレーター一覧とスキル・段階の内訳を追加した。',
  sourceVersion: 'v1',
  sourceArchiveGitBlob: '86019022ef8e1c5bec81f9040410771f66e83c29',
  aggregationVersion: 'v12',
  defaultOutputKind: 'NORMAL',
  outputKindSelection: 'single',
  weighting: 'equal-stages-within-skill-then-equal-skills',
  relativeDifference: {
    method: 'signed-difference-over-lower-total',
    equalTotals: 0,
    unequalWithZero: null,
  },
} as const
