import { useEffect, useMemo, useRef, useState } from 'react'
import { getOrderedDamageThreeAttributeEntries, type DamageThreeAttributeEntry } from '../lib/damageCalculatorThreeAttributeComparison'
import { getAdvantageOutcome } from '../lib/damageThreeSkillRankStatistics'
import { getEnemyCountWeight, type EnemyHistogramCounts } from '../lib/enemyHistogramCounts'
import { EMPTY_ENEMY_PICKER_RANGES, filterEnemyPickerRows } from '../lib/enemyPicker'
import { sortEnemyRows } from '../lib/enemyTableSort'
import { openGraphExport, readGraphExportDraft } from '../lib/graphExportDraft'
import { HOME_LINK, PHYSICAL_ARTS_ENEMY_DAMAGE_ITEM, PHYSICAL_ARTS_LAB_ITEM } from '../lib/navigation'
import {
  evaluatePhysicalArtsEnemyDamage, hasPhysicalArtsEnemyDamageStats,
  PHYSICAL_ARTS_ENEMY_DAMAGE_AGGREGATION_VERSION, PHYSICAL_ARTS_ENEMY_DAMAGE_VERSION,
} from '../lib/physicalArtsEnemyDamage'
import {
  groupEnemyDamageOperators, selectionForEnemyDamageEntry, selectionForEnemyDamageOperator, selectionForEnemyDamageSkill,
  type EnemyDamageSelection,
} from '../lib/physicalArtsEnemyDamageSelection'
import { getSkillLevelLabel } from '../lib/skillJsonAnalysis'
import { useEnemyAggregation } from '../lib/useEnemyAggregation'
import type { EnemyRecord } from '../types/enemy'
import type { SkillRecord } from '../types/skill'
import { EnemyAggregationStatus } from './EnemyAggregationSelector'
import { GoldenglowDetailModal } from './GoldenglowDetailModal'
import { OpenImageOutputButton } from './OutputImageSaveButton'
import { PageBreadcrumbs } from './PageBreadcrumbs'
import { PageLayout, PageOutputHeader } from './PageLayout'
import { formatEnemyDamageValue, PhysicalArtsEnemyDamageChart } from './PhysicalArtsEnemyDamageChart'
import { PhysicalArtsEnemyDamageOperatorPicker } from './PhysicalArtsEnemyDamageOperatorPicker'
import { TableSortHeader, type TableSort } from './TableSortHeader'
import './PhysicalArtsEnemyDamagePage.css'

const CONDITIONS = '比較条件'
const RESULT = 'ダメージ比較'
const EFFECTS = '属性限定効果を除外'
const PARENTS = [HOME_LINK, PHYSICAL_ARTS_LAB_ITEM]
const ADDRESS_PARENTS = PARENTS.map(parent => parent.label)
const PAGE_TITLE = PHYSICAL_ARTS_ENEMY_DAMAGE_ITEM.label
const CONDITIONS_ADDRESS = [...ADDRESS_PARENTS, PAGE_TITLE, CONDITIONS]
const EMPTY_ENEMIES: readonly EnemyRecord[] = []
const PICKER_PAGE_SIZE = 15
const ENEMY_INDEX_ORDER = new Intl.Collator('ja', { numeric: true })
const ENEMY_PICKER_COLUMNS = [
  ['name', '敵名'], ['index', '図鑑番号'], ['defense', '防御力'], ['resistance', '術耐性'], ['spawns', '出現回数'],
] as const
type EnemyPickerColumn = (typeof ENEMY_PICKER_COLUMNS)[number][0]
type PickerKind = 'operator' | 'enemy'

interface DamageChoiceOption {
  id: string
  label: string
  disabledReason?: string | null
}

function skillName(entry: DamageThreeAttributeEntry) {
  const { operatorName, skillIndex, skillName } = entry.skill
  return `${operatorName} S${skillIndex} ${skillName}`
}

function stageLabel(entry: DamageThreeAttributeEntry) {
  return entry.stageId === 'active' && entry.stageLabel === '通常' ? '発動中' : entry.stageLabel
}

