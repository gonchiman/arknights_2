import assert from 'node:assert/strict'
import test from 'node:test'
import { getSdActions, getSdTimeline } from '../src/lib/operatorSdActions.ts'

function clip(name: string, duration = 1) {
  return { name, duration }
}

test('Spineの動作は待機を先頭に、収録されたスキルだけを番号順で表示する', () => {
  const actions = getSdActions([
    clip('Attack'), clip('Default'), clip('Die'), clip('Idle'), clip('Skill_3_End'),
    clip('Skill_3_Loop'), clip('Skill_2_Down'), clip('Skill_2'), clip('Skill_3_Idle'),
    clip('Skill_3_Begin'), clip('Start'),
  ])
  assert.deepEqual(actions.map(action => action.label), ['待機', '配置', '通常攻撃', 'S2', 'S3', '初期姿勢', '退場'])
  assert.deepEqual(actions[3].clips.map(c => c.name), ['Skill_2', 'Skill_2_Down'])
  assert.deepEqual(actions[4].clips.map(c => c.label), ['発動', '待機', 'ループ', '終了'])
  assert.deepEqual(getSdActions([]), [])
})

test('未知の動作や異表記があっても、各クリップを元の名前で一度ずつ再生できる', () => {
  const names = ['Idle', 'idle', 'Attack_A', 'skill3-Begin', 'Skill_3_begin', 'Skill_3_Custom_1', 'Skill_3_End']
  const actions = getSdActions(names.map(name => clip(name)))
  assert.equal(new Set(actions.map(action => action.label)).size, actions.length)
  const skill = actions.find(action => action.label === 'S3')!
  assert.equal(new Set(skill.clips.map(c => c.label)).size, 4)
  assert.equal(skill.clips.at(-1)?.name, 'Skill_3_End')
  assert.ok(actions.some(a => a.label === 'Attack_A'))
  assert.deepEqual(actions.flatMap(a => a.clips.map(c => c.name)).sort(), names.sort())
})

test('通しでは境界で次の区間の0秒に移り、区間を選ぶとその範囲でシークする', () => {
  const [action] = getSdActions([clip('Skill_1_Begin', 0.5), clip('Skill_1_Loop', 2), clip('Skill_1_End')])
  const all = getSdTimeline(action, 0)
  assert.equal(all.duration, 3.5)
  assert.deepEqual(all.at(-1), { name: 'Skill_1_Begin', label: '発動', time: 0 })
  assert.deepEqual(all.at(0.5), { name: 'Skill_1_Loop', label: 'ループ', time: 0 })
  assert.deepEqual(all.at(3.5), { name: 'Skill_1_End', label: '終了', time: 1 })
  const loop = getSdTimeline(action, 2)
  assert.equal(loop.duration, 2)
  assert.deepEqual(loop.at(1.5), all.at(2))
  assert.deepEqual(loop.at(3), { name: 'Skill_1_Loop', label: 'ループ', time: 2 })
})

test('0秒のポーズは通しで停止せず、単独ではその姿勢を保持する', () => {
  const [action] = getSdActions([clip('Skill_1_Begin', 0), clip('Skill_1_Loop')])
  assert.equal(getSdTimeline(action).at(0).name, 'Skill_1_Loop')
  const pose = getSdTimeline(action, 1)
  assert.equal(pose.duration, 0)
  assert.deepEqual(pose.at(1), { name: 'Skill_1_Begin', label: '発動', time: 0 })
})
