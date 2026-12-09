import type { EnemyOperatorVoteSummary } from '../lib/damageThreeEnemySpawnAdvantage'
import { OperatorVotesTable, type VoteDisplayUnit } from './DamageThreeOperatorVoteTables'
import { getOperatorSkillVoteImageHeight, OperatorSkillVoteImagePlot } from './OperatorSkillVoteImagePlot'
import './DamageCalculatorTwo.css'
import './DamageThreeOperatorVotes.css'
import './GraphExportOperatorVotes.css'

export function getGraphExportOperatorVotesHeight(operator: EnemyOperatorVoteSummary) {
  const tableHeight = (operator.skills.length + 2) * 36 + 1
  return getOperatorSkillVoteImageHeight(operator, true) + tableHeight + 30
}

export function GraphExportOperatorVotes({ operator, unit, width }: {
  operator: EnemyOperatorVoteSummary
  unit: VoteDisplayUnit
  width: number
}) {
  return <div className="graph-export-operator-votes-content">
    <OperatorSkillVoteImagePlot operator={operator} width={width} sideLabels />
    <OperatorVotesTable operator={operator} unit={unit} />
  </div>
}
