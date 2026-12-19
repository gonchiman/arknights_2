import clips from '../data/operatorSdClips.json' with { type: 'json' }
import { getOperatorSdSource } from './operatorSdSource.ts'

export const SD_MODES = [['still', '静止画'], ['spine', 'Spine'], ['battle', '戦闘'], ['base', '基地']] as const
export type SdMode = typeof SD_MODES[number][0]
export interface SdSegment {
  label: string
  from?: number
  to?: number
}
export interface SdMotion extends SdSegment {
  url: string
  segments?: SdSegment[]
}

interface Recording {
  slug: string
  base?: string
  battle: Record<string, string>
}
const recordings: Record<string, Recording> = clips

// Seconds in the published recordings, not in-game skill timings. Only split
// where the transition can be seen. Keep the complete clip available too.
type ClipIndex = { deploy?: [number, number]; skills?: Record<string, SdSegment[]> }
function attacks(pause: number, resume: number): SdSegment[] {
  return [{ label: '攻撃1', to: pause }, { label: '待機', from: pause, to: resume }, { label: '攻撃2', from: resume }]
}
const segments: Record<string, ClipIndex> = {
  surtr: {
    deploy: [0.73, 1.10],
    skills: {
      S2: attacks(0.94, 1.46),
      S3: attacks(0.88, 1.32),
    },
  },
  'zima-the-ragingwave': {
    deploy: [0.94, 1.31],
    skills: {
      S1: attacks(1.15, 1.68),
      S2: attacks(1.45, 2.11),
      S3: [{ label: '発動', to: 0.76 }, { label: '連続攻撃', from: 0.76, to: 7.36 }, { label: '最終攻撃', from: 7.36 }],
    },
  },
  ash: {
    skills: {
      S2: [{ label: '発動', to: 1.05 }, { label: '攻撃', from: 1.05 }],
      S3: [{ label: '発射', to: 0.83 }, { label: '着弾', from: 0.83 }],
    },
  },
  goldenglow: { deploy: [0.85, 1.46] },
  logos: {
    deploy: [0.72, 1.23],
    skills: { S3: [{ label: '連続攻撃', to: 3.14 }, { label: '終了', from: 3.14 }] },
  },
  kaltsit: { skills: { S3: attacks(1.32, 2.05) } },
  'texas-the-omertosa': {
    skills: { S3: [{ label: '配置', to: 0.58 }, { label: '発動', from: 0.58, to: 1.25 }, { label: '攻撃', from: 1.25 }] },
  },
  wishadel: {
    skills: { S3: [{ label: '待機', to: 1.7 }, { label: '発射', from: 1.7, to: 2.29 }, { label: '着弾', from: 2.29 }] },
  },
  thorns: {
    skills: { S3: [{ label: '攻撃1', to: 1.32 }, { label: '攻撃2', from: 1.32, to: 2.54 }, { label: '攻撃3', from: 2.54 }] },
  },
  w: {
    skills: { S3: [{ label: '設置', to: 1.16 }, { label: '起爆前', from: 1.16, to: 3.86 }, { label: '爆発', from: 3.86 }] },
  },
}

export function getSdMotions(operatorId: string) {
  const source = getOperatorSdSource(operatorId)
  const entry = recordings[operatorId]
  const battle: SdMotion[] = []
  let base: SdMotion | undefined
  if (source?.kind === 'frame') base = { label: '待機', url: source.url }
  if (!source || !entry) return { battle, base }
  const urlFor = (file: string) => 'https://d1q5xojm0kgvi5.cloudfront.net/operators/' + entry.slug + '/videos/sd/normal/' + file + '.mp4'
  if (!base && entry.base) base = { label: '基地', url: urlFor(entry.base) }
  const index = segments[entry.slug]
  for (const [label, file] of Object.entries(entry.battle)) {
    const url = urlFor(file)
    if (label === '通常攻撃' && index?.deploy) {
      const [landed, attack] = index.deploy
      battle.push({ label: '配置', url, to: landed }, { label: '待機', url, from: landed, to: attack },
        { label: '通常攻撃', url, from: attack })
      continue
    }
    battle.push({ label, url, segments: index?.skills?.[label] })
  }
  return { battle, base }
}

export function getSdSegment(motion: SdMotion, index: number): SdSegment {
  return motion.segments?.[index - 1] ?? motion
}

export function currentSdSegment(motion: SdMotion, time: number) {
  return motion.segments?.find(segment => time >= (segment.from ?? 0) && time < (segment.to ?? Infinity))?.label
}
