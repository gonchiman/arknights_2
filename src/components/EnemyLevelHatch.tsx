import type { EnemyLevelType } from '../types/enemy'

/** Keep the pattern in the same SVG as its points, including in exported charts. */
export function EnemyLevelHatch({ chartId }: { chartId: string }) {
  return <defs>
    <pattern id={`${chartId}-unknown`} width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <rect width="4" height="4" fill="var(--surface)" />
      <rect width="2" height="4" fill="var(--enemy-level-unknown)" />
    </pattern>
  </defs>
}

export function unknownLevelFill(level: EnemyLevelType, chartId: string) {
  return level === 'UNKNOWN' ? `url(#${chartId}-unknown)` : undefined
}
