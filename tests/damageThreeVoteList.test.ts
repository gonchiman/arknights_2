import assert from 'node:assert/strict'
import { test } from 'node:test'
import { sumEnemySkillVotes, type EnemyOperatorVoteSummary, type EnemySkillVoteSummary } from '../src/lib/damageThreeEnemySpawnAdvantage.ts'
import { getVoteListRows } from '../src/lib/damageThreeVoteList.ts'

function skill(key: string, skillIndex: number, skillName: string, physicalWins = 1, count = 1): EnemySkillVoteSummary {
  return { key, skillIndex, skillName, votes: { physicalWins, ties: 0, artsWins: count - physicalWins, count } }
}

function operator(operatorId: string, operatorName: string, ...skills: EnemySkillVoteSummary[]): EnemyOperatorVoteSummary {
  return { operatorId, operatorName, skills, votes: sumEnemySkillVotes(skills) }
}

test('スキルの票数と得票率は端数を保ち、表示値が同じ場合も各行の未丸め値で並べる', () => {
  const a = skill('a', 1, 'A', 50.0001, 100)
  const b = skill('b', 2, 'B', 50.0002, 200)
  const c = skill('c', 3, 'C', 25.0001, 50)
  const operators = [operator('o', 'テスト', a, b, c)]
  const sort = { key: 'physicalWins', direction: 'desc' } as const
  // a と b の票数は小数3桁表示で同じ。a と c の得票率はどちらも 50.0% と表示される。
  const counts = getVoteListRows(operators, 'skill', 'votes', sort)
  assert.deepEqual(counts.map(row => row.votes.physicalWins), [50.0002, 50.0001, 25.0001])
  const rates = getVoteListRows(operators, 'skill', 'rate', sort)
  assert.deepEqual(rates.map(row => row.id), ['c', 'a', 'b'])
  assert.deepEqual(getVoteListRows(operators, 'skill', 'rate', { key: 'physicalWins', direction: 'asc' })
    .map(row => row.id), ['b', 'a', 'c'])
  assert.deepEqual(getVoteListRows(operators, 'skill', 'rate', { key: 'count', direction: 'desc' })
    .map(row => row.votes.count), [200, 100, 50])
})

test('同率スキルは入力順や昇降順にかかわらずオペレーター名・ID、S番号、スキルキー順になる', () => {
  const later = operator('id1', 'イ', skill('last', 1, 'スキル'))
  const first = operator('id2', 'ア', skill('s10', 3, 'スキル'), skill('s2', 3, 'スキル'), skill('s1', 1, 'スキル'))
  const second = operator('id10', 'ア', skill('next', 1, 'スキル'))
  const operators = [later, second, first]
  for (const direction of ['asc', 'desc'] as const) {
    const rows = getVoteListRows(operators, 'skill', 'rate', { key: 'ties', direction })
    assert.deepEqual(rows.map(row => row.id), ['s1', 's2', 's10', 'next', 'last'])
  }
  assert.deepEqual(first.skills.map(row => row.key), ['s10', 's2', 's1'])
})

test('オペレーター名・S番号・スキル名をまたいで正規化した全検索語が一致する行だけを残す', () => {
  const operators = [
    operator('surtr', 'スルト', skill('s1', 1, 'レーヴァテイン'), skill('s3', 3, 'ラグナロク')),
    operator('other', 'アーミヤ', skill('other3', 3, 'ラグナロク')),
  ]
  const sort = { key: 'operator', direction: 'asc' } as const
  const lookup = (query: string) => getVoteListRows(operators, 'skill', 'votes', sort, query).map(row => row.id)
  assert.deepEqual(lookup('らぐな　 ｓ３　ｽﾙﾄ'), ['s3'])
  assert.deepEqual(lookup('すると  ラグナ  S1'), [])
  assert.deepEqual(lookup('　'), ['other3', 's1', 's3'])
})

test('履歴からの選択は本人のスキルに限定し、手入力では部分一致を維持する', () => {
  const operators = [
    operator('aak', 'ア', skill('a3', 3, 'スキル'), skill('a1', 1, 'スキル')),
    operator('amiya', 'アーミヤ', skill('other', 1, 'スキル')),
    operator('another', 'テスト', skill('by-name', 2, 'アイス')),
  ]
  const sort = { key: 'skillIndex', direction: 'asc' } as const
  const lookup = (id?: string) => getVoteListRows(operators, 'skill', 'rate', sort, 'ア', id).map(row => row.id)
  assert.deepEqual(lookup('aak'), ['a1', 'a3'])
  assert.deepEqual(lookup('missing'), [])
  assert.equal(lookup().length, 4)
})
