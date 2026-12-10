import snapshot from '../data/ink-pavilion/v1.json' with { type: 'json' }
import type { MapDetail, MapEnemyBase, MapIndex, MapSummary } from '../types/map.ts'

export interface InkPavilionConditionalEnemy {
  readonly id: string
  readonly name: string
  readonly condition: string
}

export interface InkPavilionData {
  readonly version: number
  readonly sourceRevision: string
  readonly ruleVersion: string
  readonly source: typeof snapshot.source
  readonly scope: typeof snapshot.scope
  readonly change: typeof snapshot.change
  readonly map: MapSummary
  readonly detail: MapDetail
  readonly index: MapIndex
  /** Zero-based, top-to-bottom grid coordinates: `${row}-${col}`. */
  readonly tileMarks: Readonly<Record<string, string>>
  readonly conditionalEnemies: readonly InkPavilionConditionalEnemy[]
}

const stage = snapshot.stage
const map: MapSummary = {
  levelId: stage.levelId,
  stageId: stage.id,
  code: 'CC#5',
  name: stage.name,
  zoneId: 'crisis_v2_season_5_1',
  zoneName: '危機契約#5「澄墨」',
  zoneType: 'CRISIS',
  status: 'supported',
  spawnCount: snapshot.defaultEnemies.reduce((total, enemy) => total + enemy.count, 0),
  enemyIds: snapshot.defaultEnemies.map(enemy => enemy.id),
  reasons: [],
  detailFile: null,
}
const detail: MapDetail = {
  levelId: stage.levelId,
  grid: snapshot.geometry.grid,
  tiles: snapshot.geometry.tiles,
  life: stage.life,
  initialCost: stage.initialCost,
  deployLimit: stage.deployLimit,
  enemies: snapshot.defaultEnemies.map(({ id, count }) => ({ id, count })),
}
const enemies: Record<string, MapEnemyBase> = Object.fromEntries(
  [...snapshot.defaultEnemies, ...snapshot.conditionalEnemies].map(({ id, name, hp, attack, defense, resistance }) => [
    id, { name, hp, attack, defense, resistance },
  ]),
)

/** Isolated, versioned analytical facts. These stats include stage overrides, not general enemy base values. */
export const inkPavilion: InkPavilionData = {
  version: snapshot.version,
  sourceRevision: snapshot.source.revision,
  ruleVersion: snapshot.ruleVersion,
  source: snapshot.source,
  scope: snapshot.scope,
  change: snapshot.change,
  map,
  detail,
  index: { schemaVersion: 1, generatedAt: `${snapshot.publishedAt}T00:00:00Z`, sourceGeneratedAt: null, maps: [map], enemies },
  tileMarks: snapshot.tileMarks,
  conditionalEnemies: snapshot.conditionalEnemies.map(({ id, name, condition }) => ({ id, name, condition })),
}
