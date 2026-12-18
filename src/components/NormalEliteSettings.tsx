import { useId, useMemo, type ReactNode } from 'react'
import { getEnemyMainStoryScope } from '../lib/enemyAggregationData'
import { LAB_PATHS, STANDARD_PAGE_TITLES } from '../lib/navigation'
import { buildNormalEliteStats, NORMAL_ELITE_AGGREGATION_VERSION } from '../lib/normalEliteStats'
import { NORMAL_ELITE_UNITS, type NormalEliteStatsSelection } from '../lib/normalEliteStatsTable'
import type { PageDefaults } from '../lib/pageDefaults'
import { createPageDefaultsHash } from '../lib/routes'
import { useEnemyAggregation } from '../lib/useEnemyAggregation'
import { EnemyAggregationFields } from './EnemyAggregationFields'
import { EnemyAggregationScopeSelector, ENEMY_AGGREGATION_SCOPE_LABELS } from './EnemyAggregationScopeSelector'
import { EnemyAggregationStatus } from './EnemyAggregationSelector'
import { NewTabArrow } from './NewTabArrow'
import { PageBreadcrumbs } from './PageBreadcrumbs'
import { PageOutputHeader } from './PageLayout'
import { viewLabel } from './PageViewSwitch'
import './EnemyAnalysis.css'
import './NormalEliteStatsPage.css'

const PARENTS = LAB_PATHS['normal-elite-lab']
export const NORMAL_ELITE_ADDRESS = PARENTS.map(parent => parent.label)
const SETTINGS = '設定'
type Conditions = Pick<NormalEliteStatsSelection, 'scope' | 'unit' | 'settingsOpen'>

export function useNormalEliteScope(scope: Conditions['scope']) {
  const aggregation = useEnemyAggregation({ versionId: NORMAL_ELITE_AGGREGATION_VERSION })
  const { data } = aggregation
  const population = useMemo(() => {
    if (!data || scope === 'all') return data
    const main = getEnemyMainStoryScope(data)
    return main.spawnCountsAvailable ? main : null
  }, [data, scope])
  const status = aggregation.loading || aggregation.error ? <EnemyAggregationStatus state={aggregation} />
    : !population ? <p role="status">メインストーリーの出現回数を取得できませんでした。</p> : null
  return { population, status, disabled: !data }
}

export function useNormalEliteComparison({ scope, unit }: Conditions) {
  const { population, status, disabled } = useNormalEliteScope(scope)
  const stats = useMemo(() => population
    ? buildNormalEliteStats(population.rows, population.counts, unit) : null, [population, unit])
  const empty = stats && !stats.normal.total && !stats.elite.total
  return { stats, disabled, status: status ?? (empty ? <p role="status">比較に使える出現データがありません。</p> : null) }
}

interface SettingsFrameProps {
  title: string
  version: string
  defaultsPage?: keyof PageDefaults
  children: ReactNode
}

export function NormalEliteSettingsFrame({ title, version, defaultsPage, conditions, children }: SettingsFrameProps & { conditions: ReactNode }) {
  const defaultsLink = import.meta.env?.DEV && defaultsPage && (
    <a className="page-tool-link" href={createPageDefaultsHash(defaultsPage)} target="_blank" rel="noopener"
      aria-label={`${STANDARD_PAGE_TITLES['page-defaults']}を別タブで開く`}>
      <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"
        fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21.4 6.6a6.5 6.5 0 0 1-8.7 8.1l-6.6 6.6a2.4 2.4 0 0 1-3.4-3.4l6.6-6.6a6.5 6.5 0 0 1 8.1-8.7L13 7l.8 3.2 3.2.8Z" />
      </svg>
      <NewTabArrow />
    </a>
  )
  return <>
    <PageOutputHeader band="breadcrumb">
      <PageBreadcrumbs parents={PARENTS} current={title} />
    </PageOutputHeader>
    <section aria-label={SETTINGS}>
      <PageOutputHeader band="section" segments={[SETTINGS]} actions={defaultsLink}><h2>{SETTINGS}</h2></PageOutputHeader>
      <div className="normal-elite-conditions">
        {conditions}
        <div className="normal-elite-versions"><span>集計版 {NORMAL_ELITE_AGGREGATION_VERSION}</span><span>分析版 {version}</span></div>
      </div>
      <div className="normal-elite-options">{children}</div>
    </section>
  </>
}

export function NormalEliteUnitSelector({ unit, onChange, disabled }: {
  unit: Conditions['unit']
  onChange: (unit: Conditions['unit']) => void
  disabled?: boolean
}) {
  const unitName = useId()
  return <fieldset className="enemy-chart-visibility enemy-analysis-scope" disabled={disabled}>
    <legend>集計単位</legend>
    <div>{NORMAL_ELITE_UNITS.map(([key, label]) =>
      <label key={key} className={key === unit ? 'active' : ''}>
        <input type="radio" name={unitName} value={key} checked={key === unit} onChange={() => onChange(key)} />
        <span>{label}</span>
      </label>)}</div>
  </fieldset>
}

export function NormalEliteSettings({ selection, change, disabled, ...frame }: SettingsFrameProps & {
  selection: Conditions
  change: (next: Partial<Conditions>) => void
  disabled: boolean
}) {
  const { scope, unit, settingsOpen } = selection
  const scopeLabel = ENEMY_AGGREGATION_SCOPE_LABELS[scope]
  const unitLabel = viewLabel(NORMAL_ELITE_UNITS, unit)
  const conditions = <EnemyAggregationFields open={settingsOpen} onOpenChange={settingsOpen => change({ settingsOpen })}
    summary={[['集計範囲', scopeLabel], ['集計単位', unitLabel]]}>
    <EnemyAggregationScopeSelector scope={scope} onChange={scope => change({ scope })} disabled={disabled} />
    <NormalEliteUnitSelector unit={unit} onChange={unit => change({ unit })} disabled={disabled} />
  </EnemyAggregationFields>
  return <NormalEliteSettingsFrame {...frame} conditions={conditions} />
}
