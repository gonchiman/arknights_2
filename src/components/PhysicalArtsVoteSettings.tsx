import { useMemo, useState } from 'react'
import type { SkillRecord } from '../types/skill'
import { getOrderedDamageThreeAttributeEntries } from '../lib/damageCalculatorThreeAttributeComparison'
import { DAMAGE_THREE_OUTPUT_KIND_LABELS } from '../lib/damageCalculatorThreeComparison'
import { ADVANTAGE_POLICIES } from '../lib/damageThreeAdvantageChart'
import { buildEnemySpawnPopulation, sumEnemySkillVotes, type EnemyOperatorVoteSummary } from '../lib/damageThreeEnemySpawnAdvantage'
import type { DamageThreeSkillFilterValues } from '../lib/damageThreeSkillFilters'
import type { PhysicalArtsVoteConditions } from '../lib/routes'
import { getEnemyMainStoryScope } from '../lib/enemyAggregationData'
import { useEnemyAggregation } from '../lib/useEnemyAggregation'
import { getDamageThreeStatisticsImageConditions } from './createDamageThreeStatisticsChartImage'
import { EnemyAggregationScopeSelector, type EnemyAggregationScope } from './EnemyAggregationScopeSelector'
import { EnemyAggregationSelector } from './EnemyAggregationSelector'
import { PageOutputHeader } from './PageLayout'
import { PageViewSwitch } from './PageViewSwitch'
import { useEnemyOperatorVoteSummaries, useEnemySpawnDefaultSummary } from './useDamageThreeEnemySpawnAdvantage'
import './EnemyAnalysis.css'
import './PhysicalArtsVoteSettings.css'

type OutputKind = DamageThreeSkillFilterValues['kind']
type Policy = typeof ADVANTAGE_POLICIES[number][0]
const EMPTY_OPERATORS: readonly EnemyOperatorVoteSummary[] = []
const TITLE = '共通条件'

export function usePhysicalArtsVotes(
  rows: readonly SkillRecord[], loading: boolean, initial?: Partial<PhysicalArtsVoteConditions>,
  { includeCoverageEntries = false } = {},
) {
  const aggregation = useEnemyAggregation({ defaultToLatest: true, initialVersionId: initial?.aggregationVersion })
  const [scope, setScope] = useState<EnemyAggregationScope>(initial?.scope ?? 'main')
  const [kind, setKind] = useState<OutputKind>(initial?.kind ?? 'ALL')
  const [policy, setPolicy] = useState<Policy>(initial?.policy ?? 'excludeAttributeEffects')
  const { data } = aggregation
  const mainStory = useMemo(() => scope === 'main' && data ? getEnemyMainStoryScope(data) : null, [scope, data])
  const unavailable = mainStory?.spawnCountsAvailable === false
  const scoped = mainStory ?? data
  const population = useMemo(() => scoped && !unavailable ? buildEnemySpawnPopulation(scoped.rows, scoped.counts) : null,
    [scoped, unavailable])
  const spawnCount = population?.spawnCount ?? 0
  const ready = !loading && rows.length > 0 && spawnCount > 0
  const saved = useEnemySpawnDefaultSummary(ready && scope === 'main' && policy === 'excludeAttributeEffects', rows, aggregation.version)
  const allSavedVotes = saved && saved !== 'checking' && kind === 'ALL' ? saved.operatorVotes : null
  const needsEntries = ready && saved !== 'checking' && !allSavedVotes
  const buildEntries = needsEntries || (includeCoverageEntries && allSavedVotes !== null)
  const entries = useMemo(() => buildEntries ? getOrderedDamageThreeAttributeEntries(rows) : [], [buildEntries, rows])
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
  else if (!spawnCount) statusMessage = '防御力と術耐性がそろった出現敵はありません。'
  else if (loading) statusMessage = 'スキルを読み込んでいます…'
  else if (!rows.length) statusMessage = 'オペレーターデータを取得できません。'
  else if (!result) statusMessage = '出現敵ごとの得票を集計中…'
  else if (!totals.count) statusMessage = '物理・術の両方を比較できるスキルはありません。'

  const { source, settings } = getDamageThreeStatisticsImageConditions({
    aggregationVersion: aggregation.selectedId, scope, comparisonPolicy: policy,
    filters: { kind, query: '', profession: 'ALL', rarity: 'ALL', damageType: 'ALL' },
  })
  return {
    aggregation, scope, setScope, kind, setKind, policy, setPolicy, spawnCount, totals, skillCount, operators, entries, statusMessage,
    hasResult: result !== null,
    isError: !!aggregation.error || (!aggregation.loading && !loading && !rows.length),
    imageConditions: { source, settings: ['スキル単位', ...settings] },
  }
}

export function PhysicalArtsVoteSettings({ state }: { state: ReturnType<typeof usePhysicalArtsVotes> }) {
  return <section className="physical-arts-vote-settings" aria-label={TITLE}>
    <PageOutputHeader band="section" segments={[TITLE]}><h2>{TITLE}</h2></PageOutputHeader>
    <div className="physical-arts-vote-controls">
      <EnemyAggregationSelector state={state.aggregation} />
      <EnemyAggregationScopeSelector scope={state.scope} onChange={state.setScope} disabled={!state.aggregation.data} />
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
  </section>
}
