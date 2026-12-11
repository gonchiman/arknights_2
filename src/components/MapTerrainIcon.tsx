export type TerrainIconKind = 'character' | 'flying-start' | 'hole' | 'fence' | 'transfer-in' | 'transfer-out'

const TERRAIN_MARKS = {
  character: <path d="M6 6H26V26H6Z" stroke="#625b4c" strokeWidth="1.5" />,
  'flying-start': <path d="M20.5 4.5H27.5V11.5Z" fill="#fff" stroke="none" />,
  hole: <circle cx="16" cy="16" r="6.4" fill="#393939" stroke="none" />,
  fence: <path d="M8 10V23M16 10V23M24 10V23M7 16.5H25" />,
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
