import { useState, type ComponentProps } from 'react'
import type { OperatorWikiHomeDashboardData } from '../lib/operatorWikiHomeDashboard'
import { ComparisonTableImageDialog, type ComparisonTableImageSnapshot } from './ComparisonTableImageDialog'
import {
  DamageCalculatorThreeAttributeChartImageDialog as ChartImageDialog,
  type DamageCalculatorThreeAttributeChartImageSnapshot as ChartImageSnapshot,
} from './DamageCalculatorThreeAttributeChartImageDialog'
import {
  OPERATOR_WIKI_HOME_DAILY_TABLE_LABEL, OPERATOR_WIKI_HOME_RANKING_LABEL, OPERATOR_WIKI_HOME_TITLE,
  OperatorWikiHomeDashboard, OperatorWikiHomeDailyTable, OperatorWikiHomeRankingTables, OperatorWikiHomeTrendPlot,
} from './OperatorWikiHomeDashboard'
import { OutputImageSaveButton } from './OutputImageSaveButton'

const LOCATION = ['ホーム', OPERATOR_WIKI_HOME_TITLE] as const
const OUTPUT = { width: 1920, aspect: { preset: '16:9', width: '16', height: '9' } }
const PLOTS = [['views', '閲覧数（回）'], ['comments', 'コメント数（件）']] as const
const PLOT_GAP = 16
const PLOT_HEADING_HEIGHT = 24

type Image =
  | { kind: 'chart'; snapshot: ChartImageSnapshot }
  | { kind: 'table' | 'ranking'; snapshot: ComparisonTableImageSnapshot }

function createImage(kind: Image['kind'], data: OperatorWikiHomeDashboardData): Image {
  const { days, latestDate } = data
  const period = `${days[0]?.date ?? latestDate}〜${latestDate}`
  const conditions = ['全オペレーター', `${period}（JST）`]
  if (kind !== 'chart') return {
    kind, snapshot: {
      title: kind === 'ranking' ? `オペレーターWiki ${OPERATOR_WIKI_HOME_RANKING_LABEL}` : `${OPERATOR_WIKI_HOME_TITLE}表`,
      conditions,
      defaultOutput: OUTPUT,
      table: kind === 'ranking' ? <OperatorWikiHomeRankingTables data={data} forImage />
        : <OperatorWikiHomeDailyTable days={days} forImage />,
    },
  }
  return {
    kind, snapshot: {
      title: `${OPERATOR_WIKI_HOME_TITLE}の推移`,
      conditions,
      filenameParts: conditions,
      defaultAspect: OUTPUT.aspect,
      outputWidth: OUTPUT.width,
      axisTitle: '日付（JST）',
      naturalChartHeight: 260,
      legend: null,
      chart: ({ width, height }) => {
        const plotWidth = (width - PLOT_GAP) / PLOTS.length
        const plotHeight = height - PLOT_HEADING_HEIGHT
        return <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: PLOT_GAP }}>
          {PLOTS.map(([metric, label]) => <div key={metric} style={{ lineHeight: 0 }}>
            <strong style={{ display: 'block', lineHeight: `${PLOT_HEADING_HEIGHT}px`, textAlign: 'center', fontSize: 12 }}>
              {label}
            </strong>
            <OperatorWikiHomeTrendPlot days={days} metric={metric} width={plotWidth} height={plotHeight} forImage />
          </div>)}
        </div>
      },
    },
  }
}

export function OperatorWikiHomeDashboardWithExports({ data, ...props }: Omit<ComponentProps<
  typeof OperatorWikiHomeDashboard
>, 'actions' | 'tableActions' | 'rankingActions'>) {
  const [image, setImage] = useState<Image | null>(null)
  const canExport = data?.days.some(day => day.views !== null || day.comments !== null)
  const canExportRanking = data && [data.views, data.comments, data.weekly.views, data.weekly.comments]
    .some(metric => metric.ranking.length > 0)
  const close = () => setImage(null)

  return <>
    <OperatorWikiHomeDashboard {...props} data={data}
      actions={data && canExport && <OutputImageSaveButton onClick={() => setImage(createImage('chart', data))} />}
      tableActions={data && canExport && <OutputImageSaveButton onClick={() => setImage(createImage('table', data))} />}
      rankingActions={data && canExportRanking && <OutputImageSaveButton onClick={() => setImage(createImage('ranking', data))} />} />
    {image?.kind === 'chart' && <ChartImageDialog snapshot={image.snapshot} parentLocation={LOCATION} helpMode="none" onClose={close} />}
    {image && image.kind !== 'chart' && <ComparisonTableImageDialog snapshot={image.snapshot}
      parentLocation={[...LOCATION, image.kind === 'ranking' ? OPERATOR_WIKI_HOME_RANKING_LABEL : OPERATOR_WIKI_HOME_DAILY_TABLE_LABEL]}
      helpMode="none" onClose={close} />}
  </>
}
