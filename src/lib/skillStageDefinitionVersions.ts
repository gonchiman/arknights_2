// The totals pages (analysis v1–v5) share a fixed dataset. Publishing a newer
// stage definition for live calculations must not relabel these results.
export const TOTALS_STAGE_DEFINITION_VERSION = 'v1'

export function getSkillStageDefinitionLabel(version: string | null): string {
  return version ? `段階定義 ${version}` : ''
}

export interface SkillStageHistoryEntry {
  version: string
  summary: string
}

// Preserve the archived publication notes. New versions use their own summary by default.
const shortSummaries: Record<string, string> = {
  v1: '段階定義の初版',
  v2: '操機術師の初撃と上限到達を分割',
  v3: '解放者の発動条件を蓄積率別に整理',
  v4: '45スキルを強化・発動状態と戦闘条件で分割',
  v5: 'サガS2・ジューS1/S2の残りHP別の段階と非致死上限を除外',
}

export function getSkillStageHistory(entries: readonly SkillStageHistoryEntry[]): SkillStageHistoryEntry[] {
  return entries.map(({ version, summary }) => ({ version, summary: shortSummaries[version] ?? summary }))
    .sort((a, b) => Number(b.version.slice(1)) - Number(a.version.slice(1)))
}
