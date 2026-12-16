import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type Ref } from 'react'
import {
  getDamageThreeComparisonEntries,
  evaluateDamageThreeComparisonEntry,
  DAMAGE_THREE_OUTPUT_KIND_LABELS,
  type DamageThreeComparisonCommon,
  type DamageThreeComparisonEntry,
  type DamageThreeComparisonOverrides,
  type DamageThreeComparisonResult,
} from '../lib/damageCalculatorThreeComparison'
import {
  buildDamageCalculatorThreeSkillInformation,
  compareDamageCalculatorThreeSkillInformation,
  getDamageCalculatorThreeSkillInformationValues,
  type DamageCalculatorThreeSkillInformationKey,
} from '../lib/damageCalculatorThreeSkillInformation'
import {
  DAMAGE_TYPE_LABELS, filterDamageThreeSkillEntries, getDamageThreeProfessionOptions, type DamageThreeSkillFilterValues,
} from '../lib/damageThreeSkillFilters'
import { ENEMY_STAT_METRICS } from '../lib/enemyStatMetrics'
import { DC3_DETAIL_ITEM, DC3_PAGE_PARENTS, DC3_RESULTS_ITEM } from '../lib/navigation'
import { getProfessionLabel } from '../lib/operatorFilters'
import { createDamageCalculatorThreeHash } from '../lib/routes'
import type { SkillRecord } from '../types/skill'
import { DamageThreeSkillFilters } from './DamageThreeSkillFilters'
import { OperatorDetailLink } from './OperatorDetailLink'
import { Dc3PageLayout } from './Dc3PageLayout'
import { Dc3OutputButton } from './Dc3OutputButton'
import { GoldenglowDetailModal } from './GoldenglowDetailModal'
import { PageOutputHeader } from './PageLayout'
import { SkillEffectModal } from './SkillEffectModal'
import { SkillInformationTable } from './SkillInformationTable'
import { TableSortHeader, type TableSort } from './TableSortHeader'
import { ElementalBuildupTable } from './ElementalBuildupTable'
import { StructureTable } from './StructureTable'
import './SkillDirectory.css'
import './SkillCoarseClassificationPage.css'
import './SkillEffectModal.css'
import './SkillStructurePage.css'
import './DamageCalculatorThreeComparisonPage.css'

interface Props {
  rows: SkillRecord[]
  loading: boolean
}

type OutputKind = DamageThreeComparisonEntry['kind']
type AttackDetailMetric = 'finalAttack' | 'perHit'
type Metric = AttackDetailMetric | 'actualTargetCount' | 'perAttack' | 'dps' | 'damageOverTimeDps' | 'combinedDps' | 'cycleAverageDps' | 'durationSeconds' | 'totalDamage'
type SortKey = Metric | DamageCalculatorThreeSkillInformationKey
type TargetDisplay = 'single' | 'all'
type TableDisplay = 'auto' | 'full' | 'compact'
type ConditionValue = number | string | boolean | undefined
type ComparisonFilters = DamageThreeSkillFilterValues & { kind: OutputKind }
const DEFAULT_FILTERS: ComparisonFilters = { kind: 'NORMAL', query: '', profession: 'ALL', rarity: 'ALL', damageType: 'ALL' }
const DEFAULT_SORT: TableSort<SortKey> = { key: 'combinedDps', direction: 'desc' }
const COMMON_CONDITIONS_TITLE = '共通条件'
const RESULT_TITLE = '計算結果'
const RESULT_LOCATION = [...DC3_PAGE_PARENTS, DC3_RESULTS_ITEM].map(item => item.label).concat(RESULT_TITLE)
const BUILD_LABEL = '対応昇進・最大Lv／信頼100／潜在1／MODなし／対応スキルLv'
const ENEMY_FIELDS = ENEMY_STAT_METRICS.flatMap(({ key, label }) => {
  if (key !== 'defense' && key !== 'magicResistance') return []
  return [{ key: key === 'defense' ? 'defense' as const : 'resistance' as const, label, max: key === 'defense' ? undefined : 100 }]
})
const ATTACK_LABELS: Record<OutputKind, string> = {
  NORMAL: '1攻撃ダメージ', NEXT_ATTACK: '強化攻撃ダメージ', COUNTER: '反撃ダメージ', SKILL_ACTION: '1動作ダメージ',
}
const METRIC_LABELS = {
  finalAttack: '最終攻撃力',
  perHit: '最大1ヒットダメージ',
  actualTargetCount: '攻撃対象数', dps: '直接DPS', damageOverTimeDps: '継続DPS', combinedDps: '合計DPS',
  cycleAverageDps: '周期平均DPS',
  durationSeconds: '段階時間（秒）', totalDamage: '総ダメージ（概算）',
}
const SKILL_INFORMATION_COLUMNS: { key: DamageCalculatorThreeSkillInformationKey; label: string; numeric: boolean }[] = [
  { key: 'spRecovery', label: 'SP回復', numeric: false },
  { key: 'activationMethod', label: '発動方法', numeric: false },
  { key: 'initialSp', label: '初期SP', numeric: true },
  { key: 'spCost', label: '必要SP', numeric: true },
  { key: 'skillDuration', label: 'スキル持続', numeric: false },
]
function isSkillInformationKey(key: SortKey): key is DamageCalculatorThreeSkillInformationKey {
  return SKILL_INFORMATION_COLUMNS.some(column => column.key === key)
}
const NORMAL_METRICS: Metric[] = ['combinedDps', 'cycleAverageDps', 'durationSeconds', 'totalDamage', 'dps', 'damageOverTimeDps', 'perAttack', 'perHit', 'finalAttack', 'actualTargetCount']
const NORMAL_RESULT_METRICS: Metric[] = ['dps', 'damageOverTimeDps', 'combinedDps', 'durationSeconds', 'totalDamage']
const ACTION_METRICS: Metric[] = ['perAttack', 'perHit', 'finalAttack', 'actualTargetCount']
function metricLabel(metric: Metric, kind: OutputKind): string {
  return metric === 'perAttack' ? ATTACK_LABELS[kind] : METRIC_LABELS[metric]
}

