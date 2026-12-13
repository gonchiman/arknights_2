export const PHYSICAL_ARTS_ENEMY_DAMAGE_TOTALS_V3 = {
  version: 'v3',
  summary: '出力型別に1スキル1行で比較する一覧と、その段階別の内訳を追加した。',
  previousVersion: 'v2',
  sourceVersion: 'v1',
  sourceArchiveGitBlob: '86019022ef8e1c5bec81f9040410771f66e83c29',
  aggregationVersion: 'v12',
  defaultOutputKind: 'NORMAL',
  outputKindSelection: 'single',
  weighting: 'equal-stages-within-skill',
  relativeDifference: {
    method: 'signed-difference-over-lower-total',
    equalTotals: 0,
    unequalWithZero: null,
  },
} as const
