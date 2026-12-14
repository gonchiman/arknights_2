import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { classifySkill } from '../src/lib/classifier.ts'
import type { ExpandedOperatorSource } from '../src/lib/expandedCombatTypes.ts'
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

test('段階定義は初撃を選んだ条件と比較できない段階の境界を保存する', () => {
  const stages = collectSkillStageDefinitions([record('char_377_gdglow', 3)])
  const active = stages.find(row => row.stageId === 'active')!
  assert.equal(active.comparable, true)
  assert.equal(active.isExpectedValue, true)
  assert.equal(active.reason, null)
  const drone = active.fields.find(field => field.key === 'guard.droneState')!
  assert.equal(drone.value, 'FIRST')
  assert.deepEqual(drone.options?.map(option => option.value), ['FIRST', 'CAPPED'])
  assert.deepEqual(active.when, { key: 'guard.goldenglowExplosionMisses', comparison: 'LTE', value: 38 })
  const excluded = stages.find(row => !row.supported)!
  assert.equal(excluded.comparable, false)
  assert.deepEqual(excluded.when, { key: 'guard.goldenglowExplosionMisses', comparison: 'GTE', value: 39 })
  assert.match(excluded.reason!, /自爆/)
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