function metricValue(result: DamageThreeComparisonResult, metric: Metric, target: TargetDisplay): number | null {
  if (metric === 'perHit') return result.maxPerHit
  if (target === 'single' || metric === 'actualTargetCount' || metric === 'durationSeconds'
    || metric === 'finalAttack') return result[metric]
  switch (metric) {
    case 'perAttack': return result.allTargetsPerAttack
    case 'dps': return result.allTargetsDps
    case 'damageOverTimeDps': return result.allTargetsDamageOverTimeDps
    case 'combinedDps': return result.allTargetsCombinedDps
    case 'cycleAverageDps': return result.allTargetsCycleAverageDps
    case 'totalDamage': return result.allTargetsTotalDamage
  }
}

function attackDetailMetric(result: DamageThreeComparisonResult, metric: Metric): AttackDetailMetric | undefined {
  if (metric === 'finalAttack' && result.finalAttackDetails.length) return metric
  if (metric === 'perHit' && result.perHitDetails.length) return metric
}

function formatMetricValue(
  result: DamageThreeComparisonResult, metric: Metric, target: TargetDisplay,
  formatNumber: (value: number | null) => string,
): string {
  if (metric === 'finalAttack' && result.finalAttackDetails.length) return '内訳'
  const value = metricValue(result, metric, target)
  if (value === null || !Number.isFinite(value)) return '—'
  return metric === 'actualTargetCount' || metric === 'durationSeconds' ? String(value) : formatNumber(value)
}

function numberFromInput(value: string): number {
  return value.trim() === '' ? Number.NaN : Number(value)
}

function resultStatus(result: DamageThreeComparisonResult, customized: boolean, target: TargetDisplay): string {
  if (result.errors.length) return '計算不可'
  if (result.output?.hasUnsupportedTalentDamage) return '一部未対応'
  if (target === 'single' && result.output?.hasRandomTargets) return '1体平均'
  if (result.output?.hasProbabilisticDamage) return '期待値'
  return customized ? '条件変更あり' : '既定条件'
}

function stageTitle({ skill, stageLabel }: DamageThreeComparisonEntry) {
  return `${skill.operatorName} S${skill.skillIndex}／${stageLabel}`
}

function buildLabel(entry: DamageThreeComparisonEntry) {
  const level = entry.levelIndex < 7 ? `Lv${entry.levelIndex + 1}` : `特化${entry.levelIndex - 6}`
  return `昇進${entry.phaseIndex} Lv${entry.operatorLevel}／信頼100／潜在1／MODなし／${level}`
}

function changedConditions(result: DamageThreeComparisonResult, overrides?: DamageThreeComparisonOverrides) {
  if (!overrides) return []
  return result.fields.filter(field => Object.hasOwn(overrides, field.key)).map(field => {
    const value = field.options?.find(option => option.value === field.value)?.label
      ?? (typeof field.value === 'boolean' ? (field.value ? 'あり' : 'なし') : field.value)
    return `${field.label} ${value == null || Number.isNaN(value) ? '—' : value}`
  })
}

