import type { EnemyOperatorVoteSummary } from '../lib/damageThreeEnemySpawnAdvantage'
import { wrapText } from '../lib/slideComposer'
import { OperatorVotesTable, type VoteDisplayUnit } from './DamageThreeOperatorVoteTables'
import { getOperatorSkillVoteImageHeight, OperatorSkillVoteImagePlot, VOTE_PLOT_LEGEND_HEIGHT, VotePlotWithLegend } from './OperatorSkillVoteImagePlot'
import './DamageCalculatorTwo.css'
import './DamageThreeOperatorVotes.css'
import './GraphExportOperatorVotes.css'

export function getGraphExportOperatorVotesHeight(operator: EnemyOperatorVoteSummary) {
  // Reserve height for wrapped names at the common frame's minimum inner width.
  const nameWidth = 928 * 0.32 - 22
  const measure = { font: '', measureText: (text: string) => ({ width: Array.from(text).length * 16 }) }
  const dataHeight = operator.skills.reduce((height, { skillName }) => {
    const lines = wrapText(measure, skillName, nameWidth)
    return height + 23 + 19 * Math.max(1, lines.length)
  }, 0)
  const tableHeight = 36 + dataHeight + 42 + 1
  return getOperatorSkillVoteImageHeight(operator, 'side-by-side') + VOTE_PLOT_LEGEND_HEIGHT + tableHeight + 26
}

export function getGraphExportOperatorVoteChartHeight(operator: EnemyOperatorVoteSummary) {
  return getOperatorSkillVoteImageHeight(operator, 'chart-only') + VOTE_PLOT_LEGEND_HEIGHT + 14
}

export function GraphExportOperatorVoteChart({ operator, width }: { operator: EnemyOperatorVoteSummary; width: number }) {
  return <div className="graph-export-operator-votes-content">
    <VotePlotWithLegend width={width}>
      <OperatorSkillVoteImagePlot operator={operator} width={width} layout="chart-only" />
    </VotePlotWithLegend>
  </div>
}

export function GraphExportOperatorVotes({ operator, unit, width }: {
  operator: EnemyOperatorVoteSummary
  unit: VoteDisplayUnit
  width: number
}) {
  return <div className="graph-export-operator-votes-content">
    <VotePlotWithLegend width={width}>
      <OperatorSkillVoteImagePlot operator={operator} width={width} layout="side-by-side" />
    </VotePlotWithLegend>
    <OperatorVotesTable operator={operator} unit={unit} />
  </div>
}
