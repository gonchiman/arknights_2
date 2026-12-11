export type FenceTerrainIconKind = 'fence-rim' | 'fence-rails'
export type TerrainIconKind = 'character' | 'flying-start' | 'hole' | 'fence' | FenceTerrainIconKind | 'transfer-in' | 'transfer-out'

const TERRAIN_MARKS = {
  character: <path d="M6 6H26V26H6Z" stroke="#625b4c" strokeWidth="1.5" />,
  'flying-start': <path d="M20.5 4.5H27.5V11.5Z" fill="#fff" stroke="none" />,
  hole: <circle cx="16" cy="16" r="6.4" fill="#393939" stroke="none" />,
  fence: <path d="M8 10V23M16 10V23M24 10V23M7 16.5H25" />,
  'fence-rim': <>
    <path d="M7 3.75H25 M28.25 7V25 M25 28.25H7 M3.75 25V7" strokeWidth="1.15" />
    <path d="M7 2.25V5.25 M16 2.25V5.25 M25 2.25V5.25
      M26.75 7H29.75 M26.75 16H29.75 M26.75 25H29.75
      M7 26.75V29.75 M16 26.75V29.75 M25 26.75V29.75
      M2.25 7H5.25 M2.25 16H5.25 M2.25 25H5.25" strokeWidth="1.55" />
  </>,
  'fence-rails': <path d="M8 3.75H24 M28.25 8V24 M24 28.25H8 M3.75 24V8" strokeWidth="1.3" />,
  'transfer-in': <path d="M7 16H21M16 11L21 16L16 21M26 10V22" />,
  'transfer-out': <path d="M11 16H25M20 11L25 16L20 21M6 10V22" />,
}

/** Terrain marks use local coordinates within a 32 × 32 map tile. */
export function MapTerrainIcon({ kind }: { kind: TerrainIconKind }) {
  return <g data-terrain-icon={kind} aria-hidden="true" fill="none" stroke="#393939"
    strokeWidth="1.8" strokeLinecap="square" strokeLinejoin="miter">
    {TERRAIN_MARKS[kind]}
  </g>
}