export default function DamageCalculatorThreeComparisonPage({ rows, loading }: Props) {
  const [filters, setFilters] = useState(DEFAULT_FILTERS)
  const { kind, query, profession, rarity, damageType } = filters
  const [enemy, setEnemy] = useState({ defense: '0', resistance: '0', enemyCount: '1' })
  const [precision, setPrecision] = useState(0)
  const [target, setTarget] = useState<TargetDisplay>('single')
  const [tableDisplay, setTableDisplay] = useState<TableDisplay>('auto')
  const [showSkillInformation, setShowSkillInformation] = useState(false)
  const [displayMetric, setDisplayMetric] = useState<Metric>('combinedDps')
  const [resultsWidth, setResultsWidth] = useState(0)
  const [measuredFullWidth, setMeasuredFullWidth] = useState<{
    results: DamageThreeComparisonResult[] | null; precision: number; target: TargetDisplay; showSkillInformation: boolean; width: number
  }>({ results: null, precision: 0, target: 'single', showSkillInformation: false, width: 0 })
  const resultsRef = useRef<HTMLElement>(null)
  const resultsHeadingId = useId()
  const tableRef = useRef<HTMLTableElement>(null)
  const tableRegionRef = useRef<HTMLDivElement>(null)
  const [overrides, setOverrides] = useState<Record<string, DamageThreeComparisonOverrides>>({})
  const [sort, setSort] = useState(DEFAULT_SORT)
  const [detail, setDetail] = useState<{ entry: DamageThreeComparisonEntry; trigger: HTMLButtonElement; focusMetric?: AttackDetailMetric } | null>(null)
  const [description, setDescription] = useState<{ entry: DamageThreeComparisonEntry; trigger: HTMLButtonElement } | null>(null)
  const metrics = kind === 'NORMAL' ? NORMAL_METRICS : ACTION_METRICS
  const includeCycleAverageDps = kind === 'NORMAL' && displayMetric === 'cycleAverageDps'
  useEffect(() => {
    const container = resultsRef.current
    if (!container) return
    const measure = () => setResultsWidth(container.clientWidth)
    measure()
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure)
    observer?.observe(container)
    window.addEventListener('resize', measure)
    return () => { observer?.disconnect(); window.removeEventListener('resize', measure) }
  }, [])
  const entries = useMemo(() => getDamageThreeComparisonEntries(rows), [rows])
  const common = useMemo<DamageThreeComparisonCommon>(() => ({
    defense: numberFromInput(enemy.defense), resistance: numberFromInput(enemy.resistance), enemyCount: numberFromInput(enemy.enemyCount),
  }), [enemy])
  const commonErrors = useMemo(() => [
    ...(!Number.isFinite(common.defense) || common.defense < 0 ? ['敵の防御力は0以上で入力してください。'] : []),
    ...(!Number.isFinite(common.resistance) || common.resistance < 0 || common.resistance > 100 ? ['敵の術耐性は0〜100で入力してください。'] : []),
    ...(!Number.isSafeInteger(common.enemyCount) || common.enemyCount < 1 || common.enemyCount > 10000 ? ['敵の数は1〜10000の整数で入力してください。'] : []),
  ], [common])
  const professionOptions = useMemo(() => getDamageThreeProfessionOptions(entries), [entries])
  const visibleEntries = useMemo(() => filterDamageThreeSkillEntries(entries, { kind, query, profession, rarity }),
    [entries, kind, query, profession, rarity])
  const evaluatedResults = useMemo(() => visibleEntries.map((entry) => evaluateDamageThreeComparisonEntry(
    entry, common, overrides[entry.key], includeCycleAverageDps ? { includeCycleAverageDps: true } : undefined,
  )), [visibleEntries, common, overrides, includeCycleAverageDps])
  const results = useMemo(() => damageType === 'ALL'
    ? evaluatedResults : evaluatedResults.filter(result => result.damageType === damageType),
  [evaluatedResults, damageType])
  const skillInformation = useMemo(() => new Map(results.map(result => [result.entry.key,
    getDamageCalculatorThreeSkillInformationValues(result.entry.structure, result.entry.skill, result.output)])), [results])
  const detailResult = useMemo(() => detail ? evaluateDamageThreeComparisonEntry(detail.entry, common, overrides[detail.entry.key]) : null,
    [detail, common, overrides])
  const descriptionResult = description ? evaluatedResults.find(result => result.entry.key === description.entry.key) : null
  const formatter = useMemo(() => new Intl.NumberFormat('ja-JP', { minimumFractionDigits: precision, maximumFractionDigits: precision }), [precision])
  const formatNumber = (value: number | null) => value === null || !Number.isFinite(value) ? '—' : formatter.format(value)
  const widthMatchesContent = measuredFullWidth.results === results && measuredFullWidth.precision === precision
    && measuredFullWidth.target === target && measuredFullWidth.showSkillInformation === showSkillInformation
  const fullWidth = Math.max((kind === 'NORMAL' ? 1400 : 1100) + (showSkillInformation ? 480 : 0), widthMatchesContent ? measuredFullWidth.width : 0)
  const compact = tableDisplay === 'compact' || (tableDisplay === 'auto' && resultsWidth < fullWidth)
  const tableSort = !compact && sort.key === 'cycleAverageDps' ? DEFAULT_SORT : sort
  const sortLabel = isSkillInformationKey(tableSort.key)
    ? SKILL_INFORMATION_COLUMNS.find(column => column.key === tableSort.key)!.label
    : metricLabel(tableSort.key, kind)
  const sortedResults = useMemo(() => [...results].sort((left, right) => {
    if (isSkillInformationKey(tableSort.key)) return compareDamageCalculatorThreeSkillInformation(
      skillInformation.get(left.entry.key)!, skillInformation.get(right.entry.key)!, tableSort.key, tableSort.direction,
    )
    const a = metricValue(left, tableSort.key, target)
    const b = metricValue(right, tableSort.key, target)
    const aValid = a !== null && Number.isFinite(a)
    const bValid = b !== null && Number.isFinite(b)
    if (!aValid) return bValid ? 1 : 0
    if (!bValid) return -1
    return (a - b) * (tableSort.direction === 'asc' ? 1 : -1)
  }), [results, skillInformation, tableSort, target])
  const enemyConditions = [
    ...ENEMY_FIELDS.map(({ key, label }) => `${label} ${Number.isFinite(common[key]) ? common[key] : '—'}`),
    `敵 ${Number.isFinite(common.enemyCount) ? common.enemyCount : '—'}体`, target === 'single' ? '1体あたり' : '全対象',
    `小数点以下${precision}桁`,
  ]
  const tableConditions = [
    DAMAGE_THREE_OUTPUT_KIND_LABELS[kind],
    ...(query.trim() ? [`検索「${query.trim()}」`] : []),
    ...(profession !== 'ALL' ? [getProfessionLabel(profession)] : []),
    ...(rarity !== 'ALL' ? [`★${rarity}`] : []),
    ...(damageType !== 'ALL' ? [`攻撃属性 ${DAMAGE_TYPE_LABELS[damageType]}`] : []),
    ...enemyConditions, BUILD_LABEL, compact ? `簡易（${metricLabel(displayMetric, kind)}）` : '全列',
    ...(showSkillInformation ? ['スキル情報あり'] : []),
    `${sortLabel} ${tableSort.direction === 'desc' ? '降順' : '昇順'}`,
    ...sortedResults.flatMap(result => {
      const changed = changedConditions(result, overrides[result.entry.key])
      return changed.length ? [`${stageTitle(result.entry)} ${changed.join('・')}`] : []
    }),
  ]
  useLayoutEffect(() => {
    // Long names and formatted numbers can require more than the stylesheet's minimum width.
    // Remember that width while compact, so resizing does not alternate between both layouts.
    if (compact || !tableRef.current) return
    const width = tableRef.current.scrollWidth
    if (width > resultsWidth) setMeasuredFullWidth((current) => current.results === results && current.precision === precision
      && current.target === target && current.showSkillInformation === showSkillInformation && current.width >= width
      ? current : { results, precision, target, showSkillInformation, width })
  }, [compact, kind, resultsWidth, results, precision, target, showSkillInformation])
  const hasFilters = query !== '' || profession !== 'ALL' || rarity !== 'ALL' || damageType !== 'ALL' || kind !== 'NORMAL'
  const updateDisplayMetric = (metric: Metric) => {
    setDisplayMetric(metric)
    setSort({ key: metric, direction: 'desc' })
  }
  const updateFilters = ({ kind: nextKind, ...fields }: DamageThreeSkillFilterValues) => {
    if (nextKind === 'ALL') return
    setFilters({ ...fields, kind: nextKind })
    if (nextKind !== kind) updateDisplayMetric(nextKind === 'NORMAL' ? 'combinedDps' : 'perAttack')
  }
  const updateShowSkillInformation = (show: boolean) => {
    setShowSkillInformation(show)
    if (!show && isSkillInformationKey(sort.key)) setSort({ key: displayMetric, direction: 'desc' })
  }
  const resetFilters = () => {
    setFilters(DEFAULT_FILTERS)
    updateDisplayMetric('combinedDps')
  }
  const closeDescription = () => {
    const trigger = description?.trigger
    setDescription(null)
    window.requestAnimationFrame(() => {
      const focusTarget = trigger?.isConnected ? trigger : tableRegionRef.current
      focusTarget?.focus({ preventScroll: true })
    })
  }
  const closeDetail = () => {
    const trigger = detail?.trigger
    const key = detail?.entry.key
    setDetail(null)
    window.requestAnimationFrame(() => {
      // Resizing while the dialog is open may replace the condition button with the status button.
      const replacement = Array.from(tableRef.current?.querySelectorAll<HTMLButtonElement>('[data-condition-key]') ?? [])
        .find((button) => button.dataset.conditionKey === key)
      const focusTarget = trigger?.isConnected ? trigger : replacement ?? tableRegionRef.current
      focusTarget?.focus({ preventScroll: true })
    })
  }
  const updateCondition = (key: string, value: ConditionValue) => {
    if (!detail) return
    setOverrides((current) => ({ ...current, [detail.entry.key]: { ...current[detail.entry.key], [key]: value } }))
  }
  const resetConditions = () => {
    if (!detail) return
    setOverrides((current) => {
      const next = { ...current }
      delete next[detail.entry.key]
      return next
    })
  }
  const sortableHeading = (key: SortKey, label: string, numeric = true) => <TableSortHeader key={key}
    className={`${numeric ? 'dc3-comparison-numeric-heading' : 'dc3-comparison-text-heading'}${isSkillInformationKey(key) ? ' dc3-comparison-skill-info-heading' : ''}${key === 'skillDuration' ? ' dc3-comparison-skill-duration-heading' : ''}`}
    label={label} sortKey={key} sort={tableSort}
    onSort={(key) => {
      if (!isSkillInformationKey(key)) setDisplayMetric(key)
      setSort({ key, direction: tableSort.key === key
        ? (tableSort.direction === 'desc' ? 'asc' : 'desc') : (numeric ? 'desc' : 'asc') })
    }} />

  const renderMetricCell = (result: DamageThreeComparisonResult, metric: Metric) => {
    const { entry } = result
    const value = formatMetricValue(result, metric, target, formatNumber)
    const focusMetric = attackDetailMetric(result, metric)
    return <td key={metric} className="dc3-comparison-number">
      {focusMetric
        ? <button type="button" className="skill-coarse-description-trigger" aria-haspopup="dialog"
          data-condition-key={entry.key}
          aria-label={`${entry.skill.operatorName} S${entry.skill.skillIndex} ${entry.stageLabel}の${focusMetric === 'perHit' ? `最大1ヒットダメージ ${value}、内訳を表示` : '最終攻撃力の内訳'}`}
          onClick={(event) => setDetail({ entry, trigger: event.currentTarget, focusMetric })}>{value}</button>
        : value}
    </td>
  }

  const descriptionTitle = description
    ? `${description.entry.skill.operatorName} · S${description.entry.skill.skillIndex} ${description.entry.skill.skillName}／${description.entry.stageLabel}`
    : ''
  return <Dc3PageLayout page={DC3_RESULTS_ITEM.id} className="dc3-comparison-page"
    settings={<>
      <DamageThreeSkillFilters withBand filters={filters} onChange={updateFilters} onReset={resetFilters}
        canReset={hasFilters} professionOptions={professionOptions} />
      <section className="dc3-comparison-settings-group" aria-label={COMMON_CONDITIONS_TITLE}>
        <PageOutputHeader band="section" segments={[COMMON_CONDITIONS_TITLE]}>
          <h2>{COMMON_CONDITIONS_TITLE}</h2>
        </PageOutputHeader>
        <div className="skill-directory-filter-grid dc3-comparison-conditions">
          {ENEMY_FIELDS.map(({ key, label, max }) => <label key={key}><span>敵の{label}</span>
            <input type="number" aria-label={`敵の${label}`} min="0" max={max} step="any" value={enemy[key]}
              aria-invalid={!Number.isFinite(common[key]) || common[key] < 0 || (max !== undefined && common[key] > max)}
              onChange={event => setEnemy({ ...enemy, [key]: event.target.value })} /></label>)}
          <label><span>敵の数</span><input type="number" aria-label="敵の数" min="1" max="10000" step="1" value={enemy.enemyCount}
            aria-invalid={!Number.isSafeInteger(common.enemyCount) || common.enemyCount < 1 || common.enemyCount > 10000}
            onChange={(event) => setEnemy({ ...enemy, enemyCount: event.target.value })} /></label>
          <label><span>ダメージの表示対象</span><select aria-label="ダメージの表示対象" value={target} onChange={(event) => setTarget(event.target.value as TargetDisplay)}>
            <option value="single">1体</option><option value="all">全対象</option>
          </select></label>
          <label><span>小数点以下</span><select aria-label="小数点以下" value={precision} onChange={(event) => setPrecision(Number(event.target.value))}>
            {[0, 1, 2, 3].map((value) => <option key={value} value={value}>{value}桁</option>)}
          </select></label>
        </div>
        <div className="dc3-comparison-build">{BUILD_LABEL}</div>
        {commonErrors.length > 0 && <div className="dc3-comparison-errors" role="alert">{commonErrors.map((error) => <p key={error}>{error}</p>)}</div>}
      </section>
    </>}>
    <section ref={resultsRef} className="dc3-comparison-results" aria-labelledby={resultsHeadingId}>
      <PageOutputHeader band="section" segments={[RESULT_TITLE]}
        actions={!loading && !commonErrors.length && results.length > 0 &&
          <Dc3OutputButton title={DC3_RESULTS_ITEM.label} target={tableRef} conditions={tableConditions} />}>
        <h2 id={resultsHeadingId}>{RESULT_TITLE}</h2>
      </PageOutputHeader>
      <div className="skill-directory-filter-grid dc3-comparison-display">
        <label><span>表の表示</span><select aria-label="表の表示" value={tableDisplay} onChange={(event) => setTableDisplay(event.target.value as TableDisplay)}>
          <option value="auto">自動</option><option value="full">全列</option><option value="compact">簡易</option>
        </select></label>
        {compact && <label><span>表示指標</span><select aria-label="表示指標" value={displayMetric}
          onChange={(event) => updateDisplayMetric(event.target.value as Metric)}>
          {metrics.map((metric) => <option key={metric} value={metric}>{metricLabel(metric, kind)}</option>)}
        </select></label>}
        <label className="dc3-comparison-skill-info-toggle"><input type="checkbox" checked={showSkillInformation}
          onChange={(event) => updateShowSkillInformation(event.target.checked)} /><span>スキル情報</span></label>
      </div>
      <div className="result-meta dc3-comparison-meta" role="status" aria-live="polite">
        <span>{loading ? '読み込み中…' : `${results.length} 行表示`}</span>
        {!loading && <span>計算可 {results.filter((result) => !result.errors.length).length}／計算不可 {results.filter((result) => result.errors.length).length}</span>}
      </div>
      {!loading && results.length === 0 ? <div className="operator-empty-state" role="status">条件に一致するスキルがありません</div>
        : <div ref={tableRegionRef} className="table-wrap skill-coarse-table-wrap dc3-comparison-table-wrap" role="region" aria-label={DC3_RESULTS_ITEM.label} tabIndex={0}>
          <table ref={tableRef} className={`skill-coarse-table dc3-comparison-table${kind === 'NORMAL' ? ' dc3-comparison-table-normal' : ''}${compact ? ' dc3-comparison-table-compact' : ''}${showSkillInformation ? ' dc3-comparison-table-skill-info' : ''}`}>
            <caption className="visually-hidden">{DAMAGE_THREE_OUTPUT_KIND_LABELS[kind]}の{DC3_RESULTS_ITEM.label}</caption>
            <thead><tr>
              <th scope="col">{compact ? 'OP' : 'オペレーター'}</th><th scope="col">{compact ? 'S' : 'S番号'}</th>
              {!compact && <th scope="col">スキル名</th>}<th scope="col">段階</th>
              {showSkillInformation && SKILL_INFORMATION_COLUMNS.map(column => sortableHeading(column.key, column.label, column.numeric))}
              <th scope="col">属性</th>
              {compact ? sortableHeading(displayMetric, metricLabel(displayMetric, kind)) : <>
                {sortableHeading('actualTargetCount', '攻撃対象数')}{sortableHeading('finalAttack', METRIC_LABELS.finalAttack)}
                {sortableHeading('perAttack', ATTACK_LABELS[kind])}
                {kind === 'NORMAL' && NORMAL_RESULT_METRICS.map((metric) => sortableHeading(metric, metricLabel(metric, kind)))}
              </>}
              <th scope="col">状態</th>{!compact && <th scope="col" data-dc3-skip>個別条件</th>}
            </tr></thead>
            <tbody>{!loading && sortedResults.map((result) => {
              const { entry } = result
              const customized = Object.keys(overrides[entry.key] ?? {}).length > 0
              const information = skillInformation.get(entry.key)!
              return <tr key={entry.key} className="dc3-comparison-result-row" onClick={(event) => {
                if (event.target instanceof Element && event.target.closest('a, button, input, select, textarea')) return
                if (window.getSelection()?.toString()) return
                const trigger = event.currentTarget.querySelector<HTMLButtonElement>('[data-skill-description-trigger]')
                if (!trigger) return
                trigger.focus({ preventScroll: true })
                setDescription({ entry, trigger })
              }}>
                <th scope="row"><OperatorDetailLink operatorId={entry.skill.operatorId} className="skill-coarse-link">
                  {entry.skill.operatorName}
                </OperatorDetailLink></th>
                <td><button type="button" className="skill-coarse-description-trigger" aria-haspopup="dialog"
                  data-skill-description-trigger
                  aria-label={`${entry.skill.operatorName} S${entry.skill.skillIndex} ${entry.stageLabel}のスキル説明を表示`}
                  onClick={(event) => setDescription({ entry, trigger: event.currentTarget })}>
                  {compact ? entry.skill.skillIndex : `S${entry.skill.skillIndex}`}
                </button></td>
                {!compact && <td>{entry.skill.skillName}</td>}<td>{entry.stageLabel}</td>
                {showSkillInformation && SKILL_INFORMATION_COLUMNS.map(column => <td key={column.key}
                  className={column.numeric ? 'dc3-comparison-number' : 'dc3-comparison-skill-info-value'}>{information[column.key] ?? '—'}</td>)}
                <td>{result.damageType ? DAMAGE_TYPE_LABELS[result.damageType] ?? result.damageType : '—'}</td>
                {compact ? renderMetricCell(result, displayMetric) : <>
                  <td className="dc3-comparison-number">{result.actualTargetCount ?? '—'}</td>
                  {renderMetricCell(result, 'finalAttack')}
                  {renderMetricCell(result, 'perAttack')}
                  {kind === 'NORMAL' && NORMAL_RESULT_METRICS.map((metric) => renderMetricCell(result, metric))}
                </>}
                <td>{compact ? <button type="button" className="skill-coarse-description-trigger dc3-comparison-status-trigger" aria-haspopup="dialog"
                  data-condition-key={entry.key} aria-label={`${entry.skill.operatorName} S${entry.skill.skillIndex} ${entry.stageLabel}：${resultStatus(result, customized, target)}の詳細と個別条件`}
                  onClick={(event) => setDetail({ entry, trigger: event.currentTarget })}>{resultStatus(result, customized, target)}</button>
                  : resultStatus(result, customized, target)}</td>
                {!compact && <td data-dc3-skip><button type="button" className="skill-coarse-description-trigger" aria-haspopup="dialog" data-condition-key={entry.key}
                  aria-label={`${entry.skill.operatorName} S${entry.skill.skillIndex} ${entry.stageLabel}の個別条件`}
                  onClick={(event) => setDetail({ entry, trigger: event.currentTarget })}>{customized ? '変更済み' : '設定'}</button></td>}
              </tr>
            })}</tbody>
          </table>
        </div>}
    </section>
    {description && <SkillEffectModal skill={description.entry.skill} skillLevelIndex={description.entry.levelIndex}
      descriptionOnly onClose={closeDescription} title={descriptionTitle} parentLocation={RESULT_LOCATION}
      skillInformation={<ComparisonDetailTable dialogTitle={descriptionTitle} title="スキル情報"
        conditions={[buildLabel(description.entry), DAMAGE_THREE_OUTPUT_KIND_LABELS[description.entry.kind],
          ...(descriptionResult ? changedConditions(descriptionResult, overrides[description.entry.key]) : [])]}>
        <SkillInformationTable information={buildDamageCalculatorThreeSkillInformation(
          description.entry.structure, description.entry.skill, descriptionResult?.output,
        )} />
      </ComparisonDetailTable>}
      action={<a className="button" href={createDamageCalculatorThreeHash(description.entry.structure.basicInfo)}>
        {DC3_DETAIL_ITEM.label}を開く
      </a>} />}
    {detailResult && <ComparisonConditionsDialog result={detailResult} overrides={overrides[detailResult.entry.key]}
      enemyConditions={enemyConditions} precision={precision}
      target={target} common={common} formatNumber={formatNumber} focusMetric={detail?.focusMetric}
      onChange={updateCondition} onReset={resetConditions} onClose={closeDetail} />}
  </Dc3PageLayout>
}

