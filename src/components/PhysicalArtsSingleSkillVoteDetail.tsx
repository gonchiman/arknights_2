import { useState } from 'react'
import { ADVANTAGE_LEGEND, ADVANTAGE_OUTCOMES } from '../lib/damageThreeAdvantageChart'
import type { WeightedVotes } from '../lib/damageThreeEnemySpawnAdvantage'
import type { VoteRow } from '../lib/damageThreeVoteList'
import { PHYSICAL_ARTS_VOTES_ITEM } from '../lib/navigation'
import { DamageCalculatorThreeAttributeChartImageDialog, type DamageCalculatorThreeAttributeChartImageSnapshot } from './DamageCalculatorThreeAttributeChartImageDialog'
import { VoteShareStrip } from './DamageThreeEnemyAdvantageViews'
import { VOTE_NUMBER, votePercentage } from './DamageThreeOperatorVoteTables'
import { OutputImageSaveButton } from './OutputImageSaveButton'
import { PageOutputHeader } from './PageLayout'
import { VoteOutcomeRows } from './PhysicalArtsVoteTables'
import './PhysicalArtsSingleSkillVoteDetail.css'

function SkillVoteBreakdown({ votes, title }: { votes: WeightedVotes; title: string }) {
  return <div className="physical-arts-single-vote-data">
    <div className="physical-arts-single-vote-total">有効票 {VOTE_NUMBER.format(votes.count)}票</div>
    {votes.count > 0 && <svg width="100%" height="24" role="img" aria-label={title + 'の得票率'}>
      <desc>{ADVANTAGE_OUTCOMES.map(({ key, label }) => label + ' ' + votePercentage(votes[key], votes.count)).join('、')}</desc>
      <VoteShareStrip votes={votes} barY={0} barHeight={24} />
    </svg>}
    <table className="damage-two-table physical-arts-single-vote-table" aria-label={title + 'の得票内訳'}>
      <thead><tr><th scope="col">{ADVANTAGE_LEGEND}</th><th scope="col">得票数（票）</th><th scope="col">得票率</th></tr></thead>
      <VoteOutcomeRows votes={votes} showSwatches />
    </table>
  </div>
}

export function PhysicalArtsSingleSkillVoteDetail({ row, conditions }: { row: VoteRow; conditions: readonly string[] }) {
  const [snapshot, setSnapshot] = useState<DamageCalculatorThreeAttributeChartImageSnapshot | null>(null)
  if (!row.skill) return null
  const title = `${row.operator.operatorName} S${row.skill.skillIndex} ${row.skill.skillName}`
  const segments = ['スキル別の得票', title]
  const content = <SkillVoteBreakdown votes={row.votes} title={title} />
  function openImage() {
    setSnapshot({
      title: title + 'の得票内訳',
      conditions,
      filenameParts: conditions,
      defaultAspect: { preset: '16:9', width: '16', height: '9' },
      outputWidth: 1920,
      naturalChartHeight: 240,
      axisTitle: '',
      legend: null,
      chart: () => content,
    })
  }
  return <section className="physical-arts-single-vote" aria-label={title + 'の得票内訳'}>
    <PageOutputHeader segments={segments} actions={<OutputImageSaveButton onClick={openImage} />}>
      <h3>{title}</h3>
    </PageOutputHeader>
    {content}
    {snapshot && <DamageCalculatorThreeAttributeChartImageDialog snapshot={snapshot}
      parentLocation={[PHYSICAL_ARTS_VOTES_ITEM.label, ...segments]} helpMode="none" onClose={() => setSnapshot(null)} />}
  </section>
}
