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
import { getStageWeightDenominators } from '../src/lib/skillStageWeights.ts'
import type { OperatorCombatProfile, RawSkillLevel, SkillRecord } from '../src/types/skill.ts'

// The reviewed fixtures exercise both legacy and recipe-backed DC3 stages without a game data cache.
const read = <T>(path: string): T => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'))
const arts = read<ExpandedOperatorSource[]>('../src/data/expandedArtsSources.json')
const melee = read<ExpandedOperatorSource[]>('../src/data/expandedMeleeSources.json')
const { guards } = read<{ guards: { id: string; name: string; subProfessionId: string;
  skills: { skillId: string; skillIndex: number; raw: RawSkillLevel }[] }[] }>('./fixtures/sixStarGuardSources.json')
const profiles = read<{ operatorId: string; operatorProfile: OperatorCombatProfile }[]>('./fixtures/sixStarGuardProfiles.json')

function record(operatorId: string, skillIndex: number): SkillRecord {
  const expanded = arts.find(source => source.operatorId === operatorId) ?? melee.find(source => source.operatorId === operatorId)
  const guard = guards.find(source => source.id === operatorId)
  const operatorName = expanded?.operatorName ?? guard!.name
  const subProfessionId = expanded?.subProfessionId ?? guard!.subProfessionId
  const { raw, skillId } = (expanded ?? guard)!.skills.find(skill => skill.skillIndex === skillIndex)!
  return {
    id: `${operatorId}/${skillIndex}`, operatorId, operatorName, skillId, skillIndex, skillName: raw.name!,
    profession: expanded?.profession ?? 'WARRIOR', professionLabel: expanded?.profession === 'CASTER' ? '術師' : '前衛',
    rarity: expanded?.rarity ?? 6, subProfessionId, subProfessionName: subProfessionId, nameInitial: 'OTHER',
    description: raw.description!, duration: raw.duration!, durationType: raw.durationType!, skillType: raw.skillType!,
    spType: raw.spData!.spType!, spCost: raw.spData!.spCost!, initSp: raw.spData!.initSp!, classification: classifySkill(raw),
    skillLevels: Array.from({ length: (expanded?.skillLevelIndex ?? 9) + 1 }, () => structuredClone(raw)), raw,
    operatorProfile: expanded?.profile ?? profiles.find(profile => profile.operatorId === operatorId)!.operatorProfile,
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

test('解放者は元段階ごとに同じ蓄積率を統合し、初回と再発動が同じ場合も上限と同じ場合も重複させない', () => {
  const expected = new Map([
    ['char_445_wscoot', [[20, 45, 100], [62.5, 100]]],
    ['char_486_takila', [[50, 100], [20, 50, 100]]],
    ['char_4064_mlynar', [[37.5, 75, 100], [37.5, 62.5, 100], [55, 100]]],
    ['char_1043_leizi2', [[0, 27.5, 100], [52.5, 100], [37.5, 90, 100]]],
  ])
  const reference = { defense: 100, resistance: 20, enemyCount: 1 }
  for (const [operatorId, skills] of expected) for (const [index, charges] of skills.entries()) {
    const skill = record(operatorId, index + 1)
    const originals = getOrderedDamageThreeAttributeEntries([skill])
    const entries = getPhysicalArtsStageEntries([skill])
    const groups = originals.filter(entry => entry.capability.supported)
    assert.equal(groups.length, skill.skillId === 'skchr_leizi2_3' ? 2 : 1)
    assert.deepEqual(entries.filter(e => !e.capability.supported), originals.filter(e => !e.capability.supported))
    const variants = entries.filter(e => e.capability.supported)
    assert.deepEqual(getStageWeightDenominators(variants), variants.map(() => groups.length * charges.length))
    for (const native of groups) {
      const rows = variants.filter(e => e.stageGroupKey === native.key)
      assert.deepEqual(rows.map(e => e.liberatorCharge?.percent), charges)
      for (const term of ['初回最速', '再発動最速', '最大蓄積']) {
        assert.equal(filterDamageThreeSkillEntries(rows,
          { kind: 'ALL', query: term, profession: 'ALL', rarity: 'ALL' }).length, 1)
      }
      for (const [i, row] of rows.entries()) {
        const percent = charges[i]
        const result = evaluateDamageThreeComparisonEntry(row, reference,
          { 'guard.traitChargePercent': 99, 'guard.overcharged': percent !== 100 })
        assert.deepEqual(result.errors, [])
        const charge = result.fields.find(field => field.key === 'guard.traitChargePercent')!
        assert.deepEqual([charge.value, charge.locked], [percent, true])
        if (skill.skillId === 'skchr_takila_2') {
          const oc = result.fields.find(field => field.key === 'guard.overcharged')!
          assert.deepEqual([oc.value, oc.locked], [percent === 100, true])
        }
        const manual = evaluateDamageThreeComparisonEntry(native, reference, { 'guard.traitChargePercent': percent })
        assert.equal(manual.fields.find(field => field.key === 'guard.traitChargePercent')?.locked, false)
        assert.equal(result.perAttack, manual.perAttack)
      }
    }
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
