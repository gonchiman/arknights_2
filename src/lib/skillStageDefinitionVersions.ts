// The totals pages (analysis v1–v5) share a fixed dataset. Publishing a newer
// stage definition for live calculations must not relabel these results.
export const TOTALS_STAGE_DEFINITION_VERSION = 'v1'

export function getSkillStageDefinitionLabel(version: string | null): string {
  return version ? `段階定義 ${version}` : ''
}
