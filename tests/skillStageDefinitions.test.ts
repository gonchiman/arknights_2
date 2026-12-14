import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { classifySkill } from '../src/lib/classifier.ts'
import type { ExpandedOperatorSource } from '../src/lib/expandedCombatTypes.ts'
import { getOrderedDamageThreeAttributeEntries, getPhysicalArtsStageEntries } from '../src/lib/damageCalculatorThreeAttributeComparison.ts'
import { evaluateDamageThreeComparisonEntry } from '../src/lib/damageCalculatorThreeComparison.ts'
import { filterDamageThreeSkillEntries } from '../src/lib/damageThreeSkillFilters.ts'
import { evaluateSkillRankStageSample } from '../src/lib/damageThreeSkillRankStatistics.ts'
import { collectSkillStageDefinitions } from '../src/lib/skillStageDefinitions.ts'
import type { OperatorCombatProfile, RawSkillLevel, SkillRecord } from '../src/types/skill.ts'

// The reviewed fixtures exercise both legacy and recipe-backed DC3 stages without a game data cache.
const read = <T>(path: string): T => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'))
const arts = read<ExpandedOperatorSource[]>('../src/data/expandedArtsSources.json')
const { guards } = read<{ guards: { id: string; name: string; subProfessionId: string;
  skills: { skillId: string; skillIndex: number; raw: RawSkillLevel }[] }[] }>('./fixtures/sixStarGuardSources.json')
const profiles = read<{ operatorId: string; operatorProfile: OperatorCombatProfile }[]>('./fixtures/sixStarGuardProfiles.json')

function record(operatorId: string, skillIndex: number): SkillRecord {
  const caster = arts.find(source => source.operatorId === operatorId)
  const guard = guards.find(source => source.id === operatorId)
  const operatorName = caster?.operatorName ?? guard!.name
  const subProfessionId = caster?.subProfessionId ?? guard!.subProfessionId
  const { raw, skillId } = (caster ?? guard)!.skills.find(skill => skill.skillIndex === skillIndex)!
  return {
    id: `${operatorId}/${skillIndex}`, operatorId, operatorName, skillId, skillIndex, skillName: raw.name!,
    profession: caster?.profession ?? 'WARRIOR', professionLabel: caster ? '術師' : '前衛',
    rarity: caster?.rarity ?? 6, subProfessionId, subProfessionName: subProfessionId, nameInitial: 'OTHER',
    description: raw.description!, duration: raw.duration!, durationType: raw.durationType!, skillType: raw.skillType!,
    spType: raw.spData!.spType!, spCost: raw.spData!.spCost!, initSp: raw.spData!.initSp!, classification: classifySkill(raw),
    skillLevels: Array.from({ length: (caster?.skillLevelIndex ?? 9) + 1 }, () => structuredClone(raw)), raw,
    operatorProfile: caster?.profile ?? profiles.find(profile => profile.operatorId === operatorId)!.operatorProfile,
  }
}

test('操機術師は同一の主攻撃を初撃と上限到達に固定し、比較できない境界は分割しない', () => {
  const stages = collectSkillStageDefinitions([record('char_377_gdglow', 3)])
  assert.equal(stages.length, 3)
  const active = stages.find(row => row.key.endsWith(':first'))!
  const capped = stages.find(row => row.key.endsWith(':capped'))!
  assert.ok(active.stageGroupKey)
  assert.equal(active.stageGroupKey, capped.stageGroupKey)
  assert.equal(active.label, 'スキル中・初撃')
  assert.equal(capped.label, 'スキル中・上限到達')
  assert.deepEqual(capped.when, active.when)
  assert.equal(capped.fields.find(f => f.key === 'guard.goldenglowExplosionMisses')?.value, 0)
  const maximum = capped.fields.find(f => f.key === 'guard.droneState')!
  assert.deepEqual([maximum.defaultValue, maximum.value, maximum.locked], ['FIRST', 'CAPPED', true])
  assert.equal(active.comparable, true)
  assert.equal(active.isExpectedValue, true)
  assert.equal(active.reason, null)
  const drone = active.fields.find(field => field.key === 'guard.droneState')!
  assert.equal(drone.value, 'FIRST')
  assert.equal(drone.locked, true)
  assert.deepEqual(drone.options?.map(option => option.value), ['FIRST', 'CAPPED'])
  assert.deepEqual(active.when, { key: 'guard.goldenglowExplosionMisses', comparison: 'LTE', value: 38 })
  const excluded = stages.find(row => !row.supported)!
  assert.equal(excluded.comparable, false)
  assert.deepEqual(excluded.when, { key: 'guard.goldenglowExplosionMisses', comparison: 'GTE', value: 39 })
  assert.match(excluded.reason!, /自爆/)
})

