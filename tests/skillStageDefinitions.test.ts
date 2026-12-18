import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { classifySkill } from '../src/lib/classifier.ts'
import type { ExpandedOperatorSource } from '../src/lib/expandedCombatTypes.ts'
import { evaluateDamageThreeAttributeComparison, getOrderedDamageThreeAttributeEntries, getPhysicalArtsStageEntries } from '../src/lib/damageCalculatorThreeAttributeComparison.ts'
import { evaluateDamageThreeComparisonEntry } from '../src/lib/damageCalculatorThreeComparison.ts'
import { evaluateDamageThreePairedAttacks } from '../src/lib/damageCalculatorThreeAttributeTables.ts'
import { filterDamageThreeSkillEntries } from '../src/lib/damageThreeSkillFilters.ts'
import { evaluateSkillRankStageSample } from '../src/lib/damageThreeSkillRankStatistics.ts'
import { collectSkillStageDefinitions } from '../src/lib/skillStageDefinitions.ts'
import { getStageWeightDenominators } from '../src/lib/skillStageWeights.ts'
import { physicalArtsConditionRules } from '../src/lib/physicalArtsCondition.ts'
import { getPhysicalArtsEnemyDamageStageLabel } from '../src/lib/physicalArtsEnemyDamage.ts'
import type { OperatorCombatProfile, RawSkillLevel, SkillRecord } from '../src/types/skill.ts'

// The reviewed fixtures exercise both legacy and recipe-backed DC3 stages without a game data cache.
const read = <T>(path: string): T => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'))
const arts = read<ExpandedOperatorSource[]>('../src/data/expandedArtsSources.json')
const melee = read<ExpandedOperatorSource[]>('../src/data/expandedMeleeSources.json')
const sources = [arts, melee, ...['Caster', 'Ranged', 'Special', 'Summon', 'Support'].map(name =>
  read<ExpandedOperatorSource[]>('../src/data/expanded' + name + 'Sources.json'))].flat()
const { guards } = read<{ guards: { id: string; name: string; subProfessionId: string;
  skills: { skillId: string; skillIndex: number; raw: RawSkillLevel }[] }[] }>('./fixtures/sixStarGuardSources.json')
const profiles = read<{ operatorId: string; operatorProfile: OperatorCombatProfile }[]>('./fixtures/sixStarGuardProfiles.json')

