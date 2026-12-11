import test from 'node:test'
import assert from 'node:assert/strict'
import { buildInkPavilionRouteOverview } from '../scripts/generateInkPavilionRouteOverview.mjs'
import snapshot from '../src/data/ink-pavilion/route-overview-v1.json' with { type: 'json' }
import { inkPavilion } from '../src/lib/inkPavilion.ts'
import {
  getInkPavilionRouteSummary, INK_PAVILION_ROUTE_SELECTIONS, inkPavilionRoutes, isInkPavilionRouteSelection,
} from '../src/lib/inkPavilionRoutes.ts'

test('墨染めの書閣の指標なしの出現を出現口別に集計する', () => {
  assert.deepEqual(INK_PAVILION_ROUTE_SELECTIONS, ['all', 'B', 'C', 'D'])
  for (const selection of INK_PAVILION_ROUTE_SELECTIONS) assert.ok(isInkPavilionRouteSelection(selection))
  for (const value of ['A', 'E', undefined, null, 1]) assert.ok(!isInkPavilionRouteSelection(value))
  assert.deepEqual(getInkPavilionRouteSummary('all'), { routeCount: 6, spawnCount: 39 })
  assert.deepEqual(getInkPavilionRouteSummary('B'), { routeCount: 3, spawnCount: 9 })
  assert.deepEqual(getInkPavilionRouteSummary('C'), { routeCount: 2, spawnCount: 4 })
  assert.deepEqual(getInkPavilionRouteSummary('D'), { routeCount: 1, spawnCount: 26 })
  assert.equal(getInkPavilionRouteSummary('all').spawnCount, inkPavilion.map.spawnCount)
  assert.equal(snapshot.version, 1)
  assert.equal(snapshot.source.revision, inkPavilion.source.revision)
  assert.deepEqual(snapshot.source.file, inkPavilion.source.files[0])
})

test('経由点の接続を画面座標で保持し、Cの転送を通常の接続から分ける', () => {
  const { grid, tiles } = inkPavilion.detail
  const tileKey = ({ row, col }: { row: number; col: number }) => tiles[grid[row][col]].tileKey
  for (const group of inkPavilionRoutes) {
    assert.equal(tileKey(group.position), group.entrance === 'C' ? 'tile_flystart' : 'tile_start')
    const keys = group.links.map(link => JSON.stringify(link))
    assert.equal(new Set(keys).size, group.links.length)
    assert.ok(group.links.every(({ from, to }) => tileKey(from) && tileKey(to) && JSON.stringify(from) !== JSON.stringify(to)))
    assert.ok(group.links.some(({ from }) => JSON.stringify(from) === JSON.stringify(group.position)))
    if (group.entrance === 'C') {
      assert.equal(group.transfers.length, 1)
      assert.equal(tileKey(group.transfers[0].from), 'tile_telin')
      assert.equal(tileKey(group.transfers[0].to), 'tile_telout')
      assert.ok(!keys.includes(JSON.stringify(group.transfers[0])))
    } else assert.deepEqual(group.transfers, [])
  }
})

test('同じ経由点の接続をまとめ、待機・非表示中の座標と条件付き出現を集計から外す', () => {
  const tiles = ['tile_flystart', 'tile_telin', 'tile_telout', 'tile_end', 'tile_forbidden'].map(tileKey => ({ tileKey }))
  const entrance = { row: 1, col: 0 }
  const transferIn = { row: 1, col: 1 }
  const transferOut = { row: 0, col: 0 }
  const end = { row: 0, col: 1 }
  const makeRoute = (time: number) => ({ startPosition: entrance, endPosition: end, checkpoints: [
    { type: 'MOVE', position: transferIn },
    { type: 'DISAPPEAR' },
    { type: 'WAIT_FOR_SECONDS', time, position: { row: 99, col: 99 } },
    { type: 'APPEAR_AT_POS', position: transferOut },
  ] })
  const action = (routeIndex: number, count: number, hiddenGroup?: string) => ({
    actionType: 'SPAWN', routeIndex, count, managedByScheduler: true, hiddenGroup,
  })
  const level = {
    mapData: { map: [[0, 1, 4], [2, 3, 4]], tiles },
    routes: [makeRoute(5), makeRoute(15)],
    waves: [{ fragments: [{ actions: [action(0, 1), action(1, 2), action(20, 10, 'conditional')] }] }],
  }
  assert.deepEqual(buildInkPavilionRouteOverview(level).groups, [{
    entrance: 'A', position: { row: 0, col: 0 }, routeCount: 1, spawnCount: 3,
    links: [
      { from: { row: 0, col: 0 }, to: { row: 0, col: 1 } },
      { from: { row: 1, col: 0 }, to: { row: 1, col: 1 } },
    ],
    transfers: [{ from: { row: 0, col: 1 }, to: { row: 1, col: 0 } }],
  }])
})
