import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { openGraphExport, readGraphExportDraft, type GraphExportStandardizedDocument } from '../lib/graphExportDraft'
import { NORMAL_ELITE_STANDARDIZED_ITEM } from '../lib/navigation'
import { buildStandardizedRows, STANDARDIZED_STATS_VERSION } from '../lib/normalEliteStandardized'
import { NORMAL_ELITE_AGGREGATION_VERSION } from '../lib/normalEliteStats'
import { NORMAL_ELITE_UNITS } from '../lib/normalEliteStatsTable'
import { AnalysisTabPanel } from './AnalysisTabs'
import { ENEMY_AGGREGATION_SCOPE_LABELS } from './EnemyAggregationScopeSelector'
import { NORMAL_ELITE_ADDRESS, NormalEliteSettings, useNormalEliteComparison } from './NormalEliteSettings'
import { NormalEliteStandardizedChart, NormalEliteStandardizedLegend } from './NormalEliteStandardizedChart'
import {
  NormalEliteStandardizedTable, standardizedCounts, STANDARDIZED_DIFFERENCE, STANDARDIZED_ZERO,
} from './NormalEliteStandardizedTable'
import { OpenImageOutputButton } from './OutputImageSaveButton'
import { PageLayout, PageOutputTabs } from './PageLayout'
import { PageViewSwitch, viewLabel } from './PageViewSwitch'

const VIEWS = [['chart', 'グラフ'], ['table', 'テーブル']] as const
const STATISTICS = [['mean', '平均値'], ['median', '中央値']] as const
type Selection = GraphExportStandardizedDocument['selection'] & { settingsOpen: boolean }

function restoredSelection(id?: string): Selection | undefined {
  const draft = id ? readGraphExportDraft(id) : null
  if (draft?.document.kind === 'normal-elite-standardized' && draft.returnView.tab === 'normal-elite-standardized') {
    return { ...draft.document.selection, settingsOpen: draft.returnView.settingsOpen }
  }
}

export default function NormalEliteStandardizedPage({ exportReturn }: { exportReturn?: string }) {
  const [initial] = useState(() => restoredSelection(exportReturn))
  const [selection, setSelection] = useState<Selection>(initial ?? {
    scope: 'main', unit: 'SPAWNS', mode: 'chart', statistic: 'mean', settingsOpen: false,
  })
  const { scope, unit, mode, statistic, settingsOpen } = selection
  const { stats, status, disabled } = useNormalEliteComparison(selection)
  const rows = useMemo(() => stats ? buildStandardizedRows(stats, statistic) : [], [stats, statistic])
  const tabs = { idPrefix: useId(), activeTab: mode }
  const title = '標準化後の' + viewLabel(STATISTICS, statistic)
  const chart = mode === 'chart'
  const [exportFailed, setExportFailed] = useState(false)
  const exportButton = useRef<HTMLButtonElement>(null)
  const restoreFocus = useRef(!!initial)
  useEffect(() => {
    if (restoreFocus.current && exportButton.current) {
      exportButton.current.focus({ preventScroll: true })
      restoreFocus.current = false
    }
  }, [stats, status])

  function change(next: Partial<Selection>) {
    setSelection(current => ({ ...current, ...next }))
    setExportFailed(false)
  }

  function openOutput() {
    if (status || !rows.length) return
    setExportFailed(false)
    const aggregationVersion = NORMAL_ELITE_AGGREGATION_VERSION
    const tab = 'normal-elite-standardized'
    try {
      openGraphExport({
        sourceLab: 'physical-arts',
        returnView: { tab, aggregationVersion, settingsOpen },
        document: {
          kind: tab, title: '通常敵・エリート　' + title, aggregationVersion, analysisVersion: STANDARDIZED_STATS_VERSION,
          selection: { scope, unit, mode, statistic }, rows,
          conditions: [ENEMY_AGGREGATION_SCOPE_LABELS[scope], viewLabel(NORMAL_ELITE_UNITS, unit)],
        },
      })
    } catch {
      setExportFailed(true)
    }
  }

  return <PageLayout page="normal-elite-standardized" addressParents={NORMAL_ELITE_ADDRESS} className="normal-elite-stats"
    settings={<NormalEliteSettings title={NORMAL_ELITE_STANDARDIZED_ITEM.label} version={STANDARDIZED_STATS_VERSION}
      selection={selection} change={change} disabled={disabled}>
      <span>代表値</span>
      <PageViewSwitch label="代表値" views={STATISTICS} selected={statistic} onChange={statistic => change({ statistic })} />
    </NormalEliteSettings>}>
    <PageOutputTabs {...tabs} withBand tabs={VIEWS} label="比較結果の表示形式" onChange={mode => change({ mode })}
      actions={!status && <OpenImageOutputButton ref={exportButton} onClick={openOutput}
        label={chart ? 'グラフ出力へ' : '表の画像出力へ'} />} />
    {exportFailed && <p role="alert">比較結果をグラフ出力に引き継げませんでした。</p>}
    {VIEWS.map(([tab]) => <AnalysisTabPanel key={tab} {...tabs} tab={tab}>
      {mode === tab && (status ?? <>
        <div className="normal-elite-heading normal-elite-standardized-heading">
          <h2>{title}</h2>
          {chart ? <NormalEliteStandardizedLegend /> : <span>{STANDARDIZED_DIFFERENCE}</span>}
        </div>
        {chart ? <NormalEliteStandardizedChart rows={rows} /> : <NormalEliteStandardizedTable rows={rows} title={title} />}
        <div className="normal-elite-counts" role="status">
          {standardizedCounts(rows, unit).map(({ label, count }) => <span key={label}><strong>{label}</strong>　{count}</span>)}
          {chart && <span>{STANDARDIZED_ZERO}</span>}
        </div>
      </>)}
    </AnalysisTabPanel>)}
  </PageLayout>
}
