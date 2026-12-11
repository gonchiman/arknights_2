import test from 'node:test'
import assert from 'node:assert/strict'
import {
  buildInkPavilionRouteEstimate, estimateGroundConnections, findShortestGroundLinks,
} from '../scripts/generateInkPavilionRouteEstimate.mjs'
import snapshot from '../src/data/ink-pavilion/route-estimate-v1.json' with { type: 'json' }
import { INK_PAVILION_ROUTE_ESTIMATE_VERSION, inkPavilionGroundEstimates } from '../src/lib/inkPavilionRouteEstimate.ts'

const cell = (row: number, col: number) => ({ row, col })
const link = (from: ReturnType<typeof cell>, to: ReturnType<typeof cell>, alternative = false) => ({ from, to, alternative })
const ordinary = { tileKey: 'tile_road', heightType: 'LOWLAND', passableMask: 'ALL' }

test('両側を通れるときだけ斜めの最短接続を使う', () => {
  const from = cell(0, 0)
  const to = cell(1, 1)
  assert.deepEqual(findShortestGroundLinks([[true, true], [true, true]], from, to), [link(from, to)])
  assert.deepEqual(findShortestGroundLinks([[true, false], [true, true]], from, to), [
    link(from, cell(1, 0)),
    link(cell(1, 0), to),
  ])
  assert.equal(findShortestGroundLinks([[true, false], [false, true]], from, to), null)
})

test('地上の判定は高台・穴・飛行専用を通行候補から外す', () => {
  const barriers = [
    { ...ordinary, heightType: 'HIGHLAND' },
    { ...ordinary, tileKey: 'tile_hole' },
    { ...ordinary, passableMask: 'FLY_ONLY' },
  ]
  for (const barrier of barriers) {
    assert.deepEqual(estimateGroundConnections({ grid: [[0, 1, 0]], tiles: [ordinary, barrier] }, [
      { from: cell(0, 0), to: cell(0, 2) },
    ]), { links: [], unresolvedCount: 1 })
  }
})

const fork = [
  [false, true, true, true, true, true, false],
  [true, true, false, false, false, true, true],
  [false, true, true, true, true, true, false],
]

test('最短候補が同距離で分かれても共通区間と代替区間を判定できる', () => {
  const from = cell(1, 0)
  const to = cell(1, 6)
  const candidates = findShortestGroundLinks(fork, from, to)
  assert.ok(candidates)
  assert.deepEqual(candidates.filter(({ alternative }) => !alternative), [
    link(from, cell(1, 1)),
    link(cell(1, 5), to),
  ])
  const alternative = candidates.filter(value => value.alternative)
  assert.equal(alternative.length, 12)
  assert.ok(alternative.some(value => JSON.stringify(value) === JSON.stringify(link(cell(1, 1), cell(0, 1), true))))
  assert.ok(alternative.some(value => JSON.stringify(value) === JSON.stringify(link(cell(1, 1), cell(2, 1), true))))
})

test('別の区間で共通になる線を集約結果でも共通として残す', () => {
  const geometry = {
    grid: fork.map(row => row.map(open => open ? 0 : 1)),
    tiles: [ordinary, { ...ordinary, passableMask: 'FLY_ONLY' }],
  }
  const estimate = estimateGroundConnections(geometry, [
    { from: cell(1, 0), to: cell(1, 6) },
    { from: cell(1, 1), to: cell(0, 1) },
  ])
  assert.equal(estimate.unresolvedCount, 0)
  assert.equal(estimate.links.length, 14)
  assert.ok(estimate.links.some(value => JSON.stringify(value) === JSON.stringify(link(cell(1, 1), cell(0, 1)))))
})

test('v1はBとDの地上12区間を保存済みデータから再生成できる', () => {
  assert.equal(snapshot.version, INK_PAVILION_ROUTE_ESTIMATE_VERSION)
  assert.deepEqual(snapshot.segmentCounts, { B: 8, D: 4 })
  assert.equal(inkPavilionGroundEstimates.B.unresolvedCount, 0)
  assert.equal(inkPavilionGroundEstimates.D.unresolvedCount, 0)
  for (const group of Object.values(inkPavilionGroundEstimates)) {
    assert.ok(group.links.length > 0)
    assert.equal(new Set(group.links.map(value => JSON.stringify(value))).size, group.links.length)
    assert.ok(group.links.every(({ from, to, alternative }) =>
      Math.max(Math.abs(to.row - from.row), Math.abs(to.col - from.col)) === 1 && !alternative,
    ))
  }
  assert.deepEqual(buildInkPavilionRouteEstimate(), snapshot)
})
