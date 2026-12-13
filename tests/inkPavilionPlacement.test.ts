import assert from 'node:assert/strict'
import test from 'node:test'
import { inkPavilion } from '../src/lib/inkPavilion.ts'
import {
  canPlaceInkPavilionOperator,
  getInkPavilionPlacementTile,
  INK_PAVILION_PLACEMENT_STORAGE_KEY,
  placeInkPavilionOperator,
  readInkPavilionPlacementPlan,
  removeInkPavilionPlacement,
  setInkPavilionPlacementDirection,
  writeInkPavilionPlacementPlan,
  type InkPavilionPlacement,
} from '../src/lib/inkPavilionPlacement.ts'

const guard = { operatorId: 'guard', placementPosition: 'MELEE' } as const
const defender = { operatorId: 'defender', placementPosition: 'MELEE' } as const
const sniper = { operatorId: 'sniper', placementPosition: 'RANGED' } as const
const flexible = { operatorId: 'flexible', placementPosition: 'ALL' } as const
const unclassified = { operatorId: 'unclassified' }
const operators = [guard, defender, sniper, flexible, unclassified]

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

test('同じオペレーターの移動は向きを保持し、ほかのオペレーターを上書きしない', () => {
  const initial = placeInkPavilionOperator([], guard, 1, 4)
  assert.deepEqual(initial, [{ operatorId: guard.operatorId, row: 1, col: 4, direction: 'right' }])
  assert.strictEqual(placeInkPavilionOperator(initial, defender, 1, 4), initial)
  assert.strictEqual(placeInkPavilionOperator(initial, guard, 2, 2), initial)
  assert.strictEqual(placeInkPavilionOperator(initial, guard, 1, 4), initial)

  const turned = setInkPavilionPlacementDirection(initial, guard.operatorId, 'left')
  const mixed = placeInkPavilionOperator(turned, sniper, 2, 2)
  const moved = placeInkPavilionOperator(mixed, guard, 2, 7)
  assert.deepEqual(moved, [
    { operatorId: guard.operatorId, row: 2, col: 7, direction: 'left' },
    { operatorId: sniper.operatorId, row: 2, col: 2, direction: 'right' },
  ])
  assert.equal(initial[0].direction, 'right')
  assert.equal(mixed[0].col, 4)
  assert.deepEqual(removeInkPavilionPlacement(moved, guard.operatorId), [moved[1]])
  assert.strictEqual(removeInkPavilionPlacement(moved, 'absent'), moved)
})

test('配置の復元時に保存版を検証し、壊れた配置だけを除外する', () => {
  const memory = new Map<string, string>()
  const storage = {
    getItem: (key: string) => memory.get(key) ?? null,
    setItem: (key: string, value: string) => { memory.set(key, value) },
  }
  const plan = placeInkPavilionOperator(placeInkPavilionOperator([], guard, 1, 4), sniper, 2, 2)
  assert.equal(writeInkPavilionPlacementPlan(storage, plan), true)
  assert.deepEqual(readInkPavilionPlacementPlan(storage, operators), plan)

  const snapshot = JSON.parse(memory.get(INK_PAVILION_PLACEMENT_STORAGE_KEY)!)
  assert.equal(snapshot.levelId, inkPavilion.detail.levelId)
  assert.equal(snapshot.terrainVersion, inkPavilion.version)
  const invalid = [
    null,
    { ...plan[0], col: 1 }, // Duplicate operator.
    { ...plan[0], operatorId: defender.operatorId }, // Occupied square.
    { ...plan[0], operatorId: 'unknown', row: 2, col: 7 },
    { ...plan[0], operatorId: unclassified.operatorId, row: 2, col: 7 },
    { ...plan[0], operatorId: flexible.operatorId, row: 0, col: 5 },
    { ...plan[0], operatorId: flexible.operatorId, row: 2, col: 7, direction: 'sideways' },
  ]
  storage.setItem(INK_PAVILION_PLACEMENT_STORAGE_KEY, JSON.stringify({ ...snapshot, placements: [...plan, ...invalid] }))
  assert.deepEqual(readInkPavilionPlacementPlan(storage, operators), plan)

  const future = JSON.stringify({ ...snapshot, schemaVersion: snapshot.schemaVersion + 1 })
  storage.setItem(INK_PAVILION_PLACEMENT_STORAGE_KEY, future)
  assert.deepEqual(readInkPavilionPlacementPlan(storage, operators), [])
  assert.equal(memory.get(INK_PAVILION_PLACEMENT_STORAGE_KEY), future)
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