function record(operatorId: string, skillIndex: number): SkillRecord {
  const expanded = sources.find(source => source.operatorId === operatorId)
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

test('強化・戦闘条件は指定した主攻撃だけを分割し、手動DC3の結果と一致する', () => {
  const records = [
    ...sources.map(({ operatorId, skills }) => ({ operatorId, skills })),
    ...guards.map(({ id, skills }) => ({ operatorId: id, skills })),
  ].flatMap(({ operatorId, skills }) => skills.filter(skill =>
    physicalArtsConditionRules.some(rule => skill.skillId === rule.skillId))
    .map(skill => record(operatorId, skill.skillIndex)))
  const native = getOrderedDamageThreeAttributeEntries(records)
  const entries = getPhysicalArtsStageEntries(records)
  const covered = new Set<string>()
  const pairs = [{ defense: 0, resistance: 0 }, { defense: 450, resistance: 30 }, { defense: 4000, resistance: 90 }]
  for (const rule of physicalArtsConditionRules) {
    const targets = native.filter(row => row.skill.skillId === rule.skillId &&
      (!rule.operatorId || row.skill.operatorId === rule.operatorId) && rule.stageIds.includes(row.stageId))
    assert.equal(targets.length, rule.stageIds.length, rule.skillId)
    for (const original of targets) {
      assert.ok(!covered.has(original.key), original.key)
      covered.add(original.key)
      const group = entries.filter(entry => entry.stageGroupKey === original.key)
      assert.deepEqual(group.map(e => e.conditionState), rule.states)
      const common = { ...pairs[1], enemyCount: 1 }
      const baseline = evaluateDamageThreeComparisonEntry(original, common)
      const results = new Set<string>()
      for (const [i, row] of group.entries()) {
        const { values, label } = rule.states[i]
        assert.ok(getPhysicalArtsEnemyDamageStageLabel(row).endsWith('・' + label))
        // A conflicting user input must not replace a fixed state, even for 0 or false.
        const other = rule.states[(i + 1) % group.length].values
        const actual = evaluateDamageThreeComparisonEntry(row, common, other)
        assert.deepEqual(actual.errors, [], row.key)
        for (const [key, value] of Object.entries(values)) {
          const field = actual.fields.find(f => f.key === key)!
          assert.deepEqual([field.value, field.locked], [value, true], row.key + ' ' + key)
          const manual = baseline.fields.find(f => f.key === key)!
          assert.equal(manual.locked, false)
          if (i === 0) assert.equal(manual.value, value)
        }
        const sample = evaluateSkillRankStageSample(row, pairs, 'excludeAttributeEffects')!
        const manual = evaluateDamageThreePairedAttacks({
          entry: original, enemyCount: 1, overrides: values, excludeAttributeEffects: true,
        }, pairs)
        assert.deepEqual(manual.errors, [], row.key)
        assert.deepEqual(sample.cells, manual.cells, row.key)
        results.add(JSON.stringify(manual.cells))
      }
      assert.equal(results.size, group.length, original.key)
    }
  }
  assert.deepEqual(new Set(entries.filter(e => e.conditionState).map(e => e.stageGroupKey)), covered)
  for (const entry of native.filter(e => !covered.has(e.key))) {
    assert.deepEqual(entries.find(e => e.key === entry.key), entry)
  }
  const found = filterDamageThreeSkillEntries(entries,
    { kind: 'ALL', query: 'エイヤフィヤトラ S1 2回目以降', profession: 'ALL', rarity: 'ALL' })
  assert.equal(found.length, 1)
  assert.equal(found[0].conditionState?.values['guard.skillActivationCount'], 2)
})

test('ファントムS2は攻撃前の残数10回から1回を等分し、手動DC3では消費後も確認できる', () => {
  const skill = record('char_250_phatom', 2)
  const [native] = getOrderedDamageThreeAttributeEntries([skill])
  const stages = getPhysicalArtsStageEntries([skill])
  const remaining = [10, 9, 8, 7, 6, 5, 4, 3, 2, 1]
  assert.deepEqual(stages.map(s => s.key), remaining.map(n => native.key + ':remaining-' + n))
  assert.deepEqual(stages.map(s => s.conditionState?.values['guard.remainingStacks']), remaining)
  assert.ok(stages.every(s => s.stageGroupKey === native.key))
  assert.deepEqual(getStageWeightDenominators(stages), remaining.map(() => 10))
  const manual = evaluateDamageThreeComparisonEntry(native, { defense: 0, resistance: 0, enemyCount: 1 },
    { 'guard.remainingStacks': 0 })
  assert.deepEqual(manual.errors, [])
  const field = manual.fields.find(f => f.key === 'guard.remainingStacks')!
  assert.deepEqual([field.value, field.locked], [0, false])
})

test('ブレイズS3は打撃の半票を8等分し、爆発と手動DC3の入力を維持する', () => {
  const skill = record('char_017_huang', 3)
  const [cut, burst] = getOrderedDamageThreeAttributeEntries([skill])
  const stages = getPhysicalArtsStageEntries([skill])
  const hits = stages.filter(s => s.stageGroupKey === cut.key)
  assert.equal(hits.length, 8)
  assert.deepEqual(stages, [...hits, burst])
  assert.deepEqual(getStageWeightDenominators(stages), [...Array(8).fill(16), 2])
  const key = 'guard.currentAtkBonus'
  const common = { defense: 450, resistance: 30, enemyCount: 1 }
  const manual = evaluateDamageThreeComparisonEntry(cut, common).fields.find(f => f.key === key)!
  assert.deepEqual([manual.value, manual.locked], [0.8, false])
  for (const [index, hit] of hits.entries()) {
    const step = index + 1
    assert.equal(hit.key, cut.key + ':hit-' + step)
    assert.equal(getPhysicalArtsEnemyDamageStageLabel(hit), 'スキル中・第' + step + '打')
    const fixed = evaluateDamageThreeComparisonEntry(hit, common, { [key]: 0.8 })
    const field = fixed.fields.find(f => f.key === key)!
    const bonus = 0.8 * step / 9
    assert.deepEqual([field.value, field.locked], [bonus, true])
    assert.deepEqual(fixed.errors, [])
    assert.equal(fixed.perAttack, evaluateDamageThreeComparisonEntry(cut, common, { [key]: bonus }).perAttack)
  }
  const missing = structuredClone(skill)
  missing.skillLevels[cut.levelIndex].blackboard = []
  assert.equal(getPhysicalArtsStageEntries([missing]).find(e => e.stageId === 'normal')?.capability.supported, false)
})

test('ハルカS2は発動回数と治療方法を4等分し、DC3の手入力・S3と自動算出の扱いを変えない', () => {
  const skill = record('char_4202_haruka', 2)
  const skills = [skill, record('char_4202_haruka', 3)]
  const native = getOrderedDamageThreeAttributeEntries(skills)
  const measured = native.find(e => e.stageId === 'measured')!
  const entries = getPhysicalArtsStageEntries(skills)
  const variants = entries.filter(e => e.stageGroupKey === measured.key)
  assert.deepEqual(entries.filter(e => !e.stageGroupKey), native.filter(e => e !== measured))
  assert.deepEqual(getStageWeightDenominators(variants), [4, 4, 4, 4])
  assert.deepEqual(variants.map(e => e.conditionState!.label), [
    '初回発動・通常治療', '初回発動・シャボン玉破裂', '2回目以降・通常治療', '2回目以降・シャボン玉破裂',
  ])
  const key = 'guard.harukaActualHealing'
  const common = { defense: 0, resistance: 0, enemyCount: 1 }
  const baseline = evaluateDamageThreeComparisonEntry(measured, common)
  assert.equal(baseline.perAttack, 200)
  assert.equal(baseline.fields.find(field => field.key === key)?.locked, false)
  for (const [i, entry] of variants.entries()) {
    const amount = [401.25, 133.75, 561.75, 187.25][i]
    const hit = amount * 2
    const result = evaluateDamageThreePairedAttacks({
      entry, enemyCount: 1, overrides: { [key]: 100 },
    }, [common, { defense: 100, resistance: 50 }])
    assert.deepEqual(result.errors, [])
    const field = result.reference.fields.find(f => f.key === key)!
    assert.deepEqual([field.locked, field.value], [true, amount])
    assert.deepEqual(result.cells, [{ physical: hit, arts: hit }, { physical: hit - 100, arts: hit / 2 }])
    assert.equal(evaluateDamageThreeComparisonEntry(measured, common, { [key]: amount }).perAttack, hit)
  }
  // Do not silently substitute the manual default if a healing source is missing.
  const missing = structuredClone(skill)
  missing.operatorProfile.talents = []
  assert.ok(!getPhysicalArtsStageEntries([missing]).find(e => e.stageId === 'measured')!.capability.supported)
})

test('サガS2とジューS1・S2の属性比較だけでHP1残しを外し、通常のDC3は残りHPで制限する', () => {
  const common = { defense: 0, resistance: 20, enemyCount: 1 }
  for (const [id, index, attack] of [
    ['char_362_saga', 2, 2460], ['char_4221_ju', 1, 2650], ['char_4221_ju', 2, 2120],
  ] as const) {
    const skill = record(id, index)
    const comparable = getPhysicalArtsStageEntries([skill]).filter(entry => entry.capability.supported)
    assert.equal(comparable.length, 1)
    const [entry] = comparable
    assert.equal(entry.stageGroupKey, undefined)
    assert.ok(!entry.key.includes('target-hp-'))
    const overrides = { 'guard.targetCurrentHp': 1000 }
    for (const excludeAttributeEffects of [true, false]) {
      const paired = evaluateDamageThreePairedAttacks({ entry, enemyCount: 1, overrides, excludeAttributeEffects }, [common])
      assert.deepEqual(paired.errors, [], entry.key)
      assert.deepEqual(paired.cells, [{ physical: attack, arts: attack * 0.8 }])
      assert.equal(paired.reference.fields.some(f => f.key === 'guard.targetCurrentHp'), false)
      assert.equal(paired.reference.output?.guard?.evaluations.some(e => e.item === '対象ごとのダメージ上限' && e.status === 'APPLIED'), false)
      assert.equal(paired.reference.fields.find(f => f.key === 'guard.targetCriticallyWounded')?.locked, true)
    }
    const comparison = evaluateDamageThreeAttributeComparison({ entry, common, overrides, targetType: 'ARTS', axis: 'resistance' })
    assert.deepEqual(comparison.errors, [])
    assert.deepEqual([comparison.original.perAttack, comparison.changed?.perAttack], [attack, attack * 0.8])
    const native = evaluateDamageThreeComparisonEntry(entry, common, overrides)
    assert.equal(native.perAttack, 999)
    assert.equal(native.fields.find(f => f.key === 'guard.targetCurrentHp')?.value, 1000)
    const atOne = { 'guard.targetCurrentHp': 1 }
    assert.equal(evaluateDamageThreeComparisonEntry(entry, common, atOne).perAttack, 0)
    const paired = evaluateDamageThreePairedAttacks({ entry, enemyCount: 1, overrides: atOne }, [common])
    assert.deepEqual(paired.cells, [{ physical: attack, arts: attack * 0.8 }])
    const wounded = evaluateDamageThreePairedAttacks({
      entry, enemyCount: 1, overrides: { 'guard.targetCriticallyWounded': true },
    }, [common])
    assert.ok(wounded.errors.some(error => error.includes('重傷')))
  }
})

test('残りHPの上限を外しても発動条件・倍率に使うHP割合と対象外の非致死攻撃は維持する', () => {
  const [ju] = getPhysicalArtsStageEntries([record('char_4221_ju', 1)])
  const pair = { defense: 0, resistance: 0 }
  const compare = (percent: number) => evaluateDamageThreePairedAttacks({
    entry: ju, enemyCount: 1, overrides: { 'guard.targetHpPercent': percent },
  }, [pair])
  assert.deepEqual(compare(50).errors, [])
  assert.ok(compare(51).errors.some(error => error.includes('50%')))
  const [first, low] = getPhysicalArtsStageEntries([record('char_145_prove', 1)]).filter(entry => entry.conditionState)
  assert.deepEqual([first, low].map(entry => entry.conditionState!.values['guard.targetHpPercent']), [100, 1])
  const [saga] = getPhysicalArtsStageEntries([record('char_362_saga', 3)]).filter(entry => entry.stageId === 'first')
  const kept = evaluateDamageThreePairedAttacks({
    entry: saga, enemyCount: 1, overrides: { 'guard.targetCurrentHp': 100 },
  }, [pair])
  assert.deepEqual(kept.cells, [{ physical: 99, arts: 99 }])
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