function skillTraining(entry: DamageThreeAttributeEntry) {
  return [
    `昇進${entry.phaseIndex} Lv${entry.operatorLevel}`,
    getSkillLevelLabel(entry.levelIndex, entry.skill.skillLevels.length),
  ].join(' · ')
}

function enemyLabel(enemy: EnemyRecord) {
  return enemy.index ? `${enemy.name}（${enemy.index}）` : enemy.name
}

function statLabel(value: number | null) {
  return value !== null && Number.isFinite(value) ? formatEnemyDamageValue(value) : '—'
}

function EnemySelectionDialog({ selectedId, counts, findOptions, onSelect, onClose }: {
  selectedId?: string
  counts: EnemyHistogramCounts
  findOptions: (query: string) => EnemyRecord[]
  onSelect: (id: string) => void
  onClose: () => void
}) {
  const [query, setQuery] = useState('')
  const [limit, setLimit] = useState(PICKER_PAGE_SIZE)
  const [sort, setSort] = useState<TableSort<EnemyPickerColumn> | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const options = useMemo(() => {
    const candidates = findOptions(query)
    if (!sort) return candidates

    const direction = sort.direction === 'asc' ? 1 : -1
    if (sort.key === 'spawns') return candidates.sort((left, right) => (
      getEnemyCountWeight(left.id, 'SPAWNS', counts) - getEnemyCountWeight(right.id, 'SPAWNS', counts)
    ) * direction)
    if (sort.key === 'index') return candidates.sort((left, right) => {
      if (!left.index) return right.index ? 1 : 0
      if (!right.index) return -1
      return ENEMY_INDEX_ORDER.compare(left.index, right.index) * direction
    })
    return sortEnemyRows(candidates, { key: sort.key, direction: sort.direction })
  }, [counts, findOptions, query, sort])
  const visible = options.slice(0, limit)

  function changeSort(key: EnemyPickerColumn) {
    setSort(current => ({
      key,
      direction: current?.key === key
        ? (current.direction === 'asc' ? 'desc' : 'asc')
        : (key === 'name' || key === 'index' ? 'asc' : 'desc'),
    }))
  }

  return <GoldenglowDetailModal title="敵を選択" closeLabel="敵を選択を閉じる" className="physical-arts-damage-picker"
    parentLocation={CONDITIONS_ADDRESS} onClose={onClose} initialFocusRef={input}>
    <label className="physical-arts-damage-search"><span>敵名・図鑑番号・内部ID</span>
      <input ref={input} type="search" value={query} onChange={event => {
        setQuery(event.currentTarget.value)
        setLimit(PICKER_PAGE_SIZE)
      }} />
    </label>
    <table className="physical-arts-damage-picker-table" aria-label="敵の候補">
      <colgroup>
        <col /><col className="physical-arts-damage-picker-value-column" />
        <col className="physical-arts-damage-enemy-stat-column" span={2} /><col className="physical-arts-damage-picker-value-column" />
      </colgroup>
      <thead><tr>{ENEMY_PICKER_COLUMNS.map(([key, label]) => <TableSortHeader key={key} label={label}
        sortKey={key} sort={sort} onSort={changeSort}
        className={key === 'name' || key === 'index' ? undefined : 'physical-arts-damage-picker-number'} />)}</tr></thead>
      <tbody>
        {visible.length ? visible.map(candidate => {
          const isCurrent = candidate.id === selectedId
          const canSelect = hasPhysicalArtsEnemyDamageStats(candidate.stats)
          const selectionLabel = `${enemyLabel(candidate)}を選択`
          return <tr key={candidate.id} className={isCurrent ? 'is-selected' : undefined} aria-disabled={!canSelect}
            onClick={canSelect ? () => onSelect(candidate.id) : undefined}>
            <th scope="row" className="physical-arts-damage-picker-name">
              <button type="button" aria-current={isCurrent ? 'true' : undefined} disabled={!canSelect}
                aria-label={canSelect ? selectionLabel : `${selectionLabel}（防御力または術耐性を比較に使用できません）`}>
                {candidate.name}
              </button>
            </th>
            <td>{candidate.index || '—'}</td>
            <td className="physical-arts-damage-picker-number">{statLabel(candidate.stats.defense)}</td>
            <td className="physical-arts-damage-picker-number">{statLabel(candidate.stats.magicResistance)}</td>
            <td className="physical-arts-damage-picker-number">{statLabel(getEnemyCountWeight(candidate.id, 'SPAWNS', counts))}</td>
          </tr>
        }) : <tr><td className="physical-arts-damage-picker-empty" colSpan={ENEMY_PICKER_COLUMNS.length}>
          <span role="status">該当する敵はいません。</span>
        </td></tr>}
      </tbody>
    </table>
    {limit < options.length && <button type="button" className="button secondary" onClick={() => setLimit(limit + PICKER_PAGE_SIZE)}>
      さらに表示
    </button>}
  </GoldenglowDetailModal>
}

