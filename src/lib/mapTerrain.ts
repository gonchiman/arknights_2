import type { MapTile } from '../types/map.ts'

export const TILE_LABELS = {
  ground: '地上',
  high: '高台',
  'ground-no-deploy': '配置不可・地上通行可',
  'fly-only': '配置不可・飛行のみ',
  blocked: '配置不可',
  start: '出現口',
  'flying-start': '飛行出現口',
  end: '防衛地点',
  hole: '穴',
  'transfer-in': '転送入口',
  'transfer-out': '転送出口',
  fence: '柵',
  special: '特殊マス',
}

export type TileKind = keyof typeof TILE_LABELS

export const TERRAIN_SYMBOLS: Partial<Record<TileKind, string>> = {
  'ground-no-deploy': '×',
  'flying-start': '飛',
  'transfer-in': '転入',
  'transfer-out': '転出',
  fence: '柵',
  special: '◇',
}

const detailedKinds = new Map<string, TileKind>([
  ['tile_telin', 'transfer-in'],
  ['tile_telout', 'transfer-out'],
  ['tile_fence_bound', 'fence'],
  ['tile_flystart', 'flying-start'],
])

function blockedTileKind(tile: MapTile, showTerrainDetails: boolean): TileKind {
  if (!showTerrainDetails) return 'blocked'
  if (tile.passableMask === 'FLY_ONLY') return 'fly-only'
  if (tile.heightType === 'LOWLAND' && (tile.passableMask === 'ALL' || tile.passableMask === 'WALK_ONLY')) return 'ground-no-deploy'
  return 'blocked'
}

/** Classifies display cells only. The source terrain remains the authority for deployment and enemy movement. */
export function tileKind(tile: MapTile | undefined, showTerrainDetails: boolean, showSpecialDetails = true): TileKind {
  if (!tile) return 'blocked'
  if (showTerrainDetails && showSpecialDetails) {
    const detailedKind = detailedKinds.get(tile.tileKey)
    if (detailedKind) return detailedKind
  }
  if (['tile_start', 'tile_flystart', 'tile_ftstart', 'tile_mpprts_enemy_born'].includes(tile.tileKey)) return 'start'
  if (['tile_end', 'tile_end_cooperate'].includes(tile.tileKey)) return 'end'
  if (tile.tileKey === 'tile_hole') return 'hole'
  if (tile.tileKey === 'tile_forbidden') return blockedTileKind(tile, showTerrainDetails)
  if (!['tile_road', 'tile_floor', 'tile_wall'].includes(tile.tileKey)) return 'special'
  if (tile.buildableType === 'NONE') return blockedTileKind(tile, showTerrainDetails)
  return tile.heightType === 'HIGHLAND' ? 'high' : 'ground'
}

export function isDedicatedEntrance(kind: TileKind | undefined): boolean {
  return kind === 'start' || kind === 'flying-start'
}
