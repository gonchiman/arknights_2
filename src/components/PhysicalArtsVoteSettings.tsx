import { useMemo, useState } from 'react'
import type { SkillRecord } from '../types/skill'
import { getPhysicalArtsStageEntries } from '../lib/damageCalculatorThreeAttributeComparison'
import { DAMAGE_THREE_OUTPUT_KIND_LABELS } from '../lib/damageCalculatorThreeComparison'
import { ADVANTAGE_POLICIES } from '../lib/damageThreeAdvantageChart'
import { buildEnemySpawnPopulation, sumEnemySkillVotes, type EnemyOperatorVoteSummary } from '../lib/damageThreeEnemySpawnAdvantage'
import { selectEnemyLevelVotes } from '../lib/damageThreeEnemySpawnVotesProjection'
import type { DamageThreeSkillFilterValues } from '../lib/damageThreeSkillFilters'
import type { PhysicalArtsVoteConditions } from '../lib/routes'
import { getEnemyMainStoryScope } from '../lib/enemyAggregationData'
import { ENEMY_LEVEL_LABELS, formatEnemyLevelSelection } from '../lib/enemyLevelSelection'
import { getSkillStageDefinitionLabel } from '../lib/skillStageDefinitionVersions'
import { useEnemyAggregation } from '../lib/useEnemyAggregation'
import { ENEMY_LEVEL_TYPES, type EnemyLevelType } from '../types/enemy'
import { getDamageThreeStatisticsImageConditions } from './createDamageThreeStatisticsChartImage'
import { EnemyAggregationFields } from './EnemyAggregationFields'
import { EnemyAggregationScopeSelector, ENEMY_AGGREGATION_SCOPE_LABELS, type EnemyAggregationScope } from './EnemyAggregationScopeSelector'
import { EnemyAggregationSelector } from './EnemyAggregationSelector'
import { PageOutputHeader } from './PageLayout'
import { PageViewSwitch } from './PageViewSwitch'
import { useEnemyOperatorVoteSummaries, useVerifiedEnemySpawnData } from './useDamageThreeEnemySpawnAdvantage'
import './EnemyAnalysis.css'
import './PhysicalArtsVoteSettings.css'

type OutputKind = DamageThreeSkillFilterValues['kind']
type Policy = typeof ADVANTAGE_POLICIES[number][0]
const EMPTY_OPERATORS: readonly EnemyOperatorVoteSummary[] = []
const TITLE = '共通条件'
const CLASSIFIED_LEVELS = ENEMY_LEVEL_TYPES.filter(level => level !== 'UNKNOWN')

export function usePhysicalArtsVotes(
  rows: readonly SkillRecord[], loading: boolean, initial?: Partial<PhysicalArtsVoteConditions>,
  { includeCoverageEntries = false } = {},
) {
  const aggregation = useEnemyAggregation({ defaultToLatest: true, initialVersionId: initial?.aggregationVersion })
  const [scope, setScope] = useState<EnemyAggregationScope>(initial?.scope ?? 'main')
  const [kind, setKind] = useState<OutputKind>(initial?.kind ?? 'ALL')
  const [policy, setPolicy] = useState<Policy>(initial?.policy ?? 'excludeAttributeEffects')
  const [selection, setEnemyLevels] = useState(initial?.enemyLevels)
  const { data } = aggregation
  const mainStory = useMemo(() => scope === 'main' && data ? getEnemyMainStoryScope(data) : null, [scope, data])
  const unavailable = mainStory?.spawnCountsAvailable === false
  const scoped = mainStory ?? data
  const levelOptions: readonly EnemyLevelType[] = selection?.includes('UNKNOWN') || scoped?.rows.some(row => row.levelType === 'UNKNOWN')
    ? ENEMY_LEVEL_TYPES : CLASSIFIED_LEVELS
  // undefined includes every enemy, while an empty array represents an explicit clear.
  const enemyLevels = selection?.length === levelOptions.length ? undefined : selection
  const population = useMemo(() => {
    if (!scoped || unavailable) return null
    const enemies = enemyLevels ? scoped.rows.filter(row => enemyLevels.includes(row.levelType)) : scoped.rows
    return buildEnemySpawnPopulation(enemies, scoped.counts)
  }, [scoped, unavailable, enemyLevels])
  const spawnCount = population?.spawnCount ?? 0
  const ready = !loading && rows.length > 0 && spawnCount > 0
  const { defaults, stageDefinitionVersion } = useVerifiedEnemySpawnData(
    ready, rows, aggregation.version, scope === 'main' && policy === 'excludeAttributeEffects',
  )
  const saved = useMemo(() => {
    if (!defaults || defaults === 'checking' || !enemyLevels) return defaults
    const operatorVotes = selectEnemyLevelVotes(defaults.operatorVotes, defaults.skillVotesByEnemyLevel, enemyLevels)
    return { operatorVotes }
  }, [defaults, enemyLevels])
  const allSavedVotes = saved && saved !== 'checking' && kind === 'ALL' ? saved.operatorVotes : null
  const needsEntries = ready && saved !== 'checking' && !allSavedVotes
  const buildEntries = needsEntries || (includeCoverageEntries && allSavedVotes !== null)
  const entries = useMemo(() => buildEntries ? getPhysicalArtsStageEntries(rows) : [], [buildEntries, rows])
  const filtered = useMemo(() => kind === 'ALL' ? entries : entries.filter(entry => entry.kind === kind), [entries, kind])
  const calculated = useEnemyOperatorVoteSummaries(needsEntries, entries, filtered, population, policy, saved)
  const result = allSavedVotes ?? calculated
  const operators = result ?? EMPTY_OPERATORS
  const { totals, skillCount } = useMemo(() => {
    const skills = operators.flatMap(operator => operator.skills)
    return { totals: sumEnemySkillVotes(skills), skillCount: skills.length }
  }, [operators])

  let statusMessage: string | null = null
  if (aggregation.error) statusMessage = aggregation.error
  else if (aggregation.loading) statusMessage = '集計データを読み込んでいます…'
  else if (unavailable) statusMessage = 'この集計版ではメインストーリーの出現回数を利用できません。'
  else if (enemyLevels?.length === 0) statusMessage = '対象の敵が選択されていません。'
  else if (!spawnCount) statusMessage = '防御力と術耐性がそろった出現敵はありません。'
  else if (loading) statusMessage = 'スキルを読み込んでいます…'
  else if (!rows.length) statusMessage = 'オペレーターデータを取得できません。'
  else if (!result) statusMessage = '出現敵ごとの得票を集計中…'
  else if (!totals.count) statusMessage = '物理・術の両方を比較できるスキルはありません。'

  const { source, settings } = getDamageThreeStatisticsImageConditions({
    aggregationVersion: aggregation.selectedId, scope, comparisonPolicy: policy,
    filters: { kind, query: '', profession: 'ALL', rarity: 'ALL', damageType: 'ALL' },
  })
  if (enemyLevels?.length) source.push(`敵 ${formatEnemyLevelSelection(enemyLevels)}`)
  if (stageDefinitionVersion) settings.push(getSkillStageDefinitionLabel(stageDefinitionVersion))
  return {
    conditions: { aggregationVersion: aggregation.selectedId, scope, kind, policy, enemyLevels },
    stageDefinitionVersion,
    levelOptions, setEnemyLevels, enemyCount: population?.enemyCount,
    aggregation, scope, setScope, kind, setKind, policy, setPolicy, spawnCount, totals, skillCount, operators, entries, statusMessage,
    hasResult: result !== null,
    isError: !!aggregation.error || (!aggregation.loading && !loading && !rows.length),
    imageConditions: { source, settings: ['スキル単位', ...settings] },
  }
}

