import { isBubbleSelection, type BubbleData, type BubbleSelection } from './normalEliteBubbles.ts'
import { isConversionSelection, type ConversionEnemy, type ConversionSelection } from './normalEliteConversion.ts'

export interface PageDefaults {
  bubbles: Pick<Required<BubbleSelection>, 'groups' | 'limit' | 'focus'>
  conversion: Pick<ConversionSelection, 'resistance' | 'mode'> & { enemies: ConversionEnemy[] }
}

function hasKeys(value: unknown, keys: string[]): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
    && Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key))
}

export function isPageDefaults(value: unknown, data: BubbleData): value is PageDefaults {
  if (!hasKeys(value, ['bubbles', 'conversion'])) return false
  const { bubbles, conversion } = value
  if (!hasKeys(bubbles, ['groups', 'limit', 'focus']) || !Array.isArray(bubbles.groups)
    || (bubbles.focus !== null && !hasKeys(bubbles.focus, ['defense', 'resistance']))
    || !isBubbleSelection(bubbles, data)) return false
  if (!hasKeys(conversion, ['enemies', 'resistance', 'mode'])) return false
  const { enemies, resistance, mode } = conversion
  return Array.isArray(enemies) && typeof enemies[0] === 'string' && isConversionSelection({
    scope: 'main', unit: 'SPAWNS', enemy: enemies.length === 1 ? enemies[0] : enemies, resistance, mode,
  })
}
