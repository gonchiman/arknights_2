import type { WeightedVotes } from './damageThreeEnemySpawnAdvantage'

// The totals pages (analysis v1–v5) share a fixed dataset. Publishing a newer
// stage definition for live calculations must not relabel these results.
export const TOTALS_STAGE_DEFINITION_VERSION = 'v1'

export function getSkillStageDefinitionLabel(version: string | null): string {
  return version ? `段階定義 ${version}` : ''
}

export interface SkillStageHistoryEntry {
  version: string
  summary: string
  // Older export drafts have no vote columns. A missing comparable result is null.
  votes?: WeightedVotes | null
}

export interface SkillStageSummary {
  version: string
  summary: string
  definitionSha256: string
}

// Preserve the archived publication notes. New versions use their own summary by default.
const shortSummaries: Record<string, string> = {
  v1: '段階定義の初版',
  v2: '操機術師の初撃と上限到達を分割',
  v3: '解放者の発動条件を蓄積率別に整理',
  v4: '45スキルを強化・発動状態と戦闘条件で分割',
  v5: 'サガS2・ジューS1/S2の残りHP別の段階と非致死上限を除外',
  v6: 'ハルカS2を発動回数と治療方法で4段階に分割',
  v7: 'ファントムS2の強化中の10回を等分し、強化終了後を除外',
  v8: 'ブレイズS3の打撃を8段階に分け、打撃全体と爆発を各50%で集計',
}

export function getSkillStageHistory(
  entries: readonly SkillStageSummary[],
  results: readonly { version: string; definitionSha256: string; votes: WeightedVotes }[],
): SkillStageHistoryEntry[] {
  return entries.map(({ version, summary, definitionSha256 }) => {
    const result = results.find(row => row.version === version && row.definitionSha256 === definitionSha256)
    return { version, summary: shortSummaries[version] ?? summary, votes: result?.votes ?? null }
  }).sort((a, b) => Number(b.version.slice(1)) - Number(a.version.slice(1)))
}
