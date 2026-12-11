import { DAMAGE_THREE_OUTPUT_KIND_LABELS } from './damageCalculatorThreeComparison.ts'
import { isRelativeDamageOutputKind, RELATIVE_DAMAGE_OUTPUT_KINDS, type RelativeDamageOutputKind } from './physicalArtsRelativeDamageMargin.ts'

export type RelativeDamageOutputSelection = 'ALL' | RelativeDamageOutputKind

export const RELATIVE_DAMAGE_OUTPUT_OPTIONS = ['ALL', ...RELATIVE_DAMAGE_OUTPUT_KINDS] as const

export function isRelativeDamageOutputSelection(value: unknown): value is RelativeDamageOutputSelection {
  return value === 'ALL' || isRelativeDamageOutputKind(value)
}

export function getRelativeDamageOutputLabel(value: RelativeDamageOutputSelection): string {
  return value === 'ALL' ? '全出力型' : DAMAGE_THREE_OUTPUT_KIND_LABELS[value]
}
