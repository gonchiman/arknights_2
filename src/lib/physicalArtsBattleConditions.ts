import type { PhysicalArtsConditionRule } from './physicalArtsCondition.ts'

type States = PhysicalArtsConditionRule['states']

const reinforcement: States = [
  { id: 'unblocked', label: '援軍のブロックなし', values: { 'guard.target.blockedByOwnReinforcement': false } },
  { id: 'blocked', label: '援軍のブロック中', values: { 'guard.target.blockedByOwnReinforcement': true } },
]
const stun: States = [
  { id: 'stunned', label: '対象がスタン中', values: { 'guard.targetStunned': true } },
  { id: 'no-stun', label: 'スタンなし', values: { 'guard.targetStunned': false } },
]
const elaGround: States = [
  { id: 'ground', label: '地上・罠効果なし', values: { 'guard.elaTargetState': 'GROUND' } },
  { id: 'mine', label: '地上・罠効果中', values: { 'guard.elaTargetState': 'MINE' } },
]
const drone: States = [
  { id: 'non-drone', label: 'ドローン以外', values: { 'guard.targetDrone': false } },
  { id: 'drone', label: 'ドローン', values: { 'guard.targetDrone': true } },
]
const distance: States = [
  { id: 'melee', label: '近接攻撃', values: { 'guard.attackDistanceType': 'MELEE' } },
  { id: 'ranged', label: '遠距離攻撃', values: { 'guard.attackDistanceType': 'RANGED' } },
]

// HP1を残す上限だけを変える。重傷前の対象に固定し、ジューはHP割合も既定の25%に保つ。
function remainingHp(fixed: Record<string, number | boolean>): States {
  return [10000, 1000].map(hp => ({
    id: 'target-hp-' + hp, label: '敵の残りHP' + hp,
    values: { 'guard.targetCurrentHp': hp, 'guard.targetCriticallyWounded': false, ...fixed },
  }))
}

// 両方ともDC3の段階名が「発動1回」。自身のHPが30%以下で攻撃力上昇が上限に達する。
function hoshiHp(attack: string): States {
  return [
    { id: 'self-hp-100', label: attack + '・自身のHP100%', values: { 'guard.selfHpPercent': 100 } },
    { id: 'self-hp-30', label: attack + '・自身のHP30%以下', values: { 'guard.selfHpPercent': 30 } },
  ]
}

