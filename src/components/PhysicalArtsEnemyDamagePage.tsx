import { useEffect, useMemo, useRef, useState } from 'react'
import { getOrderedDamageThreeAttributeEntries, type DamageThreeAttributeEntry } from '../lib/damageCalculatorThreeAttributeComparison'
import { getAdvantageOutcome } from '../lib/damageThreeSkillRankStatistics'
import { EMPTY_ENEMY_PICKER_RANGES, filterEnemyPickerRows } from '../lib/enemyPicker'
import { openGraphExport, readGraphExportDraft } from '../lib/graphExportDraft'
import { HOME_LINK, PHYSICAL_ARTS_ENEMY_DAMAGE_ITEM, PHYSICAL_ARTS_LAB_ITEM } from '../lib/navigation'
import { createOperatorNameMatcher } from '../lib/operatorSearchFilters'
import {
  evaluatePhysicalArtsEnemyDamage, hasPhysicalArtsEnemyDamageStats,
  PHYSICAL_ARTS_ENEMY_DAMAGE_AGGREGATION_VERSION, PHYSICAL_ARTS_ENEMY_DAMAGE_VERSION,
} from '../lib/physicalArtsEnemyDamage'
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
type PickerKind = 'skill' | 'enemy'

interface PickerOption {
  id: string
  label: string
  details: string
  disabledReason?: string | null
}

function skillName(entry: DamageThreeAttributeEntry) {
  const { operatorName, skillIndex, skillName } = entry.skill
  return `${operatorName} S${skillIndex} ${skillName}`
}

function skillDetails(entry: DamageThreeAttributeEntry) {
  const stage = entry.stageId === 'active' && entry.stageLabel === '通常' ? '発動中' : entry.stageLabel
  return [
    `昇進${entry.phaseIndex} Lv${entry.operatorLevel}`,
    getSkillLevelLabel(entry.levelIndex, entry.skill.skillLevels.length),
    stage,
  ].join(' · ')
}

function enemyLabel(enemy: EnemyRecord) {
  return enemy.index ? `${enemy.name}（${enemy.index}）` : enemy.name
}

function statLabel(value: number | null) {
  return value !== null && Number.isFinite(value) ? formatEnemyDamageValue(value) : '—'
}

