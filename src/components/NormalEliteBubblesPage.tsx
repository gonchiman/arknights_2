import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { openGraphExport, readGraphExportDraft } from '../lib/graphExportDraft'
import { initialPageDefaults } from '../lib/initialPageDefaults'
import { NORMAL_ELITE_BUBBLES_ITEM } from '../lib/navigation'
import {
  BUBBLE_GROUPS, BUBBLE_LIMITS, BUBBLE_MODES, BUBBLES_VERSION, bubbleGroupLabel, bubbleRangeLabel,
  buildBubbleData, isVisibleBubblePoint, visibleBubbleGroups,
  type BubbleData, type BubblePoint, type BubbleSelection,
} from '../lib/normalEliteBubbles'
import { buildBubbleCorrelations } from '../lib/normalEliteBubbleCorrelation'
import { NORMAL_ELITE_AGGREGATION_VERSION } from '../lib/normalEliteStats'
import { NORMAL_ELITE_UNITS } from '../lib/normalEliteStatsTable'
import type { PageDefaults } from '../lib/pageDefaults'
import { AnalysisTabPanel } from './AnalysisTabs'
import { ENEMY_MAIN_STORY_LABEL } from './EnemyAggregationScopeSelector'
import { BUBBLES_COMPOSITION as CHART, bubblePairLabel, NormalEliteBubbleChart } from './NormalEliteBubbleChart'
import { BubbleCorrelationTables, BUBBLE_CORRELATION_TITLE } from './NormalEliteBubbleCorrelationTable'
import { NORMAL_ELITE_ADDRESS, NormalEliteSettingsFrame, NormalEliteUnitSelector, useNormalEliteScope } from './NormalEliteSettings'
import { OpenImageOutputButton } from './OutputImageSaveButton'
import { PageLayout, PageOutputTabs } from './PageLayout'
import { viewLabel } from './PageViewSwitch'

const PAGE = 'normal-elite-bubbles'
const TITLE = NORMAL_ELITE_BUBBLES_ITEM.label
const TABS = [...BUBBLE_MODES, ['correlation', '相関係数']] as const
type Selection = Required<BubbleSelection> & { correlation: boolean }

function initialSelection(id?: string): Selection {
  const draft = id ? readGraphExportDraft(id) : null
  if (draft?.document.kind === PAGE) {
    const { selection } = draft.document
    return {
      ...selection,
      correlation: !!draft.document.correlations,
      unit: selection.unit ?? 'SPAWNS',
      mode: selection.mode ?? 'split',
      groups: selection.groups ?? BUBBLE_GROUPS.map(([key]) => key),
    }
  }
  return { mode: 'split', unit: 'SPAWNS', correlation: false, ...initialPageDefaults.bubbles }
}

function pairId({ defense, resistance }: Pick<BubblePoint, 'defense' | 'resistance'>) {
  return `${defense}-${resistance}`
}

