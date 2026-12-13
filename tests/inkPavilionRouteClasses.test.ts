import assert from 'node:assert/strict'
import test from 'node:test'
import { aggregateConnectionTraffic } from '../scripts/generateInkPavilionConnectionTraffic.mjs'
import { aggregateInkPavilionRouteClassTraffic } from '../scripts/generateInkPavilionRouteClasses.mjs'
import { aggregateGroundTraffic } from '../scripts/generateInkPavilionRouteTraffic.mjs'
import snapshot from '../src/data/ink-pavilion/route-classes-v1.json' with { type: 'json' }
import { getInkPavilionRouteClassComposition, INK_PAVILION_ROUTE_CLASS_VERSION } from '../src/lib/inkPavilionRouteClasses.ts'
import { getInkPavilionRouteData, INK_PAVILION_ROUTE_SECTION_VIEWS } from '../src/lib/inkPavilionRouteSections.ts'
import { getInkPavilionRouteEdgeKey } from '../src/lib/inkPavilionRouteTraffic.ts'

const position = (row: number, col: number) => ({ row, col })
const road = { tileKey: 'tile_road', heightType: 'LOWLAND', passableMask: 'ALL' }

test('墨染めの書閣の敵区分別通過数は出現区間・表示方式・出現口ごとの集計に一致する', () => {
  assert.equal(snapshot.version, INK_PAVILION_ROUTE_CLASS_VERSION)
  for (const [section] of INK_PAVILION_ROUTE_SECTION_VIEWS) {
    const { groundTraffic, connectionTraffic } = getInkPavilionRouteData(section)
    for (const entrance of ['B', 'C', 'D'] as const) {
      for (const routeView of ['connections', 'estimate'] as const) {
        const edges = routeView === 'estimate' && entrance !== 'C' ? groundTraffic[entrance] : connectionTraffic[entrance]
        for (const edge of edges) {
          const counts = getInkPavilionRouteClassComposition(section, routeView, entrance, edge)
          assert.ok(counts)
          assert.equal(counts.normal + counts.elite + counts.boss, edge.max)
          assert.equal(counts.boss, 0)
        }
      }
    }
  }

  const { groundTraffic, connectionTraffic } = getInkPavilionRouteData('2')
  const sharedKeys = new Set(groundTraffic.B.map(getInkPavilionRouteEdgeKey))
  const common = groundTraffic.D.find(edge => sharedKeys.has(getInkPavilionRouteEdgeKey(edge)))
  assert.ok(common)
  assert.deepEqual(getInkPavilionRouteClassComposition('2', 'estimate', 'B', common), { normal: 0, elite: 3, boss: 0 })
  assert.deepEqual(getInkPavilionRouteClassComposition('2', 'estimate', 'D', common), { normal: 2, elite: 8, boss: 0 })
  assert.deepEqual(getInkPavilionRouteClassComposition(undefined, 'estimate', 'D', common), { normal: 12, elite: 14, boss: 0 })

  const flying = connectionTraffic.C.find(edge => edge.max === 4)
  assert.ok(flying)
  assert.deepEqual(getInkPavilionRouteClassComposition('2', 'estimate', 'C', flying), { normal: 0, elite: 4, boss: 0 })
  assert.equal(getInkPavilionRouteClassComposition('1', 'estimate', 'C', flying), undefined)
})

test('方向ごとに同じ集団を一度だけ集計し、ボスを独立に数え、未分類を含む区間は配色しない', () => {
  const forward = { from: position(0, 0), to: position(0, 1) }
  const backward = { from: forward.to, to: forward.from }
  const cohorts = [
    { level: 'NORMAL', count: 2, links: [forward, forward, backward] },
    { level: 'ELITE', count: 3, links: [forward] },
    { level: 'BOSS', count: 1, links: [forward] },
    { level: 'UNKNOWN', count: 4, links: [backward] },
  ]
  const reference = aggregateConnectionTraffic(cohorts)
  assert.deepEqual(aggregateInkPavilionRouteClassTraffic(cohorts, aggregateConnectionTraffic, reference), {
    [getInkPavilionRouteEdgeKey(forward)]: { normal: 2, elite: 3, boss: 1 },
  })
  assert.throws(() => aggregateInkPavilionRouteClassTraffic(cohorts.slice(0, 3), aggregateConnectionTraffic, reference),
    /disagree with published traffic/)
})

test('最短経路に分岐する地上区間では構成比を確定せず、分岐前の共通区間には構成比を持つ', () => {
  const geometry = {
    grid: [
      [1, 0, 0, 0, 0, 0, 1],
      [0, 0, 1, 1, 1, 0, 0],
      [1, 0, 0, 0, 0, 0, 1],
    ],
    tiles: [road, { ...road, passableMask: 'FLY_ONLY' }],
  }
  const fork = { from: position(1, 0), to: position(1, 6) }
  const firstStep = { from: fork.from, to: position(1, 1) }
  const upper = { from: firstStep.to, to: position(0, 1) }
  const cohorts = [
    { level: 'ELITE', count: 3, links: [fork] },
    { level: 'NORMAL', count: 2, links: [firstStep, upper] },
  ]
  const aggregate = (subset: typeof cohorts) => aggregateGroundTraffic(geometry, subset)
  const reference = aggregate(cohorts)
  assert.ok(reference.some(edge => getInkPavilionRouteEdgeKey(edge) === getInkPavilionRouteEdgeKey(upper) && edge.min === 2 && edge.max === 5))
  const counts = aggregateInkPavilionRouteClassTraffic(cohorts, aggregate, reference)
  assert.deepEqual(counts[getInkPavilionRouteEdgeKey(firstStep)], { normal: 2, elite: 3, boss: 0 })
  assert.equal(counts[getInkPavilionRouteEdgeKey(upper)], undefined)
})