// 先頭は各段階のDC3既定値。条件間で変えるのは主攻撃に関わる1項目だけ。
export const battleConditions: readonly PhysicalArtsConditionRule[] = [
  { skillId: 'skchr_mlyss_1', stageIds: ['owner'], states: reinforcement },
  { skillId: 'skchr_mlyss_2', stageIds: ['owner'], states: reinforcement },
  { skillId: 'skchr_mlyss_3', stageIds: ['owner'], states: reinforcement },
  { skillId: 'skchr_closur_1', stageIds: ['active'], states: reinforcement },
  {
    // 狼は術追撃と防御無視を除くと主攻撃が同じなので分割しない。本人はブロック中が既定。
    skillId: 'skchr_vigil_3', stageIds: ['owner'],
    states: [reinforcement[1], reinforcement[0]].map(state => ({
      ...state, values: { ...state.values, 'guard.wolfCount': 2 },
    })),
  },
  { skillId: 'skchr_ash_2', stageIds: ['active'], states: stun },
  { skillId: 'skchr_blitz_1', stageIds: ['active'], states: stun },
  { skillId: 'skchr_blitz_2', stageIds: ['normal'], states: stun },
  {
    skillId: 'skchr_blkngt_2', stageIds: ['active'],
    states: [
      { id: 'asleep', label: '対象が睡眠中', values: { 'guard.targetAsleep': true } },
      { id: 'awake', label: '睡眠なし', values: { 'guard.targetAsleep': false } },
    ],
  },
  {
    skillId: 'skchr_aurora_2', stageIds: ['active'],
    states: [
      { id: 'no-freeze', label: '凍結なし', values: { 'guard.targetFrozen': false } },
      { id: 'frozen', label: '対象が凍結中', values: { 'guard.targetFrozen': true } },
    ],
  },
  {
    skillId: 'skchr_heyak_2', stageIds: ['active'],
    states: [
      { id: 'ground', label: '地上の対象', values: { 'guard.targetAirborne': false } },
      { id: 'airborne', label: '空中の対象', values: { 'guard.targetAirborne': true } },
    ],
  },
  { skillId: 'skchr_ela_1', stageIds: ['active'], states: elaGround },
  { skillId: 'skchr_ela_2', stageIds: ['active'], states: elaGround },
  { skillId: 'skchr_spikes_1', stageIds: ['active'], states: drone },
  { skillId: 'skchr_glacus_1', stageIds: ['active'], states: drone },
  { skillId: 'skchr_saga_2', stageIds: ['impact'], states: remainingHp({}) },
  { skillId: 'skchr_ju_1', stageIds: ['active'], states: remainingHp({ 'guard.targetHpPercent': 25 }) },
  {
    skillId: 'skchr_ju_2', stageIds: ['normal'],
    states: remainingHp({ 'guard.targetHpPercent': 25, 'guard.extraDamageMarkApplied': false }),
  },
  {
    skillId: 'skchr_prove_1', stageIds: ['active'],
    states: [
      { id: 'target-hp-100', label: '敵のHP100%', values: { 'guard.targetHpPercent': 100, 'guard.targetImmediatelyAhead': false } },
      { id: 'target-hp-1', label: '敵のHP1%', values: { 'guard.targetHpPercent': 1, 'guard.targetImmediatelyAhead': false } },
    ],
  },
  {
    skillId: 'skchr_humus_2', stageIds: ['active'],
    states: [
      { id: 'self-hp-high', label: '自身のHP80%以上', values: { 'guard.selfHpPercent': 100 } },
      { id: 'self-hp-mid', label: '自身のHP50%以上80%未満', values: { 'guard.selfHpPercent': 50 } },
      { id: 'self-hp-low', label: '自身のHP50%未満', values: { 'guard.selfHpPercent': 1 } },
    ],
  },
  { skillId: 'skchr_hsgma2_2', stageIds: ['strike'], states: hoshiHp('3連撃') },
  { skillId: 'skchr_hsgma2_2', stageIds: ['shield'], states: hoshiHp('盾の接触') },
  { skillId: 'skchr_frostl_1', stageIds: ['active'], states: distance },
  { operatorId: 'char_194_leto', skillId: 'skcom_quickattack[3]', stageIds: ['active'], states: distance },
  {
    skillId: 'skchr_excu_2', stageIds: ['active'],
    states: [
      { id: 'outside', label: '正面横3マスの外', values: { 'guard.targetInFrontalTiles': false } },
      { id: 'inside', label: '正面横3マスの内', values: { 'guard.targetInFrontalTiles': true } },
    ],
  },
  {
    // 位置で最低ダメージが変わる。低防御の敵だけでは差が出ない。
    skillId: 'skchr_acdrop_1', stageIds: ['active'],
    states: [
      { id: 'outside', label: '前方直線2マスの外', values: { 'guard.targetInForwardTwoTiles': false } },
      { id: 'inside', label: '前方直線2マスの内', values: { 'guard.targetInForwardTwoTiles': true } },
    ],
  },
  {
    skillId: 'skchr_ctable_2', stageIds: ['active'],
    states: [
      { id: 'not-blocking', label: '自身のブロックなし', values: { 'guard.selfBlocking': false } },
      { id: 'blocking', label: '自身がブロック中', values: { 'guard.selfBlocking': true } },
    ],
  },
  {
    skillId: 'skchr_lessng_3', stageIds: ['active'],
    states: [
      { id: 'unblocked', label: '味方のブロックなし', values: { 'guard.targetBlocked': false, 'guard.recentDamageTaken': false } },
      { id: 'blocked', label: '味方がブロック中', values: { 'guard.targetBlocked': true, 'guard.recentDamageTaken': false } },
    ],
  },
  {
    skillId: 'skchr_siege2_1', stageIds: ['active'],
    states: [
      { id: 'allies-0', label: '周囲8マスの味方0人', values: { 'guard.nearbyAllyCount': 0 } },
      { id: 'allies-8', label: '周囲8マスの味方8人', values: { 'guard.nearbyAllyCount': 8 } },
    ],
  },
  {
    // 初回窃取は攻撃力の変化順が未確認。窃取済みの生存対象が1体以上の段階に限る。
    skillId: 'skchr_ines_1', stageIds: ['stable'],
    states: [
      { id: 'stolen-1', label: '窃取済みの生存対象1体', values: { 'guard.aliveStolenTargets': 1 } },
      { id: 'stolen-5', label: '窃取済みの生存対象5体', values: { 'guard.aliveStolenTargets': 5 } },
    ],
  },
  {
    skillId: 'skchr_shu_3', stageIds: ['active'],
    states: [false, true].map(present => ({
      id: present ? 'occupied' : 'empty', label: present ? '育種マスに地上の敵あり' : '育種マスに地上の敵なし',
      values: { 'guard.groundEnemyOnSownTile': present, 'guard.fourSuiInSquad': false, 'guard.threeSameProfessionDeployed': false },
    })),
  },
]
