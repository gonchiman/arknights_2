import assert from 'node:assert/strict'
import test from 'node:test'
import { buildPhysicalArtsOperatorCoverage } from '../src/lib/physicalArtsOperatorCoverage.ts'
import type { EnemyOperatorVoteSummary, WeightedVotes } from '../src/lib/damageThreeEnemySpawnAdvantage.ts'

const voteCount = (count: number): WeightedVotes => ({ count, physicalWins: count, ties: 0, artsWins: 0 })

function operatorVotes(operatorId: string, skillVotes: number[]): EnemyOperatorVoteSummary {
  return {
    operatorId, operatorName: operatorId,
    votes: voteCount(skillVotes.reduce((sum, count) => sum + count, 0)),
    skills: skillVotes.map((count, index) => ({
      key: JSON.stringify([operatorId, index + 1, operatorId + index]),
      skillIndex: index + 1,
      skillName: String(index + 1),
      votes: voteCount(count),
    })),
  }
}

test('coverage starts from all playable operators and counts only skills with valid votes', () => {
  const roster = [
    ['both', 2], ['partial', 3], ['noSlots', 0], ['unsupported', 2], ['otherKind', 2], ['noVotes', 1],
  ].map(([operatorId, totalSkills]) => ({
    operatorId: String(operatorId), operatorName: String(operatorId), displayNumber: String(operatorId),
    profession: 'WARRIOR', rarity: 5, nameInitial: 'LATIN' as const, totalSkills: Number(totalSkills),
  }))
  const entries = [
    { skill: { operatorId: 'unsupported' }, kind: 'NORMAL', capability: { supported: false, reason: '未対応' } },
    { skill: { operatorId: 'otherKind' }, kind: 'COUNTER', capability: { supported: true, reason: null } },
    { skill: { operatorId: 'noVotes' }, kind: 'NORMAL', capability: { supported: true, reason: null } },
  ] as const
  const votes = [operatorVotes('both', [1, 2]), operatorVotes('partial', [1, 0]), operatorVotes('notInRoster', [1])]

  const actual = buildPhysicalArtsOperatorCoverage(roster, votes, entries, 'NORMAL')
  assert.deepEqual(actual.map(({ operatorId, validSkills, status, reason }) => [operatorId, validSkills, status, reason]), [
    ['both', 2, 'full', null],
    ['partial', 1, 'partial', null],
    ['noSlots', 0, 'outside', 'スキル枠なし'],
    ['unsupported', 0, 'outside', 'DC3の属性変更に対応する段階なし'],
    ['otherKind', 0, 'outside', '選択した出力型に対応する段階なし'],
    ['noVotes', 0, 'outside', '対応段階あり・有効票なし'],
  ])
  assert.equal(buildPhysicalArtsOperatorCoverage(roster, votes, entries, 'ALL')[4].reason, '対応段階あり・有効票なし')
})
