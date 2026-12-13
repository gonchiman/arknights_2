import { useState, type ComponentProps } from 'react'
import type { OperatorWikiHomeDashboardData } from '../lib/operatorWikiHomeDashboard'
import { ComparisonTableImageDialog, type ComparisonTableImageSnapshot } from './ComparisonTableImageDialog'
import {
  DamageCalculatorThreeAttributeChartImageDialog as ChartImageDialog,
  type DamageCalculatorThreeAttributeChartImageSnapshot as ChartImageSnapshot,
} from './DamageCalculatorThreeAttributeChartImageDialog'
import {
  OPERATOR_WIKI_HOME_DAILY_TABLE_LABEL, OPERATOR_WIKI_HOME_METRICS, OPERATOR_WIKI_HOME_RANKING_LABEL, OPERATOR_WIKI_HOME_TITLE,
  OperatorWikiHomeDashboard, OperatorWikiHomeDailyTable, OperatorWikiHomeRankingTables, OperatorWikiHomeTrendPlot,
  type OperatorWikiHomeMetric,
} from './OperatorWikiHomeDashboard'
import { OutputImageSaveButton } from './OutputImageSaveButton'

const LOCATION = ['ホーム', OPERATOR_WIKI_HOME_TITLE] as const
const OUTPUT = { width: 1920, aspect: { preset: '16:9', width: '16', height: '9' } }
const PLOT_HEADING_HEIGHT = 24

type Image = { parentLocation: readonly string[] } & (
  | { kind: 'chart'; snapshot: ChartImageSnapshot }
  | { kind: 'table' | 'ranking'; snapshot: ComparisonTableImageSnapshot }
)

function createImage(kind: Image['kind'], data: OperatorWikiHomeDashboardData, metric: OperatorWikiHomeMetric): Image {
  const { days, latestDate } = data
  const period = `${days[0]?.date ?? latestDate}〜${latestDate}`
  const conditions = ['全オペレーター', `${period}（JST）`]
  if (kind === 'table') return {
    kind, parentLocation: [...LOCATION, OPERATOR_WIKI_HOME_DAILY_TABLE_LABEL], snapshot: {
      title: `${OPERATOR_WIKI_HOME_TITLE}表`,
      conditions,
      defaultOutput: OUTPUT,
      table: <OperatorWikiHomeDailyTable days={days} forImage />,
    },
  }
  const { label, unit } = OPERATOR_WIKI_HOME_METRICS[metric]
  const metricLocation = [...LOCATION, label]
  if (kind === 'ranking') return {
    kind, parentLocation: [...metricLocation, OPERATOR_WIKI_HOME_RANKING_LABEL], snapshot: {
      title: `オペレーターWiki ${label}の${OPERATOR_WIKI_HOME_RANKING_LABEL}`,
      conditions,
      defaultOutput: OUTPUT,
      table: <OperatorWikiHomeRankingTables data={data} metric={metric} forImage />,
    },
  }
  return {
    kind, parentLocation: metricLocation, snapshot: {
      title: `オペレーターWiki 日別${label}の推移`,
      conditions,
      filenameParts: conditions,
      defaultAspect: OUTPUT.aspect,
      outputWidth: OUTPUT.width,
      axisTitle: '日付（JST）',
      naturalChartHeight: 260,
      legend: null,
      chart: ({ width, height }) => <div style={{ lineHeight: 0 }}>
        <strong style={{ display: 'block', lineHeight: `${PLOT_HEADING_HEIGHT}px`, fontSize: 12 }}>
          {label}（{unit}）
        </strong>
        <OperatorWikiHomeTrendPlot days={days} metric={metric} width={width} height={height - PLOT_HEADING_HEIGHT} forImage />
      </div>,
    },
  }
}

export function OperatorWikiHomeDashboardWithExports({ data, ...props }: Omit<ComponentProps<
  typeof OperatorWikiHomeDashboard
>, 'actions' | 'tableActions' | 'rankingActions' | 'metric' | 'onMetricChange'>) {
  const [metric, setMetric] = useState<OperatorWikiHomeMetric>('views')
  const [image, setImage] = useState<Image | null>(null)
  const canExportChart = data?.days.some(day => day[metric] !== null)
  const canExportTable = data?.days.some(day => day.views !== null || day.comments !== null)
  const canExportRanking = data && (data[metric].ranking.length > 0 || data.weekly[metric].ranking.length > 0)
  const close = () => setImage(null)

  return <>
    <OperatorWikiHomeDashboard {...props} data={data} metric={metric} onMetricChange={setMetric}
      actions={data && canExportChart && <OutputImageSaveButton onClick={() => setImage(createImage('chart', data, metric))} />}
      tableActions={data && canExportTable && <OutputImageSaveButton onClick={() => setImage(createImage('table', data, metric))} />}
      rankingActions={data && canExportRanking && <OutputImageSaveButton onClick={() => setImage(createImage('ranking', data, metric))} />} />
    {image?.kind === 'chart' && <ChartImageDialog snapshot={image.snapshot}
      parentLocation={image.parentLocation} helpMode="none" onClose={close} />}
    {image && image.kind !== 'chart' && <ComparisonTableImageDialog snapshot={image.snapshot}
      parentLocation={image.parentLocation} helpMode="none" onClose={close} />}
  </>
}
