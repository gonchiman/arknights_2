const INK_PAVILION_APPEARANCE_VERSIONS = ['v1', 'v2', 'v3', 'v4', 'v5', 'v6', 'v7', 'v8', 'v9'] as const

export type InkPavilionAppearanceVersion = typeof INK_PAVILION_APPEARANCE_VERSIONS[number]

export const INK_PAVILION_CURRENT_APPEARANCE_VERSION: InkPavilionAppearanceVersion = 'v9'
export const INK_PAVILION_LEGACY_APPEARANCE_VERSION: InkPavilionAppearanceVersion = 'v4'

export function isInkPavilionAppearanceVersion(value: unknown): value is InkPavilionAppearanceVersion {
  return INK_PAVILION_APPEARANCE_VERSIONS.some(version => version === value)
}
