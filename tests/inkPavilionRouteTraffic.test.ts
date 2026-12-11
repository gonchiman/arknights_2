import test from 'node:test'
import assert from 'node:assert/strict'
import { aggregateGroundTraffic } from '../scripts/generateInkPavilionRouteTraffic.mjs'
import snapshot from '../src/data/ink-pavilion/route-traffic-v1.json' with { type: 'json' }
import { inkPavilionGroundEstimates } from '../src/lib/inkPavilionRouteEstimate.ts'
import { INK_PAVILION_ROUTE_TRAFFIC_VERSION, inkPavilionRouteTraffic } from '../src/lib/inkPavilionRouteTraffic.ts'
import { inkPavilion } from '../src/lib/inkPavilion.ts'

const cell = (row: number, col: number) => ({ row, col })
const edgeKey = ({ from, to }: { from: ReturnType<typeof cell>; to: ReturnType<typeof cell> }) =>
  `${from.row}:${from.col}>${to.row}:${to.col}`
const ordinary = { tileKey: 'tile_road', heightType: 'LOWLAND', passableMask: 'ALL' }
const blocked = { ...ordinary, passableMask: 'FLY_ONLY' }

test('同じ集団を同じ向きの区間で一度だけ数え、最短候補の分岐を範囲にする', () => {
  const geometry = {
    grid: [
      [1, 0, 0, 0, 0, 0, 1],
      [0, 0, 1, 1, 1, 0, 0],
      [1, 0, 0, 0, 0, 0, 1],
    ],
    tiles: [ordinary, blocked],
  }
  const fork = { from: cell(1, 0), to: cell(1, 6) }
  const upper = { from: cell(1, 1), to: cell(0, 1) }
  const lower = { from: cell(1, 1), to: cell(2, 1) }
  const reverse = { from: upper.to, to: upper.from }
  const traffic = aggregateGroundTraffic(geometry, [
    { count: 3, links: [fork, fork] },
    { count: 2, links: [upper, upper] },
    { count: 4, links: [reverse] },
  ])
  const counted = new Map(traffic.map(value => [edgeKey(value), value]))
  assert.deepEqual(counted.get(edgeKey({ from: fork.from, to: upper.from })), {
    from: fork.from, to: upper.from, min: 3, max: 3,
  })
  assert.deepEqual(counted.get(edgeKey(upper)), { ...upper, min: 2, max: 5 })
  assert.deepEqual(counted.get(edgeKey(lower)), { ...lower, min: 0, max: 3 })
  assert.deepEqual(counted.get(edgeKey(reverse)), { ...reverse, min: 4, max: 4 })
})

test('地上で接続できない区間は集計から黙って欠落させない', () => {
  const geometry = { grid: [[0, 1, 0]], tiles: [ordinary, blocked] }
  assert.throws(() => aggregateGroundTraffic(geometry, [
    { count: 1, links: [{ from: cell(0, 0), to: cell(0, 2) }] },
  ]), /Unresolved Ink Pavilion route traffic connection/)
})

test('通過数v1でBの15区間とDの10区間を集計し、防衛地点直前で35体を照合できる', () => {
  const { B, D } = inkPavilionRouteTraffic
  assert.equal(snapshot.version, INK_PAVILION_ROUTE_TRAFFIC_VERSION)
  assert.equal(snapshot.source.revision, inkPavilion.source.revision)
  assert.deepEqual(snapshot.source.file, inkPavilion.source.files[0])
  assert.equal(B.length, 15)
  assert.equal(D.length, 10)
  assert.ok(B.every(({ min, max }) => min === 9 && max === 9))
  assert.ok(D.every(({ min, max }) => min === 26 && max === 26))
  assert.deepEqual(B.map(edgeKey), inkPavilionGroundEstimates.B.links.map(edgeKey))
  assert.deepEqual(D.map(edgeKey), inkPavilionGroundEstimates.D.links.map(edgeKey))
  const weightD = new Map(D.map(value => [edgeKey(value), value.max]))
  const shared = B.filter(value => weightD.has(edgeKey(value)))
  assert.equal(shared.length, 1)
  const { grid, tiles } = inkPavilion.detail
  const { to } = shared[0]
  assert.equal(tiles[grid[to.row][to.col]].tileKey, 'tile_end')
  assert.equal(shared[0].max + weightD.get(edgeKey(shared[0]))!, 35)
})