test('物理・術の主攻撃に含む操機術師の9段階だけを展開し、通常のDC3入力を変更しない', () => {
  const skills = arts.filter(source => source.subProfessionId === 'funnel')
    .flatMap(source => source.skills.map(skill => record(source.operatorId, skill.skillIndex)))
  assert.equal(skills.length, 14)
  const original = getOrderedDamageThreeAttributeEntries(skills)
  const entries = getPhysicalArtsStageEntries(skills)
  assert.equal(entries.length, original.length + 9)
  const variants = entries.filter(entry => entry.stageGroupKey)
  assert.equal(variants.length, 18)
  assert.equal(new Set(variants.map(entry => entry.key)).size, 18)
  const selected = filterDamageThreeSkillEntries(entries,
    { kind: 'ALL', query: 'ゴールデングロー S3 上限到達', profession: 'ALL', rarity: 'ALL' })
  assert.equal(selected.length, 1)
  assert.equal(selected[0].droneState, 'CAPPED')
  const reference = { defense: 0, resistance: 0, enemyCount: 1 }
  for (const group of Map.groupBy(variants, entry => entry.stageGroupKey).values()) {
    const [first, capped] = group
    assert.deepEqual(group.map(entry => entry.droneState), ['FIRST', 'CAPPED'])
    const native = original.find(item => item.key === first.stageGroupKey)!
    const input = evaluateDamageThreeComparisonEntry(native, reference).fields.find(f => f.key === 'guard.droneState')!
    assert.deepEqual([input.value, input.locked], ['FIRST', false])
    const samples = group.map(entry => evaluateSkillRankStageSample(entry, [reference], 'excludeAttributeEffects')!)
    assert.equal(samples[0].stageGroupKey, samples[1].stageGroupKey)
    assert.ok(samples[1].cells[0].physical! > samples[0].cells[0].physical!)
    const state = evaluateDamageThreeComparisonEntry(capped, reference, { 'guard.droneState': 'FIRST' })
    assert.equal(state.fields.find(f => f.key === 'guard.droneState')?.value, 'CAPPED')
  }
})

test('発動回数の既定値と各段階で使う値、敵から取得する術耐性を区別する', () => {
  const stages = collectSkillStageDefinitions([record('char_293_thorns', 3)])
  assert.deepEqual(stages.map(row => {
    const count = row.fields.find(field => field.key === 'skillActivationCount')!
    return [row.label, row.when?.comparison, count.defaultValue, count.value, count.locked]
  }), [['初回', 'EQ', 1, 1, true], ['2回目以降', 'GTE', 1, 2, false]])
  assert.equal(stages[1].fields.find(field => field.key === 'enemyResistance')?.source, 'enemyResistance')
})

test('属性変更対応でも1回の主攻撃に換算できない段階は集計対象外とする', () => {
  const stage = collectSkillStageDefinitions([record('char_469_indigo', 2)]).find(row => row.stageId === 'bind')!
  assert.equal(stage.supported, true)
  assert.equal(stage.comparable, false)
  assert.match(stage.reason!, /継続ダメージ/)
})

test('レコードの並び順とJSONの往復で保存内容は変わらない', () => {
  const rows = [record('char_350_surtr', 3), record('char_377_gdglow', 3), record('char_293_thorns', 3)]
  const archive = collectSkillStageDefinitions(rows)
  assert.deepEqual(archive, collectSkillStageDefinitions(rows.reverse()))
  assert.deepEqual(archive, JSON.parse(JSON.stringify(archive)))
  assert.equal(archive.find(row => row.operatorId === 'char_350_surtr')?.label, '発動中')
  assert.deepEqual(collectSkillStageDefinitions([]), [])
})
