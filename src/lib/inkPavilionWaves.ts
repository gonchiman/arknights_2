import snapshot from '../data/ink-pavilion/wave-counts-v1.json' with { type: 'json' }

export const INK_PAVILION_WAVE_DATA_VERSION = 1 as const

interface InkPavilionWaveFragment {
  readonly waveNumber: number
  readonly fragmentNumber: number
  readonly spawnCount: number
  readonly enemies: readonly { readonly id: string; readonly count: number }[]
}

export const inkPavilionWaveFragments: readonly InkPavilionWaveFragment[] = snapshot.fragments
