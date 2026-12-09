import { useEffect, useMemo, useRef, useState } from 'react'
import { getEnemyMainStoryScope } from '../lib/enemyAggregationData'
import { EMPTY_ENEMY_PICKER_RANGES, filterEnemyPickerRows } from '../lib/enemyPicker'
import {
  buildEnemyStatLevels, ENEMY_STAT_LEVEL_AGGREGATION_VERSION, ENEMY_STAT_LEVEL_DEFAULT_SCOPE,
  ENEMY_STAT_LEVEL_VERSION, hasEnemyStatLevelStats, type EnemyStatLevelChartMode,
} from '../lib/enemyStatLevel'
import { openGraphExport, readGraphExportDraft } from '../lib/graphExportDraft'
import { HOME_LINK, PHYSICAL_ARTS_ENEMY_STAT_LEVEL_ITEM, PHYSICAL_ARTS_LAB_ITEM } from '../lib/navigation'
import { useEnemyAggregation } from '../lib/useEnemyAggregation'
import type { EnemyRecord } from '../types/enemy'
import { ENEMY_MAIN_STORY_LABEL, EnemyAggregationScopeSelector, type EnemyAggregationScope } from './EnemyAggregationScopeSelector'
import { EnemyAggregationStatus } from './EnemyAggregationSelector'
import { EnemySelectionDialog, enemySelectionLabel } from './EnemySelectionDialog'
import { EnemyStatLevelResult } from './EnemyStatLevelResult'
import { OpenImageOutputButton } from './OutputImageSaveButton'
import { PageBreadcrumbs } from './PageBreadcrumbs'
import { PageLayout, PageOutputHeader } from './PageLayout'
import { PageViewSwitch, viewLabel } from './PageViewSwitch'
import './PhysicalArtsEnemyStatLevelPage.css'

const CONDITIONS = '比較条件'
const RESULT = '分布内の位置'
const CHART_VIEWS = [['breakdown', '内訳'], ['atOrBelow', '選択値以下']] as const
const PARENTS = [HOME_LINK, PHYSICAL_ARTS_LAB_ITEM]
const ADDRESS_PARENTS = PARENTS.map(parent => parent.label)
const PAGE_TITLE = PHYSICAL_ARTS_ENEMY_STAT_LEVEL_ITEM.label
const CONDITIONS_ADDRESS = [...ADDRESS_PARENTS, PAGE_TITLE, CONDITIONS]
const VERSION_LABEL = `分析版 ${ENEMY_STAT_LEVEL_VERSION}`
const EMPTY_ENEMIES: readonly EnemyRecord[] = []

function canSelectEnemy(enemy: EnemyRecord) {
  return hasEnemyStatLevelStats(enemy.stats)
}

