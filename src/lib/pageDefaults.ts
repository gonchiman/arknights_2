import { isBubbleSelection, type BubbleData, type BubbleSelection } from './normalEliteBubbles.ts'
import { isConversionSelection, type ConversionEnemy, type ConversionSelection } from './normalEliteConversion.ts'
import { PROFESSION_ORDER, type ProfessionId } from './operatorFilters.ts'

export interface PageDefaults {
  bubbles: Pick<Required<BubbleSelection>, 'groups' | 'limit' | 'focus'>
  conversion: Pick<ConversionSelection, 'resistance' | 'mode'> & { enemies: ConversionEnemy[] }
  'operator-sd': {
    query: string
    profession: ProfessionId | 'ALL'
    rarity: number | 'ALL'
    operatorId: string
  }
}

const TARGETS = ['bubbles', 'conversion', 'operator-sd'] as const

export function isPageDefaultsTarget(value: unknown): value is keyof PageDefaults {
  return TARGETS.some(page => page === value)
}

function hasKeys(value: unknown, keys: readonly string[]): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
    && Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key))
}

export function isPageDefaults(value: unknown, data: BubbleData): value is PageDefaults {
  if (!hasKeys(value, TARGETS)) return false
  const { bubbles, conversion, 'operator-sd': sd } = value
  if (!hasKeys(sd, ['query', 'profession', 'rarity', 'operatorId'])
    || typeof sd.query !== 'string' || /[\r\n]/.test(sd.query)
    || (sd.profession !== 'ALL' && !PROFESSION_ORDER.some(key => key === sd.profession))
    || (sd.rarity !== 'ALL' && !(typeof sd.rarity === 'number' && Number.isInteger(sd.rarity) && sd.rarity >= 1 && sd.rarity <= 6))
    || typeof sd.operatorId !== 'string' || !/^char_\d+_[a-zA-Z0-9_]+$/.test(sd.operatorId)) return false
  if (!hasKeys(bubbles, ['groups', 'limit', 'focus']) || !Array.isArray(bubbles.groups)
    || (bubbles.focus !== null && !hasKeys(bubbles.focus, ['defense', 'resistance']))
    || !isBubbleSelection(bubbles, data)) return false
  if (!hasKeys(conversion, ['enemies', 'resistance', 'mode'])) return false
  const { enemies, resistance, mode } = conversion
  return Array.isArray(enemies) && typeof enemies[0] === 'string' && isConversionSelection({
    scope: 'main', unit: 'SPAWNS', enemy: enemies.length === 1 ? enemies[0] : enemies, resistance, mode,
  })
}