function ComparisonDetailTable({ dialogTitle, title, conditions, focusRef, children }: {
  dialogTitle: string
  title: string
  conditions: readonly string[]
  focusRef?: Ref<HTMLHeadingElement>
  children: ReactNode
}) {
  const table = useRef<HTMLDivElement>(null)
  return <section className="dc3-comparison-detail-section" aria-label={title}>
    <PageOutputHeader band="section" segments={[RESULT_TITLE, dialogTitle, title]}
      actions={<Dc3OutputButton title={`${dialogTitle}の${title}`} target={table} conditions={conditions} />}>
      <h3 ref={focusRef} tabIndex={focusRef ? -1 : undefined}>{title}</h3>
    </PageOutputHeader>
    <div ref={table}>{children}</div>
  </section>
}

function ComparisonConditionsDialog({ result, overrides, enemyConditions, target, common, precision, formatNumber, focusMetric, onChange, onReset, onClose }: {
  result: DamageThreeComparisonResult
  overrides?: DamageThreeComparisonOverrides
  enemyConditions: readonly string[]
  precision: number
  target: TargetDisplay
  common: DamageThreeComparisonCommon
  formatNumber: (value: number | null) => string
  focusMetric?: AttackDetailMetric
  onChange: (key: string, value: ConditionValue) => void
  onReset: () => void
  onClose: () => void
}) {
  const attackDetailsRef = useRef<HTMLHeadingElement>(null)
  const { entry } = result
  const title = stageTitle(entry)
  const customized = Object.keys(overrides ?? {}).length > 0
  const conditions = [buildLabel(entry), DAMAGE_THREE_OUTPUT_KIND_LABELS[entry.kind], ...enemyConditions, ...changedConditions(result, overrides)]
  const formatCondition = (value: number) => Number.isFinite(value) ? String(value) : '—'
  const attackDetails = [
    {
      metric: 'finalAttack', heading: '攻撃内訳', valueLabel: '軽減前・1ヒット',
      rows: result.finalAttackDetails.map(({ attack, ...detail }) => ({ ...detail, value: attack })),
    },
    {
      metric: 'perHit', heading: '1ヒットダメージの内訳', valueLabel: '1ヒットダメージ',
      rows: result.perHitDetails.map(({ damage, ...detail }) => ({ ...detail, value: damage })),
    },
  ] as const
  const detailRows = [
    ['スキル名', entry.skill.skillName], ['段階', entry.stageLabel], ['出力型', DAMAGE_THREE_OUTPUT_KIND_LABELS[entry.kind]],
    ['属性', result.damageType ? DAMAGE_TYPE_LABELS[result.damageType] ?? result.damageType : '—'],
    ...ENEMY_FIELDS.map(({ key, label }) => [`敵の${label}`, formatCondition(common[key])]),
    ['敵の数', Number.isFinite(common.enemyCount) ? String(common.enemyCount) : '—'],
    ['攻撃対象数', result.actualTargetCount ?? '—'], ['ダメージの表示対象', target === 'single' ? '1体' : '全対象'],
    ...(entry.kind === 'NORMAL' ? [['集計範囲', '選択段階']] : []),
    ...(['finalAttack', 'perHit', 'perAttack', ...(entry.kind === 'NORMAL' ? NORMAL_RESULT_METRICS : [])] as Metric[])
      .map((metric) => [metricLabel(metric, entry.kind), formatMetricValue(result, metric, target, formatNumber)]),
    ...(entry.kind === 'NORMAL' && metricValue(result, 'totalDamage', target) === null && result.totalDamageReason
      ? [['総ダメージの未算出理由', result.totalDamageReason]] : []),
    ['状態', resultStatus(result, customized, target)], ['個別条件', customized ? '変更済み' : '既定値'],
  ]
  return <GoldenglowDetailModal className="dc3-comparison-dialog" title={title} parentLocation={RESULT_LOCATION}
    initialFocusRef={attackDetailsRef} closeLabel="詳細を閉じる" onClose={onClose}>
      <div className="dc3-comparison-dialog-body" role="region" aria-label="スキルの詳細と個別条件" tabIndex={0}>
        <div className="dc3-comparison-build">{buildLabel(entry)}</div>
        <ComparisonDetailTable dialogTitle={title} title="詳細" conditions={conditions}>
          <StructureTable caption="スキルの詳細と計算結果" headers={['項目', '内容']} className="dc3-comparison-detail-table">
            {detailRows.map(([label, value]) => <tr key={label}><th scope="row">{label}</th>
              <td className={/^[0-9,.]+$/.test(String(value)) ? 'dc3-comparison-number' : undefined}>{value}</td></tr>)}
          </StructureTable>
        </ComparisonDetailTable>
        {attackDetails.filter(({ rows }) => rows.length > 0).map(({ metric, heading, valueLabel, rows }) => {
          const showBranchConditions = rows.some(({ condition }) => condition !== null)
          return <ComparisonDetailTable key={metric} dialogTitle={title} title={heading} conditions={conditions}
            focusRef={focusMetric === metric ? attackDetailsRef : undefined}>
            <StructureTable caption={heading}
              headers={['攻撃', '属性', ...(showBranchConditions ? ['条件'] : []), valueLabel]}
              className="dc3-comparison-attack-detail-table">
              {rows.map(({ label, damageType, condition, value }, index) => <tr key={index}>
                <th scope="row">{label}</th><td>{DAMAGE_TYPE_LABELS[damageType] ?? damageType}</td>
                {showBranchConditions && <td>{condition ?? '—'}</td>}
                <td className="dc3-comparison-number">{formatNumber(value)}</td>
              </tr>)}
            </StructureTable>
          </ComparisonDetailTable>
        })}
        {result.elementalBuildups.length > 0 && <ComparisonDetailTable dialogTitle={title} title="元素損傷（HPダメージとは別）"
          conditions={conditions}>
          <ElementalBuildupTable precision={precision} groups={[{ label: entry.stageLabel, values: result.elementalBuildups }]} />
        </ComparisonDetailTable>}
        <PageOutputHeader band="section" segments={[RESULT_TITLE, title, '個別条件']}
          actions={<button type="button" className="filter-reset-button" disabled={!customized} onClick={onReset}>既定値に戻す</button>}>
          <h3>個別条件</h3>
        </PageOutputHeader>
        {result.fields.length ? <div className="skill-directory-filter-grid dc3-comparison-individual-fields">
          {result.fields.map((field) => <label key={field.key}><span>{field.label}</span>
            {field.kind === 'number' && !field.options?.length ? <input type="number" aria-label={field.label} min={field.min} max={field.max} step={field.step ?? 'any'}
              value={typeof field.value === 'number' && Number.isFinite(field.value) ? field.value : ''} disabled={field.locked}
              onChange={(event) => onChange(field.key, numberFromInput(event.target.value))} />
              : <select aria-label={field.label} value={String(field.value ?? '')} disabled={field.locked} onChange={(event) => {
                const options = field.options ?? [{ value: true, label: 'あり' }, { value: false, label: 'なし' }]
                const selected = options.find((option) => String(option.value) === event.target.value)
                if (selected) onChange(field.key, selected.value)
              }}>
                {(field.options ?? [{ value: true, label: 'あり' }, { value: false, label: 'なし' }]).map((option) =>
                  <option key={String(option.value)} value={String(option.value)}>{option.label}</option>)}
              </select>}
          </label>)}
        </div> : <div className="dc3-comparison-build">個別条件なし</div>}
        {result.errors.length > 0 && <div className="dc3-comparison-errors" role="alert">{result.errors.map((reason, index) => <p key={index}>{reason}</p>)}</div>}
        {result.notes.length > 0 && <>
          <PageOutputHeader band="section" segments={[RESULT_TITLE, title, '計算範囲']}><h3>計算範囲</h3></PageOutputHeader>
          <ul className="dc3-comparison-notes">{result.notes.map((note, index) => <li key={index}>{note}</li>)}</ul>
        </>}
      </div>
  </GoldenglowDetailModal>
}