function DamageChoiceButtons({ title, options, selectedId, onSelect }: {
  title: string
  options: readonly DamageChoiceOption[]
  selectedId?: string | null
  onSelect: (id: string) => void
}) {
  return <div className="physical-arts-damage-choice-row">
    <span className="physical-arts-damage-meta">{title}</span>
    <div className="physical-arts-damage-choices" role="group" aria-label={title}>
      {options.map(option => <div className="physical-arts-damage-choice" key={option.id}>
        <button type="button" className="button secondary" aria-pressed={selectedId === option.id}
          disabled={!!option.disabledReason} onClick={() => onSelect(option.id)}>
          {option.label}
        </button>
        {option.disabledReason && <small className="physical-arts-damage-meta">{option.disabledReason}</small>}
      </div>)}
    </div>
  </div>
}

export default function PhysicalArtsEnemyDamagePage({ rows, operatorAppellations, loading, skillError, onRetrySkills, exportReturn }: {
  rows: SkillRecord[]
  operatorAppellations: ReadonlyMap<string, string>
  loading: boolean
  skillError: string | null
  onRetrySkills: () => void
  exportReturn?: string
}) {
  const [initial] = useState(() => {
    const state = exportReturn ? readGraphExportDraft(exportReturn)?.returnView : undefined
    return state?.tab === 'enemy-damage-comparison' ? state : undefined
  })
  const [requestedSelection, setRequestedSelection] = useState<EnemyDamageSelection>()
  const [enemyId, setEnemyId] = useState(initial?.enemyId)
  const [picker, setPicker] = useState<PickerKind | null>(null)
  const [exportFailed, setExportFailed] = useState(false)
  const exportButton = useRef<HTMLButtonElement>(null)
  const restoreFocus = useRef(Boolean(initial))
  const aggregation = useEnemyAggregation({ versionId: PHYSICAL_ARTS_ENEMY_DAMAGE_AGGREGATION_VERSION })
  const entries = useMemo(() => getOrderedDamageThreeAttributeEntries(rows), [rows])
  const operators = useMemo(() => groupEnemyDamageOperators(entries), [entries])
  const operatorRows = useMemo(() => operators.map(group => group.operator), [operators])
  const enemies = aggregation.data?.rows ?? EMPTY_ENEMIES
  const initialEntry = initial ? entries.find(item => item.key === initial.entryId && item.capability.supported) : entries.find(item =>
    item.capability.supported && item.skill.operatorId === 'char_350_surtr' && item.skill.skillIndex === 3 && item.stageId === 'active',
  ) ?? entries.find(item => item.capability.supported)
  const selection = requestedSelection ?? (initialEntry && selectionForEnemyDamageEntry(initialEntry))
  const operator = operators.find(item => item.operator.operatorId === selection?.operatorId)
  const skill = operator?.skills.find(item => item.key === selection?.skillKey)
  const entry = skill?.stages.find(item => item.key === selection?.entryId && item.capability.supported)
  const enemy = enemyId ? enemies.find(item => item.id === enemyId) : enemies.find(item =>
    item.id === 'enemy_1006_shield' && hasPhysicalArtsEnemyDamageStats(item.stats),
  ) ?? enemies.find(item => hasPhysicalArtsEnemyDamageStats(item.stats))
  const result = useMemo(() => entry && enemy ? evaluatePhysicalArtsEnemyDamage(entry, enemy.stats) : null, [entry, enemy])
  const comparison = result?.error === null ? result : null
  const label = `比較版 ${PHYSICAL_ARTS_ENEMY_DAMAGE_VERSION} · 敵集計 ${PHYSICAL_ARTS_ENEMY_DAMAGE_AGGREGATION_VERSION}`
  const missingSelection = !operators.length ? '比較できるスキルがありません。'
    : !operator ? 'オペレーターを選択してください。' : !skill ? 'スキルを選択してください。'
    : !entry ? 'スキルの段階を選択してください。' : '敵を選択してください。'

  useEffect(() => {
    if (comparison && restoreFocus.current && exportButton.current) {
      restoreFocus.current = false
      exportButton.current.focus({ preventScroll: true })
    }
  }, [comparison])

  function changeSelection(next: EnemyDamageSelection) {
    setRequestedSelection(next)
    setExportFailed(false)
  }

  function enemyOptions(query: string): EnemyRecord[] {
    const candidates = filterEnemyPickerRows(enemies, {
      variant: 'stats', levelType: 'ALL', ranges: EMPTY_ENEMY_PICKER_RANGES, damageType: 'ALL', query, searchOpen: true,
    })
    const normalized = query.normalize('NFKC').trim()
    const priority = (row: EnemyRecord) => normalized ? Number(row.name.normalize('NFKC') === normalized) : Number(row.id === enemy?.id)
    return candidates.sort((left, right) => priority(right) - priority(left))
  }

  function openOutput() {
    if (!entry || !enemy || !comparison) return
    setExportFailed(false)
    try {
      openGraphExport({ sourceLab: 'physical-arts', document: {
        kind: 'enemy-damage-comparison', title: `${skillName(entry)} × ${enemyLabel(enemy)}`,
        conditions: [`${skillTraining(entry)} · ${stageLabel(entry)}`, `防御力 ${statLabel(enemy.stats.defense)}`, `術耐性 ${statLabel(enemy.stats.magicResistance)}`],
        footerConditions: [label, EFFECTS, ...(comparison.isExpectedValue ? ['期待値'] : [])],
        physical: comparison.physical, arts: comparison.arts, unitLabel: comparison.unitLabel,
      }, returnView: {
        tab: 'enemy-damage-comparison', aggregationVersion: PHYSICAL_ARTS_ENEMY_DAMAGE_AGGREGATION_VERSION,
        entryId: entry.key, enemyId: enemy.id,
      } })
    } catch {
      setExportFailed(true)
    }
  }

  return <PageLayout page="physical-arts-enemy-damage" addressParents={ADDRESS_PARENTS} className="physical-arts-enemy-damage"
    settings={<>
      <PageOutputHeader band="breadcrumb"><PageBreadcrumbs parents={PARENTS} current={PAGE_TITLE} /></PageOutputHeader>
      <section className="physical-arts-damage-section" aria-label={CONDITIONS}>
        <PageOutputHeader band="section" segments={[CONDITIONS]}><h2>{CONDITIONS}</h2></PageOutputHeader>
        <div className="physical-arts-damage-conditions">
          <div>
            <span className="physical-arts-damage-meta">オペレーター</span>
            <div className="physical-arts-damage-selection"><strong>{operator?.operator.operatorName ?? '未選択'}</strong>
              <button type="button" className="button secondary" aria-haspopup="dialog"
                disabled={!operators.length || !!skillError} onClick={() => setPicker('operator')}>
                {operator ? 'オペレーターを変更' : 'オペレーターを選択'}
              </button>
            </div>
          </div>
          <div>
            <span className="physical-arts-damage-meta">敵</span>
            <div className="physical-arts-damage-selection"><strong>{enemy ? enemyLabel(enemy) : '未選択'}</strong>
              <button type="button" className="button secondary" aria-haspopup="dialog" aria-label={enemy ? '敵を変更' : '敵を選択'}
                disabled={!enemies.length} onClick={() => setPicker('enemy')}>{enemy ? '変更' : '選択'}</button>
            </div>
            {enemy && <dl className="physical-arts-damage-stats"><div><dt>防御力</dt><dd>{statLabel(enemy.stats.defense)}</dd></div>
              <div><dt>術耐性</dt><dd>{statLabel(enemy.stats.magicResistance)}</dd></div></dl>}
          </div>
        </div>
        {operator && <DamageChoiceButtons title="スキル" selectedId={selection?.skillKey}
          options={operator.skills.map(candidate => ({
            id: candidate.key, label: `S${candidate.index} ${candidate.name}`,
            disabledReason: candidate.stages.some(stage => stage.capability.supported) ? null : '属性比較に未対応',
          }))}
          onSelect={id => {
            if (id === skill?.key) return
            const nextSkill = operator.skills.find(item => item.key === id)
            if (nextSkill) changeSelection(selectionForEnemyDamageSkill(operator, nextSkill))
          }} />}
        {skill && (skill.stages.length > 1 ? <DamageChoiceButtons title="段階" selectedId={selection?.entryId}
          options={skill.stages.map(stage => ({
            id: stage.key, label: stageLabel(stage),
            disabledReason: stage.capability.supported ? null : stage.capability.reason ?? 'この段階は属性比較に未対応',
          }))}
          onSelect={id => {
            const nextStage = skill.stages.find(stage => stage.key === id && stage.capability.supported)
            if (nextStage && nextStage.key !== entry?.key) changeSelection(selectionForEnemyDamageEntry(nextStage))
          }} /> : entry && <div className="physical-arts-damage-choice-row"><span className="physical-arts-damage-meta">段階</span>
          <span>{stageLabel(entry)}</span></div>)}
        {entry && <p className="physical-arts-damage-meta">{skillTraining(entry)}</p>}
        <p className="physical-arts-damage-meta">{label} · {EFFECTS}</p>
      </section>
    </>}>
    <section className="physical-arts-damage-section" aria-label={RESULT}>
      <PageOutputHeader band="section" segments={[RESULT]} actions={comparison && !skillError && !aggregation.error &&
        <OpenImageOutputButton label="グラフ出力へ" onClick={openOutput} ref={exportButton} />}>
        <h2>{RESULT}</h2>
      </PageOutputHeader>
      {skillError ? <div className="enemy-aggregation-status" role="alert"><span>{skillError}</span>
        <button type="button" className="button secondary" onClick={onRetrySkills}>再読み込み</button>
      </div> : aggregation.loading || aggregation.error ? <EnemyAggregationStatus state={aggregation} />
        : loading ? <p role="status">スキルを読み込んでいます…</p>
        : !comparison ? <p role="status">{result?.error ?? missingSelection}</p>
        : <>
          <div className="physical-arts-damage-result-line">
            <span className="physical-arts-damage-meta">1体への{comparison.unitLabel}{comparison.isExpectedValue ? '（期待値）' : ''}</span>
            <output>{differenceLabel(comparison.physical, comparison.arts)}</output>
          </div>
          <PhysicalArtsEnemyDamageChart physical={comparison.physical} arts={comparison.arts} unitLabel={comparison.unitLabel} />
        </>}
      {exportFailed && <p role="alert">比較結果をグラフ出力に引き継げませんでした。</p>}
    </section>
    {picker === 'operator' && <PhysicalArtsEnemyDamageOperatorPicker operators={operatorRows} operatorAppellations={operatorAppellations}
      selectedOperatorId={selection?.operatorId} parentLocation={CONDITIONS_ADDRESS} onClose={() => setPicker(null)}
      onSelect={id => {
        const nextOperator = operators.find(item => item.operator.operatorId === id)
        if (nextOperator && id !== selection?.operatorId) changeSelection(selectionForEnemyDamageOperator(nextOperator))
        setPicker(null)
      }} />}
    {picker === 'enemy' && aggregation.data && <EnemySelectionDialog selectedId={enemy?.id} counts={aggregation.data.counts} findOptions={enemyOptions}
      onClose={() => setPicker(null)} onSelect={id => {
        setEnemyId(id)
        setExportFailed(false)
        setPicker(null)
      }} />}
  </PageLayout>
}

function differenceLabel(physical: number, arts: number) {
  const result = getAdvantageOutcome(physical, arts)
  if (result === 'ties') return '同じダメージ'
  const attribute = result === 'physicalWins' ? '物理' : '術'
  const difference = Math.abs(physical - arts)
  return difference < 0.001 ? `${attribute}が高い（差は0.001未満）` : `${attribute}が${formatEnemyDamageValue(difference)}高い`
}