export function BubbleControls({ data, selection, change, showFocus = true }: {
  data: BubbleData
  selection: PageDefaults['bubbles']
  change: (selection: PageDefaults['bubbles']) => void
  showFocus?: boolean
}) {
  const { focus, limit } = selection
  const selected = visibleBubbleGroups(selection.groups).map(([key]) => key)
  const pairs = new Map<number, BubblePoint[]>()
  for (const point of data.points) {
    if (!isVisibleBubblePoint(point, selection)) continue
    const group = pairs.get(point.resistance)
    if (group) group.push(point)
    else pairs.set(point.resistance, [point])
  }
  function changeDisplay(patch: Partial<Pick<BubbleSelection, 'groups' | 'limit'>>) {
    const next = { ...selection, ...patch }
    const point = focus && data.points.find(p => p.defense === focus.defense && p.resistance === focus.resistance)
    if (point && !isVisibleBubblePoint(point, next)) next.focus = null
    change(next)
  }
  function changeRange(value: string) {
    const next = BUBBLE_LIMITS.find(([key]) => String(key) === value)?.[0]
    if (next !== undefined) changeDisplay({ limit: next })
  }
  function changeFocus(value: string) {
    const point = data.points.find(row => pairId(row) === value)
    change({ ...selection, focus: point ? { defense: point.defense, resistance: point.resistance } : null })
  }
  return <>
    <fieldset className="enemy-chart-visibility enemy-analysis-scope bubble-groups">
      <legend>集計する敵区分</legend>
      <div>
        {BUBBLE_GROUPS.map(([key, label]) => {
          const checked = selected.includes(key)
          return <label key={key} className={checked ? 'active' : ''}>
            <input type="checkbox" value={key} checked={checked} disabled={checked && selected.length === 1}
              onChange={() => changeDisplay({
                groups: checked ? selected.filter(group => group !== key) : [...selected, key],
              })} />
            {label}
          </label>
        })}
      </div>
    </fieldset>
    <label className="enemy-chart-select-label bubble-select">防御力の表示範囲
      <select value={limit} onChange={event => changeRange(event.target.value)}>
        {BUBBLE_LIMITS.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select>
    </label>
    {showFocus && <label className="enemy-chart-select-label bubble-select">注目する組み合わせ
      <select value={focus ? pairId(focus) : ''} onChange={event => changeFocus(event.target.value)}>
        <option value="">指定なし</option>
        {[...pairs].map(([resistance, rows]) => <optgroup key={resistance} label={`術耐性 ${resistance}`}>
          {rows.map(point => <option key={point.defense} value={pairId(point)}>{bubblePairLabel(point)}</option>)}
        </optgroup>)}
      </select>
    </label>}
  </>
}

export default function NormalEliteBubblesPage({ exportReturn }: { exportReturn?: string }) {
  const [selection, setSelection] = useState(() => initialSelection(exportReturn))
  const { correlation, ...chartSelection } = selection
  const tabs = { idPrefix: useId(), activeTab: correlation ? 'correlation' as const : selection.mode }
  const { population, status } = useNormalEliteScope('main')
  const datasets = useMemo(() => population && {
    SPAWNS: buildBubbleData(population.rows, population.counts, 'SPAWNS'),
    TYPES: buildBubbleData(population.rows, population.counts, 'TYPES'),
  }, [population])
  const data = datasets?.[selection.unit]
  const correlations = useMemo(() => selection.correlation && datasets?.SPAWNS && datasets.TYPES
    ? buildBubbleCorrelations(datasets.SPAWNS, datasets.TYPES, selection) : undefined, [datasets, selection])
  const [exportFailed, setExportFailed] = useState(false)
  const exportButton = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (exportReturn && data && !status) exportButton.current?.focus({ preventScroll: true })
  }, [exportReturn, data, status])

  function change(next: Selection) {
    setSelection(next)
    setExportFailed(false)
  }

  function openOutput() {
    if (!data || (correlation && !correlations)) return
    const aggregationVersion = NORMAL_ELITE_AGGREGATION_VERSION
    const { limit, focus, unit } = selection
    const range = bubbleRangeLabel(limit)
    const title = correlation ? BUBBLE_CORRELATION_TITLE : unit === 'TYPES' ? '防御力・術耐性別の種類数の割合' : TITLE
    setExportFailed(false)
    try {
      openGraphExport({
        sourceLab: 'physical-arts',
        returnView: { tab: PAGE, aggregationVersion },
        document: {
          kind: PAGE, title, aggregationVersion, analysisVersion: BUBBLES_VERSION, data, selection: chartSelection,
          correlations,
          conditions: correlation ? [ENEMY_MAIN_STORY_LABEL, bubbleGroupLabel({ ...selection, mode: 'split' }), range]
            : [ENEMY_MAIN_STORY_LABEL, viewLabel(NORMAL_ELITE_UNITS, unit), range, focus ? `注目 ${bubblePairLabel(focus)}` : '注目なし'],
        },
      })
    } catch {
      setExportFailed(true)
    }
  }

  const conditions = <div className="normal-elite-counts">
    <span>集計範囲　<strong>{ENEMY_MAIN_STORY_LABEL}</strong></span>
  </div>
  return <PageLayout page={PAGE} addressParents={NORMAL_ELITE_ADDRESS} className="normal-elite-stats"
    settings={<NormalEliteSettingsFrame title={TITLE} version={BUBBLES_VERSION} defaultsPage="bubbles" conditions={conditions}>
      {data && !correlation && <NormalEliteUnitSelector unit={selection.unit} onChange={unit => change({ ...selection, unit })} />}
      {data && <BubbleControls data={data} selection={selection} showFocus={!correlation} change={next => change({ ...selection, ...next })} />}
    </NormalEliteSettingsFrame>}>
    {status ?? (data ? <>
      <PageOutputTabs {...tabs} withBand tabs={TABS} label="防御力と術耐性の分析結果" format={correlation ? '表' : CHART}
        onChange={tab => change(tab === 'correlation' ? { ...selection, correlation: true }
          : { ...selection, correlation: false, mode: tab })}
        actions={(!correlation || correlations) && <OpenImageOutputButton ref={exportButton} label={correlation ? '表の画像出力へ' : 'グラフ出力へ'}
          onClick={openOutput} />} />
      {exportFailed && <p role="alert">分析結果をグラフ出力に引き継げませんでした。</p>}
      {TABS.map(([tab]) => <AnalysisTabPanel key={tab} {...tabs} tab={tab}>
        {tabs.activeTab === tab && (tab === 'correlation'
          ? correlations ? <BubbleCorrelationTables sections={correlations} /> : <p role="status">相関係数を計算できません。</p>
          : <NormalEliteBubbleChart data={data} selection={selection} />)}
      </AnalysisTabPanel>)}
    </> : <p role="status">この条件では出現割合を計算できません。</p>)}
  </PageLayout>
}
