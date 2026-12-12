import assert from 'node:assert/strict'
import test from 'node:test'
import snapshot from '../src/data/ink-pavilion/route-sections-v1.json' with { type: 'json' }
import overview from '../src/data/ink-pavilion/route-overview-v1.json' with { type: 'json' }
import waves from '../src/data/ink-pavilion/wave-counts-v1.json' with { type: 'json' }
import groundTraffic from '../src/data/ink-pavilion/route-traffic-v1.json' with { type: 'json' }
import connectionTraffic from '../src/data/ink-pavilion/route-traffic-v2.json' with { type: 'json' }

type Edge = typeof snapshot.sections[number]['groundTraffic']['B'][number]
const edgeKey = ({ from, to }: Pick<Edge, 'from' | 'to'>) => from.row + ':' + from.col + '>' + to.row + ':' + to.col

test('区間の始点ごとに通常出現と経路数を数え、公開済みの出現数と一致する', () => {
  assert.equal(snapshot.version, 1)
  assert.deepEqual(snapshot.source, overview.source)
  assert.deepEqual(snapshot.sections.map(({ waveNumber, fragmentNumber, groups }) => ({
    waveNumber, fragmentNumber, spawnCount: groups.reduce((total, group) => total + group.spawnCount, 0),
  })), waves.fragments.map(({ waveNumber, fragmentNumber, spawnCount }) => ({ waveNumber, fragmentNumber, spawnCount })))

  assert.deepEqual(snapshot.sections.map(({ groups }) =>
    groups.map(({ entrance, routeCount, spawnCount }) => [entrance, routeCount, spawnCount])), [
    [['B', 3, 3], ['D', 1, 11]],
    [['B', 3, 3], ['C', 2, 4], ['D', 1, 10]],
    [['B', 3, 3], ['D', 1, 5]],
  ])
  for (const { groups, connectionTraffic: connections } of snapshot.sections) {
    const flying = groups.find(group => group.entrance === 'C')
    assert.equal(flying !== undefined, connections.C.length > 0)
    if (flying) {
      assert.ok(flying.transfers.length > 0)
      for (const transfer of flying.transfers) assert.ok(!connections.C.some(link => edgeKey(link) === edgeKey(transfer)))
    }
  }
})

test('区間ごとの通過数を足すと公開済みの全区間の集計と一致する', () => {
  const entrances = Object.keys(connectionTraffic.groups) as (keyof typeof connectionTraffic.groups)[]
  for (const entrance of entrances) {
    const connections = snapshot.sections.map(section => section.connectionTraffic[entrance])
    assert.deepEqual(totalTraffic(connections), sortedTraffic(connectionTraffic.groups[entrance]))
    if (entrance === 'C') continue
    const estimates = snapshot.sections.map(section => section.groundTraffic[entrance])
    assert.deepEqual(totalTraffic(estimates), sortedTraffic(groundTraffic.groups[entrance]))
  }
})

test('B・Dの共通終端の通過数は、区間順に14体、13体、8体', () => {
  const groundD = new Set(groundTraffic.groups.D.map(edgeKey))
  const shared = groundTraffic.groups.B.map(edgeKey).filter(key => groundD.has(key))
  assert.equal(shared.length, 1)
  assert.deepEqual(snapshot.sections.map(section => {
    const sum = totalTraffic([section.groundTraffic.B, section.groundTraffic.D])
    return sum.find(([key]) => key === shared[0])?.[1]
  }), [{ min: 14, max: 14 }, { min: 13, max: 13 }, { min: 8, max: 8 }])
  for (const section of snapshot.sections) {
    for (const entrance of ['B', 'D'] as const) {
      assert.equal(section.groundEstimates[entrance].unresolvedCount, 0)
      assert.deepEqual(section.groundEstimates[entrance].links.map(edgeKey), section.groundTraffic[entrance].map(edgeKey))
    }
  }
})

function sortedTraffic(edges: readonly Edge[]) {
  return totalTraffic([edges])
}

function totalTraffic(groups: readonly (readonly Edge[])[]) {
  const totals = new Map<string, { min: number; max: number }>()
  for (const edges of groups) {
    for (const edge of edges) {
      const key = edgeKey(edge)
      const total = totals.get(key) ?? { min: 0, max: 0 }
      total.min += edge.min
      total.max += edge.max
      totals.set(key, total)
    }
  }
  return [...totals].sort(([a], [b]) => a.localeCompare(b))
}
