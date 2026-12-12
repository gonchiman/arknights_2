import snapshot from '../data/ink-pavilion/enemy-classes-v1.json' with { type: 'json' }
import { ENEMY_LEVEL_TYPES, type EnemyLevelType } from '../types/enemy.ts'

export const INK_PAVILION_ENEMY_CLASS_VERSION = 1 as const

const levels: Readonly<Partial<Record<string, string>>> = snapshot.levels

export function getInkPavilionEnemyClass(enemyId: string): EnemyLevelType {
  const value = levels[enemyId]
  return ENEMY_LEVEL_TYPES.find(level => level === value) ?? 'UNKNOWN'
}
