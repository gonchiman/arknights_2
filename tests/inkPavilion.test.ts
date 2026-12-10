import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { inkPavilion } from '../src/lib/inkPavilion.ts'
import { getMapEntrances } from '../src/lib/mapWaves.ts'

const snapshotUrl = new URL('../src/data/ink-pavilion/v1.json', import.meta.url)

test('v1 preserves the reviewed Japanese baseline separately from triggered and criterion-only enemies', () => {
  assert.equal(inkPavilion.version, 1)
  assert.equal(inkPavilion.map.name, '墨染めの書閣')
  assert.equal(inkPavilion.index.maps[0], inkPavilion.map)
  assert.equal(inkPavilion.map.spawnCount, 39)
  assert.equal(inkPavilion.detail.enemies.length, 5)
  assert.deepEqual(inkPavilion.detail.enemies.map(row => row.count), [12, 10, 9, 4, 4])
  assert.deepEqual(inkPavilion.conditionalEnemies.map(row => row.name), ['餉事', '操戈', '旺財'])
  const defaultIds = new Set(inkPavilion.detail.enemies.map(row => row.id))
  assert.ok(inkPavilion.conditionalEnemies.every(row => !defaultIds.has(row.id)))
  const staged = inkPavilion.index.enemies
  assert.equal(staged.enemy_10167_tjgsfj_2.resistance, 50)
  assert.equal(staged.enemy_10167_tjgsfj_2.hp, 10000)
  assert.equal(staged.enemy_10168_tjgly.hp, 29000)
  assert.equal(staged.enemy_1123_spsbr_2.name, '真面目な「クヒツム」')
})

test('terrain preserves all 96 classifications and 16 reviewed character cells in display coordinates', () => {
  const { grid, tiles } = inkPavilion.detail
  assert.equal(grid.length, 8)
  assert.ok(grid.every(row => row.length === 12 && row.every(index => tiles[index])))
  const characters = grid.flatMap((row, ri) => row.flatMap((index, col) => tiles[index].tileKey === 'tile_character' ? [`${ri}-${col}`] : []))
  assert.equal(characters.length, 16)
  assert.deepEqual(Object.keys(inkPavilion.tileMarks).sort(), characters.sort())
  assert.equal(inkPavilion.tileMarks['1-1'], '財')
  assert.equal(inkPavilion.tileMarks['5-1'], '山')
  assert.equal(inkPavilion.tileMarks['6-1'], '財')
  assert.equal(Object.values(inkPavilion.tileMarks).filter(label => label === '字').length, 13)
  assert.equal(tiles[grid[2][1]].tileKey, 'tile_telout')
  assert.equal(tiles[grid[5][11]].tileKey, 'tile_telin')
  assert.equal(grid.flat().filter(index => tiles[index].tileKey === 'tile_hole').length, 3)
  assert.equal(getMapEntrances(inkPavilion.detail).length, 4)
})

test('the immutable analytical snapshot retains provenance without raw level or gameplay schedules', async () => {
  const snapshot = JSON.parse(await readFile(snapshotUrl, 'utf8'))
  assert.match(snapshot.source.revision, /^[a-f0-9]{40}$/)
  assert.equal(snapshot.source.files.length, 3)
  assert.ok(snapshot.source.files.every((file: { sha256: string }) => /^[a-f0-9]{64}$/.test(file.sha256)))
  assert.equal(snapshot.scope.criteria, 'none')
  assert.equal(snapshot.scope.dynamicSpawnsIncluded, false)
  assert.equal(snapshot.scope.aggregateDataset, false)
  for (const field of ['waves', 'routes', 'branches', 'enemyDbRefs', 'predefines', 'runes', 'optionalRunes', 'skills']) {
    assert.ok(!Object.hasOwn(snapshot, field), field)
    assert.ok(!Object.hasOwn(inkPavilion.detail, field), field)
  }
  assert.deepEqual(snapshot.change.changed, [])
  assert.deepEqual(snapshot.change.removed, [])
  assert.equal(snapshot.change.added.length, 8)
})
