import test from 'node:test'
import assert from 'node:assert/strict'
import { aggregateConnectionTraffic } from '../scripts/generateInkPavilionConnectionTraffic.mjs'
import snapshot from '../src/data/ink-pavilion/route-traffic-v2.json' with { type: 'json' }
import { inkPavilionRoutes } from '../src/lib/inkPavilionRoutes.ts'
import {
  INK_PAVILION_CONNECTION_TRAFFIC_VERSION, INK_PAVILION_ROUTE_TRAFFIC_VERSION,
  inkPavilionConnectionTraffic, inkPavilionRouteTraffic, type InkPavilionRouteTrafficEdge,
} from '../src/lib/inkPavilionRouteTraffic.ts'

const cell = (row: number, col: number) => ({ row, col })
const key = ({ from, to }: Pick<InkPavilionRouteTrafficEdge, 'from' | 'to'>) =>
  `${from.row}:${from.col}>${to.row}:${to.col}`

test('方向と両端が一致する接続だけを同じ区間として集計する', () => {
  const short = { from: cell(0, 0), to: cell(0, 1) }
  const long = { from: short.from, to: cell(0, 2) }
  const reverse = { from: short.to, to: short.from }
  assert.deepEqual(aggregateConnectionTraffic([
    { count: 3, links: [short, short, long] },
    { count: 2, links: [short] },
    { count: 4, links: [reverse] },
  ]), [
    { ...short, min: 5, max: 5 },
    { ...long, min: 3, max: 3 },
    { ...reverse, min: 4, max: 4 },
  ])
})

test('登録経由地点の通過数v2は出現口B・C・Dを集計し、転送の隙間を保つ', () => {
  assert.equal(snapshot.version, INK_PAVILION_CONNECTION_TRAFFIC_VERSION)
  assert.equal(INK_PAVILION_ROUTE_TRAFFIC_VERSION, 1)
  assert.equal(inkPavilionRouteTraffic.B.length, 15)
  assert.equal(inkPavilionRouteTraffic.D.length, 10)
  assert.ok(snapshot.inputs.some(input => input.path.endsWith('route-traffic-v1.json') && input.version === 1))
  const histogram = (links: readonly InkPavilionRouteTrafficEdge[]) => links.reduce<Record<number, number>>((totals, link) => {
    assert.equal(link.min, link.max)
    totals[link.min] = (totals[link.min] ?? 0) + 1
    return totals
  }, {})
  assert.deepEqual(histogram(inkPavilionConnectionTraffic.B), { 3: 5, 9: 3 })
  assert.deepEqual(histogram(inkPavilionConnectionTraffic.C), { 2: 4, 4: 7 })
  assert.deepEqual(histogram(inkPavilionConnectionTraffic.D), { 26: 4 })
  for (const route of inkPavilionRoutes) {
    const counts = inkPavilionConnectionTraffic[route.entrance]
    assert.deepEqual(counts.map(key), route.links.map(key))
    assert.ok(counts.every(count => count.min > 0 && count.max <= route.spawnCount))
    const recorded = new Set(counts.map(key))
    for (const transfer of route.transfers) assert.ok(!recorded.has(key(transfer)))
  }
  const allKeys = Object.values(inkPavilionConnectionTraffic).flatMap(links => links.map(key))
  assert.equal(new Set(allKeys).size, allKeys.length)
})
