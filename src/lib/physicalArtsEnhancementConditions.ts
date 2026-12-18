import type { PhysicalArtsConditionRule } from './physicalArtsCondition.ts'

// 転置3個で通常貯蔵は0個。S2の弾ごとの強化はDC3の斉射処理に任せる。
const veenStates: PhysicalArtsConditionRule['states'] = [
  { id: 'merged-0', label: '転置0個', values: { 'guard.veenMergedCharges': 0, 'guard.veenNormalCharges': 0 } },
  { id: 'merged-3', label: '転置3個', values: { 'guard.veenMergedCharges': 3, 'guard.veenNormalCharges': 0 } },
]

export const enhancementConditions: readonly PhysicalArtsConditionRule[] = [
  {
    skillId: 'skchr_logos_2', stageIds: ['attack'],
    states: [
      { id: 'lock-0', label: 'ロックオン強化0段階', values: { 'guard.logosLockStacks': 0, 'guard.logosAllDebuffed': true } },
      { id: 'lock-10', label: 'ロックオン強化10段階', values: { 'guard.logosLockStacks': 10, 'guard.logosAllDebuffed': true } },
    ],
  },
  {
    skillId: 'skchr_kichi_1', stageIds: ['active'],
    states: [
      { id: 'buff-0', label: '攻撃力上昇0回', values: { 'guard.attackBuffStacks': 0, 'guard.targetInFrontalTiles': false } },
      { id: 'buff-4', label: '攻撃力上昇4回', values: { 'guard.attackBuffStacks': 4, 'guard.targetInFrontalTiles': false } },
    ],
  },
  {
    skillId: 'skchr_swire2_1', stageIds: ['attack'],
    states: [
      { id: 'buff-0', label: '経済循環0回', values: { 'guard.swireAttackStacks': 0 } },
      { id: 'buff-8', label: '経済循環8回', values: { 'guard.swireAttackStacks': 8 } },
    ],
  },
  {
    // 反撃の累積数は今回の被弾による増加前の値。
    skillId: 'skchr_pianst_2', stageIds: ['normal', 'counter', 'finale'],
    states: [
      { id: 'stacks-0', label: '攻撃力累積0回', values: { 'guard.pianstStacks': 0 } },
      { id: 'stacks-10', label: '攻撃力累積10回', values: { 'guard.pianstStacks': 10 } },
    ],
  },
  {
    skillId: 'skchr_puzzle_2', stageIds: ['poison'],
    states: [
      { id: 'poison-1', label: '1重', values: { 'guard.poisonStacks': 1 } },
      { id: 'poison-10', label: '10重', values: { 'guard.poisonStacks': 10 } },
    ],
  },
  {
    skillId: 'skchr_phatom_2', stageIds: ['active'],
    // 特化3の強化10回を攻撃前の残数で評価する。消費後の通常攻撃は含めない。
    states: Array.from({ length: 10 }, (_, index) => {
      const remaining = 10 - index
      return {
        id: `remaining-${remaining}`, label: `強化残り${remaining}回`,
        values: { 'guard.remainingStacks': remaining },
      }
    }),
  },
  {
    skillId: 'skchr_billro_3', stageIds: ['active'],
    states: [
      { id: 'rise-100', label: '攻撃力上昇が上限に到達',
        values: { 'guard.currentAttackRisePercent': 100, 'guard.existingMarkStacks': 0, 'guard.overcharged': false } },
      { id: 'rise-0', label: '攻撃力上昇なし',
        values: { 'guard.currentAttackRisePercent': 0, 'guard.existingMarkStacks': 0, 'guard.overcharged': false } },
    ],
  },
  {
    // 睡眠終了時の倍率は5秒で上限に達する。
    skillId: 'skchr_titi_3', stageIds: ['wake', 'end'],
    states: [
      { id: 'sleep-5', label: '睡眠5秒', values: { 'guard.titiSleepSeconds': 5 } },
      { id: 'sleep-0', label: '睡眠0秒', values: { 'guard.titiSleepSeconds': 0 } },
    ],
  },
  {
    skillId: 'skchr_amgoat_1', stageIds: ['active'],
    states: [
      { id: 'first', label: '初回発動', values: { 'guard.skillActivationCount': 1 } },
      { id: 'repeat', label: '2回目以降', values: { 'guard.skillActivationCount': 2 } },
    ],
  },
  { skillId: 'skchr_veen_1', stageIds: ['volley'], states: veenStates },
  { skillId: 'skchr_veen_2', stageIds: ['volley'], states: veenStates },
  {
    skillId: 'skchr_ebnhlz_1', stageIds: ['active'],
    states: [
      { id: 'stored-0', label: '通常貯蔵0発', values: { 'guard.storedChargeCount': 0, 'guard.extraStoredChargeHeld': false } },
      { id: 'stored-3', label: '通常貯蔵3発', values: { 'guard.storedChargeCount': 3, 'guard.extraStoredChargeHeld': false } },
    ],
  },
  {
    // 換装後は消費2回以上が必要。両条件で既定の5回に固定する。
    skillId: 'skchr_hadiya_1', stageIds: ['active'],
    states: [
      { id: 'original', label: '戦術換装なし', values: { 'guard.tacticalReconfiguration': false, 'guard.costBuffStacks': 5 } },
      { id: 'reconfigured', label: '戦術換装あり', values: { 'guard.tacticalReconfiguration': true, 'guard.costBuffStacks': 5 } },
    ],
  },
  {
    skillId: 'skchr_judge_1', stageIds: ['active'],
    states: [
      { id: 'regular', label: '通常発動', values: { 'guard.overcharged': false } },
      { id: 'overcharged', label: 'オーバーチャージ', values: { 'guard.overcharged': true } },
    ],
  },
  {
    skillId: 'skchr_mantic_1', stageIds: ['active'],
    states: [
      { id: 'regular', label: '通常攻撃', values: { 'guard.stealthAttackReady': false } },
      { id: 'stealth', label: 'ステルス解除時の強化攻撃', values: { 'guard.stealthAttackReady': true } },
    ],
  },
]