export function PhysicalArtsVoteSettings({ state }: { state: ReturnType<typeof usePhysicalArtsVotes> }) {
  const [settingsOpen, setSettingsOpen] = useState(false)
  const { aggregation, scope, levelOptions, setEnemyLevels } = state
  const { enemyLevels } = state.conditions
  const versionLabel = aggregation.selectedId || (aggregation.loading ? '読み込み中' : '—')
  const selected = enemyLevels ?? levelOptions
  return <section className="physical-arts-vote-settings" aria-label={TITLE}>
    <PageOutputHeader band="section" segments={[TITLE]}><h2>{TITLE}</h2></PageOutputHeader>
    <div className="physical-arts-vote-controls">
      <EnemyAggregationFields open={settingsOpen} onOpenChange={setSettingsOpen}
        summary={[['集計版', versionLabel], ['集計範囲', ENEMY_AGGREGATION_SCOPE_LABELS[scope]]]}>
        <EnemyAggregationSelector state={aggregation} />
        <EnemyAggregationScopeSelector scope={scope} onChange={state.setScope} disabled={!aggregation.data} />
      </EnemyAggregationFields>
      <div className="physical-arts-vote-policy"><span>属性限定効果</span>
        <PageViewSwitch views={ADVANTAGE_POLICIES} label="属性限定効果" selected={state.policy} onChange={state.setPolicy} />
      </div>
      <label className="enemy-aggregation-selector"><span id="physical-arts-vote-output-kind">出力型</span>
        <select aria-labelledby="physical-arts-vote-output-kind" value={state.kind} onChange={event => state.setKind(event.target.value as OutputKind)}>
          <option value="ALL">全出力型</option>
          {Object.entries(DAMAGE_THREE_OUTPUT_KIND_LABELS).map(([kind, label]) => <option key={kind} value={kind}>{label}</option>)}
        </select>
      </label>
    </div>
    <fieldset className="physical-arts-vote-enemies" disabled={!state.aggregation.data}>
      <legend>対象の敵</legend>
      <div>
        <label><input type="checkbox" checked={!enemyLevels}
          ref={input => { if (input) input.indeterminate = !!enemyLevels?.length }}
          onChange={event => setEnemyLevels(event.target.checked ? undefined : [])} />すべて</label>
        {levelOptions.map(level => <label key={level}>
          <input type="checkbox" checked={selected.includes(level)} onChange={event => {
            const next = levelOptions.filter(value => value === level ? event.target.checked : selected.includes(value))
            setEnemyLevels(next.length === levelOptions.length ? undefined : next)
          }} />{ENEMY_LEVEL_LABELS[level]}
        </label>)}
      </div>
    </fieldset>
    <div className="physical-arts-vote-population" aria-live="polite" aria-atomic="true">
      {state.enemyCount !== undefined && <>
        <span>敵 {state.enemyCount.toLocaleString('ja-JP')}種類</span>
        <span>出現回数 {state.spawnCount.toLocaleString('ja-JP')}回</span>
        {state.hasResult && <span>{state.skillCount.toLocaleString('ja-JP')}スキル</span>}
        {state.stageDefinitionVersion && <span>{getSkillStageDefinitionLabel(state.stageDefinitionVersion)}</span>}
      </>}
    </div>
  </section>
}
