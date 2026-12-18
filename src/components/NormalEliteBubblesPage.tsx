import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { openGraphExport, readGraphExportDraft } from '../lib/graphExportDraft'
import { NORMAL_ELITE_BUBBLES_ITEM } from '../lib/navigation'
import {
  BUBBLE_GROUPS, BUBBLE_MODES, BUBBLES_VERSION, buildBubbleData, isVisibleBubblePoint, visibleBubbleGroups,
  type BubbleData, type BubbleLimit, type BubblePoint, type BubbleSelection,
} from '../lib/normalEliteBubbles'
import { NORMAL_ELITE_AGGREGATION_VERSION } from '../lib/normalEliteStats'
import { NORMAL_ELITE_UNITS } from '../lib/normalEliteStatsTable'
import { AnalysisTabPanel } from './AnalysisTabs'
import { ENEMY_MAIN_STORY_LABEL } from './EnemyAggregationScopeSelector'
import { BUBBLES_COMPOSITION as CHART, bubblePairLabel, NormalEliteBubbleChart } from './NormalEliteBubbleChart'
import { NORMAL_ELITE_ADDRESS, NormalEliteSettingsFrame, useNormalEliteScope } from './NormalEliteSettings'
import { OpenImageOutputButton } from './OutputImageSaveButton'
import { PageLayout, PageOutputTabs } from './PageLayout'
import { viewLabel } from './PageViewSwitch'

const PAGE = 'normal-elite-bubbles'
const TITLE = NORMAL_ELITE_BUBBLES_ITEM.label
const UNIT = viewLabel(NORMAL_ELITE_UNITS, 'SPAWNS')
const LIMITS = [[500, '0～500'], [2000, '0～2,000'], ['all', '全範囲']] as const satisfies readonly (readonly [BubbleLimit, string])[]

function initialSelection(id?: string): BubbleSelection {
  const draft = id ? readGraphExportDraft(id) : null
  if (draft?.document.kind === PAGE) {
    const { selection } = draft.document
    return {
      ...selection,
      mode: selection.mode ?? 'split',
      groups: selection.groups ?? BUBBLE_GROUPS.map(([key]) => key),
    }
  }
  return { mode: 'split', groups: ['normal', 'elite'], limit: 'all', focus: { defense: 100, resistance: 10 } }
}

function pairId({ defense, resistance }: Pick<BubblePoint, 'defense' | 'resistance'>) {
  return `${defense}-${resistance}`
}

function BubbleControls({ data, selection, change }: {
  data: BubbleData
  selection: BubbleSelection
  change: (selection: BubbleSelection) => void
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
    const next = LIMITS.find(([key]) => String(key) === value)?.[0]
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
        {LIMITS.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select>
    </label>
    <label className="enemy-chart-select-label bubble-select">注目する組み合わせ
      <select value={focus ? pairId(focus) : ''} onChange={event => changeFocus(event.target.value)}>
        <option value="">指定なし</option>
        {[...pairs].map(([resistance, rows]) => <optgroup key={resistance} label={`術耐性 ${resistance}`}>
          {rows.map(point => <option key={point.defense} value={pairId(point)}>{bubblePairLabel(point)}</option>)}
        </optgroup>)}
      </select>
    </label>
  </>
}

export default function NormalEliteBubblesPage({ exportReturn }: { exportReturn?: string }) {
  const [selection, setSelection] = useState(() => initialSelection(exportReturn))
  const tabs = { idPrefix: useId(), activeTab: selection.mode ?? 'split' }
  const { population, status } = useNormalEliteScope('main')
  const data = useMemo(() => population && buildBubbleData(population.rows, population.counts), [population])
  const [exportFailed, setExportFailed] = useState(false)
  const exportButton = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (exportReturn && data && !status) exportButton.current?.focus({ preventScroll: true })
  }, [exportReturn, data, status])

  function change(next: BubbleSelection) {
    setSelection(next)
    setExportFailed(false)
  }

  function openOutput() {
    if (!data) return
    const aggregationVersion = NORMAL_ELITE_AGGREGATION_VERSION
    const { limit, focus } = selection
    const range = LIMITS.find(([key]) => key === limit)![1]
    setExportFailed(false)
    try {
      openGraphExport({
        sourceLab: 'physical-arts',
        returnView: { tab: PAGE, aggregationVersion },
        document: {
          kind: PAGE, title: TITLE, aggregationVersion, analysisVersion: BUBBLES_VERSION, data, selection,
          conditions: [ENEMY_MAIN_STORY_LABEL, UNIT, `防御力 ${range}`, focus ? `注目 ${bubblePairLabel(focus)}` : '注目なし'],
        },
      })
    } catch {
      setExportFailed(true)
    }
  }

  const conditions = <div className="normal-elite-counts">
    <span>集計範囲　<strong>{ENEMY_MAIN_STORY_LABEL}</strong></span>
    <span>集計単位　<strong>{UNIT}</strong></span>
  </div>
  return <PageLayout page={PAGE} addressParents={NORMAL_ELITE_ADDRESS} className="normal-elite-stats"
    settings={<NormalEliteSettingsFrame title={TITLE} version={BUBBLES_VERSION} conditions={conditions}>
      {data && <BubbleControls data={data} selection={selection} change={change} />}
    </NormalEliteSettingsFrame>}>
    {status ?? (data ? <>
      <PageOutputTabs {...tabs} withBand tabs={BUBBLE_MODES} label="バブルチャートの集計方法" format={CHART}
        onChange={mode => change({ ...selection, mode })}
        actions={<OpenImageOutputButton ref={exportButton} label="グラフ出力へ" onClick={openOutput} />} />
      {exportFailed && <p role="alert">バブルチャートをグラフ出力に引き継げませんでした。</p>}
      {BUBBLE_MODES.map(([tab]) => <AnalysisTabPanel key={tab} {...tabs} tab={tab}>
        {tabs.activeTab === tab && <NormalEliteBubbleChart data={data} selection={selection} />}
      </AnalysisTabPanel>)}
    </> : <p role="status">この条件では出現割合を計算できません。</p>)}
  </PageLayout>
}
