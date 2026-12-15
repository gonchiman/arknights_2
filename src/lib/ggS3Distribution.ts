/** 仮想連戦の固定条件と集計値。scripts/ggS3Distribution.mjs で再計算する。 */
export const GG_S3_V1 = {
  version: 'v1',
  enemyVersion: 'v12',
  seed: 20261215,
  trials: 200_000,
  duration: 30,
  enemyCount: 272,
  spawns: 11_409,
  scales: [20, 35, 50, 65, 80, 95, 110],
  counts: [3_455_721, 2_990_496, 2_267_963, 1_507_117, 832_958, 451_194, 990_011],
  explosions: 1_188_607,
  kills: 1_033_007,
} as const

export const GG_S3_DISTRIBUTION_TITLE = '通常弾の倍率分布'
export interface GgS3DistributionBin {
  scale: number
  hits: number
  share: number
}

export function buildGgS3Distribution() {
  const { counts, scales, trials, duration, enemyCount, spawns, version, enemyVersion } = GG_S3_V1
  const total = counts.reduce((sum, count) => sum + count, 0)
  const mean = counts.reduce((sum, count, i) => sum + scales[i] * count, 0) / total
  const bins: GgS3DistributionBin[] = counts.map((count, i) => ({
    scale: scales[i], hits: count / trials, share: 100 * count / total,
  }))
  const table = {
    columns: [
      { label: '攻撃倍率', numeric: true },
      { label: '通常弾数／発動1回', numeric: true },
      { label: '構成比', numeric: true },
    ],
    rows: bins.map(({ scale, hits, share }) => [
      `${scale}%`, `${hits.toFixed(2)}発`, `${share.toFixed(1)}%`,
    ]),
  }
  const scope = 'メインストーリー'
  const weight = '出現回数'
  const enemies = `${enemyCount}種類　延べ${spawns.toLocaleString('ja-JP')}体`
  const trial = `特化3・${duration}秒 × ${trials.toLocaleString('ja-JP')}回`
  return {
    table, bins, scope, weight, enemies, trial,
    meanScale: `${mean.toFixed(1)}%`,
    hitsPerSkill: `${(total / trials).toFixed(2)}発`,
    population: `${scope}　${enemies}`,
    sampling: `${weight}で重み付け`,
    battle: `仮想連戦　${trial}`,
    versions: `試算${version}　敵集計${enemyVersion}`,
  }
}
