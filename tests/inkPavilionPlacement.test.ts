import assert from 'node:assert/strict'
import test from 'node:test'
import { inkPavilion } from '../src/lib/inkPavilion.ts'
import {
  addInkPavilionMember,
  canPlaceInkPavilionOperator,
  getInkPavilionPlacementTile,
  INK_PAVILION_PLACEMENT_STORAGE_KEY,
  isInkPavilionPlaced,
  placeInkPavilionOperator,
  readInkPavilionPlacementPlan,
  removeInkPavilionMember,
  removeInkPavilionPlacement,
  setInkPavilionPlacementDirection,
  setInkPavilionPlacementSkill,
  writeInkPavilionPlacementPlan,
  type InkPavilionPlacement,
} from '../src/lib/inkPavilionPlacement.ts'

const guard = { operatorId: 'guard', placementPosition: 'MELEE' } as const
const defender = { operatorId: 'defender', placementPosition: 'MELEE' } as const
const sniper = { operatorId: 'sniper', placementPosition: 'RANGED' } as const
const flexible = { operatorId: 'flexible', placementPosition: 'ALL' } as const
const unclassified = { operatorId: 'unclassified' }
const operators = [guard, defender, sniper, flexible, unclassified]

function placedPair() {
  const squad = addInkPavilionMember(addInkPavilionMember([], guard), sniper)
  return placeInkPavilionOperator(placeInkPavilionOperator(squad, sniper, 2, 2), guard, 1, 4)
}

test('配置候補は配置区分を使い、地上用の柵や字枠と高台を区別する', () => {
  const fence = getInkPavilionPlacementTile(2, 7)
  assert.equal(fence?.tileKey, 'tile_fence_bound')
  assert.equal(fence?.passableMask, 'FLY_ONLY')
  assert.equal(canPlaceInkPavilionOperator([], guard, 2, 7), true)
  assert.equal(canPlaceInkPavilionOperator([], guard, 1, 1), true)
  assert.equal(canPlaceInkPavilionOperator([], sniper, 2, 7), false)
  assert.equal(canPlaceInkPavilionOperator([], sniper, 2, 2), true)
  assert.equal(canPlaceInkPavilionOperator([], guard, 2, 2), false)
  assert.equal(canPlaceInkPavilionOperator([], flexible, 1, 4), true)
  assert.equal(canPlaceInkPavilionOperator([], flexible, 2, 2), true)

  for (const [row, col] of [[0, 0], [0, 5], [1, 10], [1, 11], [2, 1], [4, 2], [5, 9], [5, 11], [-1, 4], [1, 12], [1.5, 4]]) {
    assert.equal(canPlaceInkPavilionOperator([], flexible, row, col), false, `${row},${col}`)
  }
  assert.equal(canPlaceInkPavilionOperator([], unclassified, 1, 4), false)
})

test('編成した人だけを配置でき、重複追加と配置中の編成解除を防ぐ', () => {
  const squad = addInkPavilionMember([], guard)
  assert.deepEqual(squad, [{ operatorId: 'guard', direction: 'right' }])
  assert.strictEqual(addInkPavilionMember(squad, guard), squad)
  assert.strictEqual(addInkPavilionMember(squad, unclassified), squad)
  assert.strictEqual(placeInkPavilionOperator(squad, sniper, 2, 2), squad)
  assert.deepEqual(squad.filter(isInkPavilionPlaced), [])
  const placed = placeInkPavilionOperator(squad, guard, 1, 4)
  assert.strictEqual(addInkPavilionMember(placed, guard), placed)
  assert.strictEqual(removeInkPavilionMember(placed, 'guard'), placed)
  assert.strictEqual(removeInkPavilionMember(placed, 'absent'), placed)
  const waiting = removeInkPavilionPlacement(placed, 'guard')
  assert.deepEqual(waiting, squad)
  assert.strictEqual(removeInkPavilionPlacement(waiting, 'guard'), waiting)
  assert.deepEqual(removeInkPavilionMember(waiting, 'guard'), [])
})

