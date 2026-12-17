import { ADVANTAGE_OUTCOMES } from '../lib/damageThreeAdvantageChart'
import type { SkillStageHistoryEntry } from '../lib/skillStageDefinitionVersions'
import { votePercentage } from './DamageThreeOperatorVoteTables'
import './DamageCalculatorTwo.css'
import './SkillStageHistoryTable.css'

export const STAGE_HISTORY_TITLE = '変更履歴'

export function SkillStageHistoryTable({ rows }: { rows: readonly SkillStageHistoryEntry[] }) {
  const showVotes = rows[0]?.votes !== undefined
  return <table className="damage-two-table skill-stage-history-table" aria-label={STAGE_HISTORY_TITLE}>
    <colgroup><col className="stage-version" /><col /></colgroup>
    {showVotes && <colgroup>{ADVANTAGE_OUTCOMES.map(({ key }) => <col className="stage-rate" key={key} />)}</colgroup>}
    <thead>
      <tr>
        <th className="stage-version" scope="col" rowSpan={showVotes ? 2 : 1}>バージョン</th>
        <th scope="col" rowSpan={showVotes ? 2 : 1}>内容</th>
        {showVotes && <th scope="colgroup" colSpan={ADVANTAGE_OUTCOMES.length}>全体の得票率</th>}
      </tr>
      {showVotes && <tr>{ADVANTAGE_OUTCOMES.map(({ key, label }) =>
        <th scope="col" className="stage-rate" key={key}>{label}</th>)}</tr>}
    </thead>
    <tbody>{rows.map(({ version, summary, votes }, index) => <tr key={version}>
      <th className="stage-version" scope="row">{version}{index === 0 && '（最新版）'}</th>
      <td>{summary}</td>
      {showVotes && ADVANTAGE_OUTCOMES.map(({ key }) =>
        <td key={key} className="stage-rate" data-table-image-number>
          {votes ? votePercentage(votes[key], votes.count, 2) : '—'}
        </td>)}
    </tr>)}</tbody>
  </table>
}
