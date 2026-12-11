import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { inkPavilion } from '../src/lib/inkPavilion.ts'
import { isDedicatedEntrance, TERRAIN_SYMBOLS, TILE_LABELS, tileKind } from '../src/lib/mapTerrain.ts'
import type { MapDetail, MapTile } from '../src/types/map.ts'

test('墨染めの書閣では柵、転送、飛行出現口を区別し、旧表示は維持する', () => {
  const { tiles } = inkPavilion.detail
  assert.ok(tiles)
  for (const [key, detailedKind, legacyKind, label, symbol] of [
    ['tile_fence_bound', 'fence', 'special', '柵', '柵'],
    ['tile_telin', 'transfer-in', 'special', '転送入口', '転入'],
    ['tile_telout', 'transfer-out', 'special', '転送出口', '転出'],
    ['tile_flystart', 'flying-start', 'start', '飛行出現口', '飛'],
  ] as const) {
    const tile = tiles.find(candidate => candidate.tileKey === key)
    assert.ok(tile, key)
    assert.equal(tileKind(tile, true), detailedKind, key)
    assert.equal(tileKind(tile, false), legacyKind, key)
    assert.equal(TILE_LABELS[detailedKind], label)
    assert.equal(TERRAIN_SYMBOLS[detailedKind], symbol)
  }
  const tile = tiles.find(candidate => candidate.tileKey === 'tile_character')
  assert.ok(tile)
  assert.equal(tileKind(tile, true), 'special')
  assert.equal(TERRAIN_SYMBOLS.special, '◇')
  assert.ok(isDedicatedEntrance('start'))
  assert.ok(isDedicatedEntrance('flying-start'))
  assert.ok(!isDedicatedEntrance('transfer-in'))
  assert.ok(!isDedicatedEntrance(undefined))
})

test('TDの転送マスを識別し、配置可否と通行条件の優先順位を保つ', async () => {
  const event = JSON.parse(await readFile(new URL('../public/data/maps/td-event.json', import.meta.url), 'utf8')) as {
    details: { maps: Record<string, MapDetail> }
  }
  const tiles = event.details.maps['activities/act50side/level_act50side_08'].tiles
  assert.ok(tiles)
  for (const [key, kind] of [['tile_telin', 'transfer-in'], ['tile_telout', 'transfer-out'], ['tile_fence_bound', 'fence']] as const) {
    const tile = tiles.find(candidate => candidate.tileKey === key)
    assert.ok(tile, key)
    assert.equal(tileKind(tile, true), kind)
    assert.equal(tileKind(tile, false), 'special')
  }

  const wall: MapTile = { tileKey: 'tile_wall', heightType: 'HIGHLAND', buildableType: 'RANGED', passableMask: 'FLY_ONLY' }
  assert.equal(tileKind(wall, true), 'high')
  assert.equal(tileKind({ ...wall, buildableType: 'NONE' }, true), 'fly-only')
  const walkOnly: MapTile = { tileKey: 'tile_floor', heightType: 'LOWLAND', buildableType: 'NONE', passableMask: 'WALK_ONLY' }
  assert.equal(tileKind(walkOnly, true), 'ground-no-deploy')
  assert.equal(tileKind(walkOnly, false), 'blocked')
  assert.equal(TERRAIN_SYMBOLS['ground-no-deploy'], '×')
  assert.equal(tileKind({ ...walkOnly, tileKey: 'tile_unknown' }, true), 'special')
  assert.equal(tileKind(undefined, true), 'blocked')
})

test('通行条件のみの表示は特殊マスをまとめ、配置不可の描き分けを維持する', () => {
  const tiles = inkPavilion.detail.tiles
  assert.ok(tiles)
  for (const [key, expected] of [
    ['tile_fence_bound', 'special'],
    ['tile_telin', 'special'],
    ['tile_telout', 'special'],
    ['tile_flystart', 'start'],
  ] as const) {
    const tile = tiles.find(candidate => candidate.tileKey === key)
    assert.ok(tile, key)
    assert.equal(tileKind(tile, true, false), expected)
  }
  const legacyKinds = inkPavilion.detail.grid.flat().map(index => tileKind(tiles[index], false))
  assert.equal(legacyKinds.filter(kind => kind === 'blocked').length, 40)
  const passabilityKinds = inkPavilion.detail.grid.flat().map(index => tileKind(tiles[index], true, false))
  assert.ok(passabilityKinds.includes('ground-no-deploy'))
  assert.ok(passabilityKinds.includes('fly-only'))
  assert.equal(passabilityKinds.filter(kind => kind === 'ground-no-deploy' || kind === 'fly-only' || kind === 'blocked').length, 40)
})
