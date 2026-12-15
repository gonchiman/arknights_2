import { GG_S3_DISTRIBUTION_TITLE, type GgS3DistributionBin } from '../lib/ggS3Distribution'
import { CategoryGroupedBarChart } from './CategoryGroupedBarChart'

export const GG_S3_SCALE_AXIS = '攻撃倍率'

export function GgS3DistributionChart({ bins, imagePlotSize }: {
  bins: readonly GgS3DistributionBin[]
  imagePlotSize?: { width: number; height: number }
}) {
  return <CategoryGroupedBarChart title={GG_S3_DISTRIBUTION_TITLE}
    metricLabel="構成比" valueAxisLabel="通常弾の構成比（%）" categoryAxisLabel={GG_S3_SCALE_AXIS}
    groups={bins.map(({ scale, share }) => ({
      id: String(scale), label: `${scale}%`,
      bars: [{ id: 'share', label: '通常弾', value: share, color: '#52768a' }],
    }))}
    legend={[]} showValues showTooltips={false} valueTickCount={6}
    formatValue={value => `${Number.isInteger(value) ? value : value.toFixed(1)}%`}
    imagePlotSize={imagePlotSize} minimumGroupWidth={40} minHeight={360} />
}
