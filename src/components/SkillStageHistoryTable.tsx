import type { SkillStageHistoryEntry } from '../lib/skillStageDefinitionVersions'
import './DamageCalculatorTwo.css'
import './SkillStageHistoryTable.css'

export const STAGE_HISTORY_TITLE = '変更履歴'

export function SkillStageHistoryTable({ rows }: { rows: readonly SkillStageHistoryEntry[] }) {
  return <table className="damage-two-table skill-stage-history-table" aria-label={STAGE_HISTORY_TITLE}>
    <colgroup><col /><col /></colgroup>
    <thead><tr><th scope="col">バージョン</th><th scope="col">内容</th></tr></thead>
    <tbody>{rows.map(({ version, summary }, index) => <tr key={version}>
      <th scope="row">{version}{index === 0 && '（最新版）'}</th>
      <td>{summary}</td>
    </tr>)}</tbody>
  </table>
}