test('同じオペレーターの移動は向きを保持し、ほかのオペレーターを上書きしない', () => {
  const initial = placeInkPavilionOperator(addInkPavilionMember([], guard), guard, 1, 4)
  assert.deepEqual(initial, [{ operatorId: guard.operatorId, row: 1, col: 4, direction: 'right' }])
  const withDefender = addInkPavilionMember(initial, defender)
  assert.strictEqual(placeInkPavilionOperator(withDefender, defender, 1, 4), withDefender)
  assert.strictEqual(placeInkPavilionOperator(initial, guard, 2, 2), initial)
  assert.strictEqual(placeInkPavilionOperator(initial, guard, 1, 4), initial)

  const turned = setInkPavilionPlacementDirection(initial, guard.operatorId, 'left')
  const mixed = placeInkPavilionOperator(addInkPavilionMember(turned, sniper), sniper, 2, 2)
  const moved = placeInkPavilionOperator(mixed, guard, 2, 7)
  assert.deepEqual(moved, [
    { operatorId: guard.operatorId, row: 2, col: 7, direction: 'left' },
    { operatorId: sniper.operatorId, row: 2, col: 2, direction: 'right' },
  ])
  assert.equal(initial[0].direction, 'right')
  assert.equal(mixed[0].col, 4)
  assert.deepEqual(removeInkPavilionPlacement(moved, guard.operatorId).filter(isInkPavilionPlaced), [moved[1]])
  assert.strictEqual(removeInkPavilionPlacement(moved, 'absent'), moved)
})

test('編成順・向き・スキルは移動・配置解除・再配置で保持し、編成から外すとリセットする', () => {
  const initial = placedPair()
  assert.deepEqual(initial.map(member => member.operatorId), ['guard', 'sniper'])
  assert.strictEqual(setInkPavilionPlacementSkill(initial, 'guard', null), initial)
  assert.strictEqual(setInkPavilionPlacementSkill(initial, 'absent', 's3'), initial)
  const selected = setInkPavilionPlacementSkill(initial, 'guard', 's3')
  assert.strictEqual(setInkPavilionPlacementSkill(selected, 'guard', 's3'), selected)
  assert.strictEqual(setInkPavilionPlacementSkill(selected, 'guard', ' '), selected)
  assert.equal(initial[0].skillId, undefined)
  const mixed = setInkPavilionPlacementSkill(selected, 'sniper', 's2')
  const moved = placeInkPavilionOperator(setInkPavilionPlacementDirection(mixed, 'guard', 'left'), guard, 2, 7)
  assert.deepEqual(moved[0], { operatorId: 'guard', row: 2, col: 7, direction: 'left', skillId: 's3' })
  assert.strictEqual(moved[1], mixed[1])
  assert.deepEqual(setInkPavilionPlacementSkill(mixed, 'guard', null), [initial[0], mixed[1]])
  const waiting = removeInkPavilionPlacement(moved, 'guard')
  assert.deepEqual(waiting, [{ operatorId: 'guard', direction: 'left', skillId: 's3' }, moved[1]])
  assert.deepEqual(placeInkPavilionOperator(waiting, guard, 2, 7), moved)
  const fresh = addInkPavilionMember(removeInkPavilionMember(waiting, 'guard'), guard)
  assert.deepEqual(fresh, [moved[1], { operatorId: 'guard', direction: 'right' }])
})

test('v1の有効な配置を順番どおり編成に引き継ぎ、登録外のスキルだけを通常攻撃に戻す', () => {
  const skills = new Map([['guard', [{ skillId: 's3' }]], ['sniper', [{ skillId: 's2' }]]])
  const initial = setInkPavilionPlacementDirection(placedPair(), 'guard', 'left')
  const plan = setInkPavilionPlacementSkill(setInkPavilionPlacementSkill(initial, 'guard', 's3'), 'sniper', 's2')
  const snapshot = {
    schemaVersion: 1, levelId: inkPavilion.detail.levelId, terrainVersion: inkPavilion.version,
    placements: [plan[0], { operatorId: 'defender', direction: 'right' }, plan[1], plan[0]],
  }
  let saved = JSON.stringify(snapshot)
  const storage = { getItem: () => saved, setItem: (_key: string, value: string) => { saved = value } }
  assert.deepEqual(readInkPavilionPlacementPlan(storage, operators), plan)
  assert.deepEqual(readInkPavilionPlacementPlan(storage, operators, skills), plan)
  assert.equal(saved, JSON.stringify(snapshot))
  for (const skillId of [undefined, null, 2, [], 's2', 'unknown']) {
    saved = JSON.stringify({ ...snapshot, placements: [{ ...plan[0], skillId }, plan[1]] })
    assert.deepEqual(readInkPavilionPlacementPlan(storage, operators, skills), [initial[0], plan[1]])
  }
  saved = JSON.stringify(snapshot)
  assert.deepEqual(readInkPavilionPlacementPlan(storage, operators, new Map()), initial)
  const migrated = addInkPavilionMember(readInkPavilionPlacementPlan(storage, operators, skills), defender)
  assert.equal(writeInkPavilionPlacementPlan(storage, migrated), true)
  assert.equal(JSON.parse(saved).schemaVersion, 2)
  assert.deepEqual(readInkPavilionPlacementPlan(storage, operators, skills), migrated)
})

