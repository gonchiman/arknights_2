import { ADVANTAGE_LEGEND, ADVANTAGE_OUTCOMES } from '../lib/damageThreeAdvantageChart'
import type { WeightedVotes } from '../lib/damageThreeEnemySpawnAdvantage'
import { VoteShareStrip } from './DamageThreeEnemyAdvantageViews'
import { VOTE_NUMBER, votePercentage } from './DamageThreeOperatorVoteTables'
import { VoteOutcomeRows } from './PhysicalArtsVoteTables'
import './GraphExportVoteBreakdown.css'

export function GraphExportVoteBreakdown({ votes, title }: { votes: WeightedVotes; title: string }) {
  return <div className="graph-export-vote-data">
    <div className="graph-export-vote-total">有効票 {VOTE_NUMBER.format(votes.count)}票</div>
    {votes.count > 0 && <svg width="100%" height="24" role="img" aria-label="属性別の得票率">
      <desc>{ADVANTAGE_OUTCOMES.map(({ key, label }) => label + ' ' + votePercentage(votes[key], votes.count)).join('、')}</desc>
      <VoteShareStrip votes={votes} barY={0} barHeight={24} />
    </svg>}
    <table className="damage-two-table graph-export-vote-table" aria-label={title}>
      <thead><tr><th scope="col">{ADVANTAGE_LEGEND}</th><th scope="col">得票数（票）</th><th scope="col">得票率</th></tr></thead>
      <VoteOutcomeRows votes={votes} showSwatches />
    </table>
  </div>
}