export default function PhysicalArtsEnemyStatLevelPage({ initialEnemyId, exportReturn }: {
  initialEnemyId?: string
  exportReturn?: string
}) {
  const [initial] = useState(() => {
    const draft = exportReturn ? readGraphExportDraft(exportReturn) : null
    if (draft?.document.kind !== 'enemy-stat-level' || draft.returnView.tab !== 'enemy-stat-level') return undefined
    return { ...draft.returnView, chartMode: draft.document.chartMode }
  })
  const [enemyId, setEnemyId] = useState(initial?.enemyId ?? initialEnemyId)
  const [scope, setScope] = useState<EnemyAggregationScope>(initial?.scope ?? ENEMY_STAT_LEVEL_DEFAULT_SCOPE)
  const [chartMode, setChartMode] = useState<EnemyStatLevelChartMode>(initial?.chartMode ?? 'breakdown')
  const [pickerOpen, setPickerOpen] = useState(false)
  const [exportFailed, setExportFailed] = useState(false)
  const exportButton = useRef<HTMLButtonElement>(null)
  const restoreFocus = useRef(Boolean(initial))
  const aggregation = useEnemyAggregation({ versionId: ENEMY_STAT_LEVEL_AGGREGATION_VERSION })
  const data = aggregation.data
  const enemies = data?.rows ?? EMPTY_ENEMIES
  const mainStory = useMemo(() => data ? getEnemyMainStoryScope(data) : null, [data])
  const cohort = scope === 'all' ? data : mainStory?.spawnCountsAvailable ? mainStory : null
  const enemy = enemies.find(candidate => candidate.id === enemyId && canSelectEnemy(candidate))
    ?? enemies.find(candidate => candidate.id === 'enemy_1006_shield' && canSelectEnemy(candidate))
    ?? enemies.find(canSelectEnemy)
  const result = useMemo(() => (
    cohort && enemy ? buildEnemyStatLevels(enemy, cohort.rows, cohort.counts) : null
  ), [cohort, enemy])

  useEffect(() => {
    if (result && restoreFocus.current && exportButton.current) {
      restoreFocus.current = false
      exportButton.current.focus({ preventScroll: true })
    }
  }, [result])

  function enemyOptions(query: string) {
    const candidates = filterEnemyPickerRows(enemies, {
      variant: 'stats', levelType: 'ALL', ranges: EMPTY_ENEMY_PICKER_RANGES, damageType: 'ALL', query, searchOpen: true,
    })
    const normalized = query.normalize('NFKC').trim().toLocaleLowerCase('ja')
    const priority = (row: EnemyRecord) => normalized
      ? Number([row.name, row.index, row.id].some(value => value.normalize('NFKC').toLocaleLowerCase('ja') === normalized))
      : Number(row.id === enemy?.id)
    return candidates.sort((left, right) => priority(right) - priority(left))
  }

  function openOutput() {
    if (!result || !enemy) return
    setExportFailed(false)
    try {
      openGraphExport({ sourceLab: 'physical-arts', document: {
        kind: 'enemy-stat-level',
        title: `${enemySelectionLabel(enemy)}の防御力・術耐性の水準`,
        conditions: [scope === 'main' ? ENEMY_MAIN_STORY_LABEL : '全体', VERSION_LABEL],
        result,
        chartMode,
        aggregationVersion: ENEMY_STAT_LEVEL_AGGREGATION_VERSION,
      }, returnView: {
        tab: 'enemy-stat-level', aggregationVersion: ENEMY_STAT_LEVEL_AGGREGATION_VERSION, enemyId: enemy.id, scope,
      } })
    } catch {
      setExportFailed(true)
    }
  }

  return <PageLayout page="physical-arts-enemy-stat-level" addressParents={ADDRESS_PARENTS}
    settings={<>
      <PageOutputHeader band="breadcrumb"><PageBreadcrumbs parents={PARENTS} current={PAGE_TITLE} /></PageOutputHeader>
      <section className="enemy-stat-level-section" aria-label={CONDITIONS}>
        <PageOutputHeader band="section" segments={[CONDITIONS]}><h2>{CONDITIONS}</h2></PageOutputHeader>
        <div className="enemy-stat-level-conditions">
          <div className="enemy-stat-level-condition">
            <span className="enemy-stat-level-meta">敵</span>
            <div className="enemy-stat-level-selection">
              <strong>{enemy ? enemySelectionLabel(enemy) : '未選択'}</strong>
              <button type="button" className="button secondary" aria-haspopup="dialog" disabled={!enemies.length}
                onClick={() => setPickerOpen(true)}>{enemy ? '敵を変更' : '敵を選択'}</button>
            </div>
          </div>
          <EnemyAggregationScopeSelector scope={scope} disabled={!data} onChange={next => {
            setScope(next)
            setExportFailed(false)
          }} />
        </div>
      </section>
    </>}>
    <section className="enemy-stat-level-section" aria-label={RESULT}>
      <PageOutputHeader band="section" segments={result ? [RESULT, viewLabel(CHART_VIEWS, chartMode)] : [RESULT]} actions={result &&
        <OpenImageOutputButton label="グラフ出力へ" onClick={openOutput} ref={exportButton} />}>
        <h2>{RESULT}</h2>
      </PageOutputHeader>
      {aggregation.loading || aggregation.error ? <EnemyAggregationStatus state={aggregation} />
        : result ? <>
          <PageViewSwitch label="グラフの表示形式" views={CHART_VIEWS} selected={chartMode} onChange={next => {
            setChartMode(next)
            setExportFailed(false)
          }} />
          <EnemyStatLevelResult result={result} aggregationVersion={ENEMY_STAT_LEVEL_AGGREGATION_VERSION} chartMode={chartMode} />
        </>
        : <p role="status">{!enemy ? '比較できる敵がありません。' : !cohort
          ? 'メインストーリーの出現回数を取得できませんでした。' : '比較に使える出現データがありません。'}</p>}
      {exportFailed && <p role="alert">比較結果をグラフ出力に引き継げませんでした。</p>}
    </section>
    {pickerOpen && data && <EnemySelectionDialog selectedId={enemy?.id} counts={cohort?.counts ?? data.counts}
      findOptions={enemyOptions} canSelectEnemy={canSelectEnemy} parentLocation={CONDITIONS_ADDRESS}
      onClose={() => setPickerOpen(false)} onSelect={id => {
        setEnemyId(id)
        setExportFailed(false)
        setPickerOpen(false)
      }} />}
  </PageLayout>
}