test('配置済みと未配置を一緒に保存し、復元時は未配置でも所持スキルを検証する', () => {
  const plan = setInkPavilionPlacementDirection(setInkPavilionPlacementSkill(placedPair(), 'guard', 's3'), 'guard', 'up')
  const waiting = removeInkPavilionPlacement(plan, 'guard')
  let saved = ''
  const storage = { getItem: () => saved, setItem: (_key: string, value: string) => { saved = value } }
  assert.equal(writeInkPavilionPlacementPlan(storage, waiting), true)
  const restored = readInkPavilionPlacementPlan(storage, operators, new Map([['guard', [{ skillId: 's3' }]]]))
  assert.deepEqual(restored, waiting)
  assert.deepEqual(placeInkPavilionOperator(restored, guard, 1, 4), plan)
  assert.deepEqual(readInkPavilionPlacementPlan(storage, operators, new Map()), [
    { operatorId: 'guard', direction: 'up' }, plan[1],
  ])
})

test('v2の復元時にマップと保存版を検証し、壊れたメンバーと重複だけを除外する', () => {
  const memory = new Map<string, string>()
  const storage = {
    getItem: (key: string) => memory.get(key) ?? null,
    setItem: (key: string, value: string) => { memory.set(key, value) },
  }
  const plan = placedPair()
  assert.equal(writeInkPavilionPlacementPlan(storage, plan), true)
  assert.deepEqual(readInkPavilionPlacementPlan(storage, operators), plan)

  const snapshot = JSON.parse(memory.get(INK_PAVILION_PLACEMENT_STORAGE_KEY)!)
  assert.equal(snapshot.levelId, inkPavilion.detail.levelId)
  assert.equal(snapshot.terrainVersion, inkPavilion.version)
  const invalid = [
    null,
    { operatorId: 'guard', direction: 'right' },
    { operatorId: 'unknown', direction: 'right' },
    { operatorId: 'unclassified', direction: 'right' },
    { operatorId: 'defender', direction: 'right', row: 1 },
    { operatorId: 'defender', direction: 'right', col: 1 },
    { operatorId: 'defender', direction: 'right', row: null, col: null },
    { ...plan[0], col: 1 }, // Duplicate operator.
    { ...plan[0], operatorId: defender.operatorId }, // Occupied square.
    { ...plan[0], operatorId: 'unknown', row: 2, col: 7 },
    { ...plan[0], operatorId: unclassified.operatorId, row: 2, col: 7 },
    { ...plan[0], operatorId: flexible.operatorId, row: 0, col: 5 },
    { ...plan[0], operatorId: flexible.operatorId, row: 2, col: 7, direction: 'sideways' },
  ]
  storage.setItem(INK_PAVILION_PLACEMENT_STORAGE_KEY, JSON.stringify({ ...snapshot, members: [...plan, ...invalid] }))
  assert.deepEqual(readInkPavilionPlacementPlan(storage, operators), plan)

  for (const mismatch of [{ schemaVersion: 3 }, { terrainVersion: -1 }, { levelId: 'other' }, { members: null }]) {
    const original = JSON.stringify({ ...snapshot, ...mismatch })
    storage.setItem(INK_PAVILION_PLACEMENT_STORAGE_KEY, original)
    assert.deepEqual(readInkPavilionPlacementPlan(storage, operators), [])
    assert.equal(memory.get(INK_PAVILION_PLACEMENT_STORAGE_KEY), original)
  }
})

test('ブラウザー保存を利用できない場合も配置の読込と保存は例外を返さない', () => {
  const failingStorage = {
    getItem: () => { throw new Error('unavailable') },
    setItem: () => { throw new Error('quota') },
  }
  const placement: InkPavilionPlacement = { operatorId: guard.operatorId, row: 1, col: 4, direction: 'up' }
  assert.deepEqual(readInkPavilionPlacementPlan(failingStorage, operators), [])
  assert.deepEqual(readInkPavilionPlacementPlan({ getItem: () => 'invalid json' }, operators), [])
  assert.equal(writeInkPavilionPlacementPlan(failingStorage, [placement]), false)
  assert.equal(writeInkPavilionPlacementPlan(null, [placement]), false)
})