function ComparisonPicker({ kind, selectedId, findOptions, onSelect, onClose }: {
  kind: PickerKind
  selectedId?: string
  findOptions: (query: string) => PickerOption[]
  onSelect: (id: string) => void
  onClose: () => void
}) {
  const [query, setQuery] = useState('')
  const [limit, setLimit] = useState(PICKER_PAGE_SIZE)
  const input = useRef<HTMLInputElement>(null)
  const options = useMemo(() => findOptions(query), [findOptions, query])
  const visible = options.slice(0, limit)
  const title = kind === 'skill' ? 'スキルを選択' : '敵を選択'
  const searchLabel = kind === 'skill' ? 'オペレーター名・スキル名・S番号' : '敵名・図鑑番号・内部ID'
  return <GoldenglowDetailModal title={title} closeLabel={`${title}を閉じる`} className="physical-arts-damage-picker"
    parentLocation={CONDITIONS_ADDRESS} onClose={onClose} initialFocusRef={input}>
    <label className="physical-arts-damage-search"><span>{searchLabel}</span>
      <input ref={input} type="search" value={query} onChange={event => {
        setQuery(event.currentTarget.value)
        setLimit(PICKER_PAGE_SIZE)
      }} />
    </label>
    {visible.length ? <ul className="physical-arts-damage-candidates" aria-label="候補">
      {visible.map(option => <li key={option.id}>
        <button type="button" aria-current={option.id === selectedId ? 'true' : undefined} disabled={!!option.disabledReason}
          onClick={() => onSelect(option.id)}>
          <strong>{option.label}</strong><small>{option.details}</small>
        </button>
        {option.disabledReason && <small className="physical-arts-damage-picker-reason">{option.disabledReason}</small>}
      </li>)}
    </ul> : <p role="status">該当する候補はありません。</p>}
    {limit < options.length && <button type="button" className="button secondary" onClick={() => setLimit(limit + PICKER_PAGE_SIZE)}>
      さらに表示
    </button>}
  </GoldenglowDetailModal>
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
  const [entryId, setEntryId] = useState(initial?.entryId)
  const [enemyId, setEnemyId] = useState(initial?.enemyId)
  const [picker, setPicker] = useState<PickerKind | null>(null)
  const [exportFailed, setExportFailed] = useState(false)
  const exportButton = useRef<HTMLButtonElement>(null)
  const restoreFocus = useRef(Boolean(initial))
  const aggregation = useEnemyAggregation({ versionId: PHYSICAL_ARTS_ENEMY_DAMAGE_AGGREGATION_VERSION })
  const entries = useMemo(() => getOrderedDamageThreeAttributeEntries(rows), [rows])
  const enemies = aggregation.data?.rows ?? EMPTY_ENEMIES
  const entry = entryId ? entries.find(item => item.key === entryId) : entries.find(item =>
    item.capability.supported && item.skill.operatorId === 'char_350_surtr' && item.skill.skillIndex === 3 && item.stageId === 'active',
  ) ?? entries.find(item => item.capability.supported)
  const enemy = enemyId ? enemies.find(item => item.id === enemyId) : enemies.find(item =>
    item.id === 'enemy_1006_shield' && hasPhysicalArtsEnemyDamageStats(item.stats),
  ) ?? enemies.find(item => hasPhysicalArtsEnemyDamageStats(item.stats))
  const result = useMemo(() => entry && enemy ? evaluatePhysicalArtsEnemyDamage(entry, enemy.stats) : null, [entry, enemy])
  const comparison = result?.error === null ? result : null
  const label = `比較版 ${PHYSICAL_ARTS_ENEMY_DAMAGE_VERSION} · 敵集計 ${PHYSICAL_ARTS_ENEMY_DAMAGE_AGGREGATION_VERSION}`

  useEffect(() => {
    if (comparison && restoreFocus.current && exportButton.current) {
      restoreFocus.current = false
      exportButton.current.focus({ preventScroll: true })
    }
  }, [comparison])

  function skillOptions(query: string): PickerOption[] {
    const matches = createOperatorNameMatcher(query)
    const candidates = entries.filter(candidate => matches(`${skillName(candidate)} ${skillDetails(candidate)}`,
      operatorAppellations.get(candidate.skill.operatorId)))
    if (!query.trim() && entry) candidates.sort((left, right) => Number(right.key === entry.key) - Number(left.key === entry.key))
    return candidates.map(candidate => ({
      id: candidate.key, label: skillName(candidate), details: skillDetails(candidate),
      disabledReason: candidate.capability.supported ? null : candidate.capability.reason ?? 'この段階は属性比較に未対応です。',
    }))
  }

  function enemyOptions(query: string): PickerOption[] {
    const candidates = filterEnemyPickerRows(enemies, {
      variant: 'stats', levelType: 'ALL', ranges: EMPTY_ENEMY_PICKER_RANGES, damageType: 'ALL', query, searchOpen: true,
    })
    const normalized = query.normalize('NFKC').trim()
    const priority = (row: EnemyRecord) => normalized ? Number(row.name.normalize('NFKC') === normalized) : Number(row.id === enemy?.id)
    candidates.sort((left, right) => priority(right) - priority(left))
    return candidates.map(candidate => ({
      id: candidate.id, label: enemyLabel(candidate),
      details: `防御力 ${statLabel(candidate.stats.defense)} · 術耐性 ${statLabel(candidate.stats.magicResistance)}`,
      disabledReason: hasPhysicalArtsEnemyDamageStats(candidate.stats) ? null : '防御力または術耐性の値がありません。',
    }))
  }

  function openOutput() {
    if (!entry || !enemy || !comparison) return
    setExportFailed(false)
    try {
      openGraphExport({ sourceLab: 'physical-arts', document: {
        kind: 'enemy-damage-comparison', title: `${skillName(entry)} × ${enemyLabel(enemy)}`,
        conditions: [skillDetails(entry), `防御力 ${statLabel(enemy.stats.defense)}`, `術耐性 ${statLabel(enemy.stats.magicResistance)}`,
          label, EFFECTS, ...(comparison.isExpectedValue ? ['期待値'] : [])],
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
      <PageOutputHeader><PageBreadcrumbs parents={PARENTS} current={PAGE_TITLE} /></PageOutputHeader>
      <section className="physical-arts-damage-section" aria-label={CONDITIONS}>
        <PageOutputHeader segments={[CONDITIONS]}><h2>{CONDITIONS}</h2></PageOutputHeader>
        <div className="physical-arts-damage-conditions">
          <div>
            <span className="physical-arts-damage-meta">スキル</span>
            <div className="physical-arts-damage-selection"><strong>{entry ? skillName(entry) : '未選択'}</strong>
              <button type="button" className="button secondary" aria-haspopup="dialog" aria-label={entry ? 'スキルを変更' : 'スキルを選択'}
                disabled={!entries.length || !!skillError} onClick={() => setPicker('skill')}>{entry ? '変更' : '選択'}</button>
            </div>
            {entry && <div className="physical-arts-damage-meta">{skillDetails(entry)}</div>}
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
        <p className="physical-arts-damage-meta">{label} · {EFFECTS}</p>
      </section>
    </>}>
    <section className="physical-arts-damage-section" aria-label={RESULT}>
      <PageOutputHeader segments={[RESULT]} actions={comparison && !skillError && !aggregation.error &&
        <OpenImageOutputButton label="グラフ出力へ" onClick={openOutput} ref={exportButton} />}>
        <h2>{RESULT}</h2>
      </PageOutputHeader>
      {skillError ? <div className="enemy-aggregation-status" role="alert"><span>{skillError}</span>
        <button type="button" className="button secondary" onClick={onRetrySkills}>再読み込み</button>
      </div> : aggregation.loading || aggregation.error ? <EnemyAggregationStatus state={aggregation} />
        : loading ? <p role="status">スキルを読み込んでいます…</p>
        : !comparison ? <p role="status">{result?.error ?? (!entries.length ? '比較できるスキルがありません。' : 'スキルと敵を選択してください。')}</p>
        : <>
          <div className="physical-arts-damage-result-line">
            <span className="physical-arts-damage-meta">1体への{comparison.unitLabel}{comparison.isExpectedValue ? '（期待値）' : ''}</span>
            <output>{differenceLabel(comparison.physical, comparison.arts)}</output>
          </div>
          <PhysicalArtsEnemyDamageChart physical={comparison.physical} arts={comparison.arts} unitLabel={comparison.unitLabel} />
        </>}
      {exportFailed && <p role="alert">比較結果をグラフ出力に引き継げませんでした。</p>}
    </section>
    {picker && <ComparisonPicker key={picker} kind={picker}
      selectedId={picker === 'skill' ? entry?.key : enemy?.id}
      findOptions={picker === 'skill' ? skillOptions : enemyOptions}
      onClose={() => setPicker(null)} onSelect={id => {
        if (picker === 'skill') setEntryId(id)
        else setEnemyId(id)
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
