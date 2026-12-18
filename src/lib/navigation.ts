import { LAB_NOTEBOOK_TITLES, type LabNotebookKind } from './labNotebook.ts'
import { LAB_NOTE_NAMES } from './labNotebookFile.ts'
import {
  DC3_LEGACY_HASH, LAB_SCRIPT_HASH,
  createDamageCalculatorThreeHash, createLabNotebookHash, GG_S3_DISTRIBUTION_HASH, GRAPH_EXPORT_HASH, INK_PAVILION_HASH, LAB_HASHES, type LabId,
  NORMAL_ELITE_BUBBLES_HASH, NORMAL_ELITE_CONVERSION_HASH, NORMAL_ELITE_RANK_SPAWNS_HASH,
  NORMAL_ELITE_STANDARDIZED_HASH, NORMAL_ELITE_STATS_HASH,
  PHYSICAL_ARTS_ENEMY_DAMAGE_HASH, PHYSICAL_ARTS_ENEMY_DAMAGE_TOTALS_HASH, PHYSICAL_ARTS_ENEMY_STAT_LEVEL_HASH,
  PHYSICAL_ARTS_OPERATOR_COVERAGE_HASH, PHYSICAL_ARTS_RELATIVE_DAMAGE_MARGIN_HASH, PHYSICAL_ARTS_VOTES_HASH,
  PAGE_DEFAULTS_HASH, SKILL_STAGE_DEFINITIONS_HASH, type AppRoute,
} from './routes.ts'

export type NavigationPage = 'home' | 'operators' | 'operator-pca' | 'operator-wiki-views' | 'skills' | 'skill-classification' | 'talent-classification' | 'trait-classification' | 'trait-structure' | 'talent-structure' | 'skill-effects' | 'skill-summary' | 'skill-structure' | 'structure-coverage' | 'skill-json' | 'skill-kmeans' | 'skill-hdbscan' | 'skill-hierarchical' | 'code-analysis' | 'damage' | 'damage-two' | 'damage-three' | 'damage-three-coverage' | 'damage-three-comparison' | 'damage-verification' | 'comparison' | 'enemies' | 'enemy-analysis' | 'enemy-wiki-stats' | 'enemy-regression' | 'enemy-immunities' | 'enemy-defense-resistance' | 'enemy-map-coverage' | 'main-enemy-trends' | 'maps' | 'roguelike' | 'sources' | 'slide-maker' | 'goldenglow-home' | 'surtr-home' | 'surtr-s3' | 'surtr-s3-comparison' | 'surtr-skill-comparison' | 'surtr-total-damage' | 'surtr-duration' | 'surtr-remnant-attacks' | 'goldenglow-guide' | 'goldenglow-performance' | 'goldenglow-target-switch' | 'goldenglow-target-switch-two' | 'goldenglow-target-switch-three' | 'goldenglow-single-trial' | 'goldenglow-trial-benchmark'
  | 'operator-pca-two'
  | 'operator-sd'
  | 'enemies-2'
  | 'damage-three-attribute-comparison'
  | 'damage-three-power-by-year'
  | 'damage-three-skill-attribute-matrix'
  | 'attribute-effects'
  | 'physical-arts-comparison'
  | 'main-enemy-spawns'
  | 'enemy-rating-pairs'
  | 'enemy-defense-resistance-formula'
  | 'bar-chart-workbench'
  | 'graph-export'
  | 'page-defaults'
  | 'td-maps'
  | 'ink-pavilion'
  | 'skill-dps-analysis'
  | 'skill-numeric-statistics'
  | LabId
  | 'lab-notebook'
  | 'lab-script'
  | 'normal-elite-stats'
  | 'normal-elite-standardized'
  | 'normal-elite-conversion'
  | 'normal-elite-bubbles'
  | 'normal-elite-rank-spawns'
  | 'skill-stage-definitions'
  | 'gg-s3-distribution'
  | 'physical-arts-votes'
  | 'physical-arts-relative-damage-margin'
  | 'physical-arts-enemy-damage-totals'
  | 'physical-arts-operator-coverage'
  | 'physical-arts-enemy-damage'
  | 'physical-arts-enemy-stat-level'
  | 'dc3-home'
  | 'dc3-legacy'
  | 'archive'

export type NavigationSection = 'analysis' | 'operator-analysis' | 'information'

export type NavigationItem = {
  id: NavigationPage
  href: string
  label: string
  description: string
  section: NavigationSection
  children?: readonly NavigationItem[]
}

export type NavigationGroup = {
  label: string
  items: readonly NavigationItem[]
}

export const HOME_LINK = { label: 'ホーム', href: '#/' } as const

export const STANDARD_PAGE_TITLES = {
  home: HOME_LINK.label,
  ...LAB_NOTE_NAMES,
  'normal-elite-stats': 'ステータス比較',
  'normal-elite-standardized': '標準化ステータス比較',
  'normal-elite-conversion': '術耐性スケーリング',
  'normal-elite-bubbles': '防御力・術耐性別の出現割合',
  'normal-elite-rank-spawns': '敵ステータスのランク分布',
  'gg-s3-distribution': 'GG S3の攻撃倍率分布',
  'lab-notebook': LAB_NOTEBOOK_TITLES.notebook,
  'lab-script': LAB_NOTEBOOK_TITLES.script,
  'skill-stage-definitions': 'スキル段階定義',
  'physical-arts-votes': '出現敵に対する物理・術の得票',
  'physical-arts-relative-damage-margin': '出現敵に対する物理・術のダメージ差',
  'physical-arts-enemy-damage-totals': '出現敵への物理・術の合計ダメージ',
  'physical-arts-operator-coverage': '集計対象オペレーター',
  'physical-arts-enemy-damage': '敵別の物理・術ダメージ',
  'physical-arts-enemy-stat-level': '敵の防御力・術耐性の水準',
  'dc3-home': 'DC3',
  'dc3-legacy': 'Damage Calculator 3',
  'damage-three-comparison': '計算結果一覧',
  'damage-three': '計算詳細',
  'damage-three-coverage': '実装範囲',
  archive: '保管庫',
  'operator-wiki-views': 'オペレーター別 Wiki 集計',
  'operator-sd': 'オペレーターSD',
  'bar-chart-workbench': '棒グラフ作成',
  'graph-export': 'グラフ出力',
  'page-defaults': import.meta.env?.DEV ? '初期値管理' : '',
  'damage-three-power-by-year': '火力水準の比較',
  'skill-dps-analysis': 'スキルDPS分析',
  'skill-numeric-statistics': 'スキル数値分析',
  'enemies-2': '敵データベース2',
  'enemy-defense-resistance': '防御力と術耐性の対応',
  'main-enemy-spawns': 'メインストーリーの出現敵一覧',
  'enemy-rating-pairs': '防御力と術耐性の組み合わせ',
  'td-maps': 'TDマップ詳細',
  'ink-pavilion': '墨染めの書閣',
  'damage-three-skill-attribute-matrix': 'スキル別の物理・術ダメージ',
  'attribute-effects': '属性限定効果一覧',
} satisfies Partial<Record<AppRoute['view'], string>>

export function getStandardPageTitle(view: AppRoute['view']): string | undefined {
  const titles: Partial<Record<AppRoute['view'], string>> = STANDARD_PAGE_TITLES
  return titles[view]
}
export const GOLDENGLOW_HOME_LINK = { label: 'ゴールデングロー', href: '#/analysis/goldenglow' } as const
export const SURTR_HOME_LINK = { label: 'スルト', href: '#/analysis/surtr' } as const

export const DAMAGE_THREE_POWER_BY_YEAR_ITEM: NavigationItem = {
  id: 'damage-three-power-by-year',
  href: '#/damage-3/power-by-year',
  label: STANDARD_PAGE_TITLES['damage-three-power-by-year'],
  description: '',
  section: 'analysis',
}

export const SKILL_DPS_ANALYSIS_ITEM: NavigationItem = {
  id: 'skill-dps-analysis',
  href: '#/analysis/skills/dps-relationships',
  label: STANDARD_PAGE_TITLES['skill-dps-analysis'],
  description: '',
  section: 'analysis',
}

export const SKILL_NUMERIC_STATISTICS_ITEM: NavigationItem = {
  id: 'skill-numeric-statistics',
  href: '#/analysis/skills/statistics',
  label: STANDARD_PAGE_TITLES['skill-numeric-statistics'],
  description: '',
  section: 'analysis',
}

export const DAMAGE_THREE_SKILL_ATTRIBUTE_MATRIX_ITEM: NavigationItem = {
  id: 'damage-three-skill-attribute-matrix',
  href: '#/damage-3/skill-attribute-matrix',
  label: STANDARD_PAGE_TITLES['damage-three-skill-attribute-matrix'],
  description: '',
  section: 'analysis',
}

export const ENEMY_RATING_PAIRS_ITEM: NavigationItem = {
  id: 'enemy-rating-pairs',
  href: '#/analysis/enemies/rating-pairs',
  label: STANDARD_PAGE_TITLES['enemy-rating-pairs'],
  description: '',
  section: 'analysis',
}

export const ATTRIBUTE_EFFECTS_ITEM: NavigationItem = {
  id: 'attribute-effects',
  href: '#/analysis/skills/attribute-effects',
  label: STANDARD_PAGE_TITLES['attribute-effects'],
  description: '',
  section: 'analysis',
}

export const DAMAGE_VERIFICATION_ITEM: NavigationItem = {
  id: 'damage-verification',
  href: '#/analysis/damage-verification',
  label: 'ダメージ検証',
  description: '',
  section: 'analysis',
}

export const SURTR_ANALYSIS_ITEMS: readonly NavigationItem[] = [
  {
    id: 'surtr-s3',
    href: '#/analysis/surtr/s3',
    label: 'S3 DPS',
    description: '',
    section: 'operator-analysis',
  },
  {
    id: 'surtr-s3-comparison',
    href: '#/analysis/surtr/s3-comparison',
    label: 'S3 DPS比較（MOD・潜在）',
    description: '',
    section: 'operator-analysis',
  },
  {
    id: 'surtr-skill-comparison',
    href: '#/analysis/surtr/s2-s3-comparison',
    label: 'S2・S3 DPS比較',
    description: '',
    section: 'operator-analysis',
  },
  {
    id: 'surtr-duration',
    href: '#/analysis/surtr/duration',
    label: 'S3 継続時間',
    description: '',
    section: 'operator-analysis',
  },
  {
    id: 'surtr-total-damage',
    href: '#/analysis/surtr/total-damage',
    label: 'S3 総ダメージ',
    description: '',
    section: 'operator-analysis',
  },
  {
    id: 'surtr-remnant-attacks',
    href: '#/analysis/surtr/remnant-attacks',
    label: '余燼中の攻撃・ダメージ',
    description: '',
    section: 'operator-analysis',
  },
]

export const SURTR_HOME_ITEMS: readonly NavigationItem[] = [
  ...SURTR_ANALYSIS_ITEMS,
]

export const GOLDENGLOW_ANALYSIS_ITEMS: readonly NavigationItem[] = [
  {
    id: 'goldenglow-performance',
    href: '#/analysis/goldenglow/performance',
    label: 'スキルダメージ比較',
    description: 'モジュール・潜在比較',
    section: 'operator-analysis',
  },
  {
    id: 'goldenglow-guide',
    href: '#/analysis/goldenglow/explosion',
    label: '爆発分析',
    description: '爆発確率・期待値',
    section: 'operator-analysis',
  },
  {
    id: 'goldenglow-target-switch',
    href: '#/analysis/goldenglow/target-switch',
    label: 'ターゲット切替',
    description: '敵HP・切替時間',
    section: 'operator-analysis',
  },
  {
    id: 'goldenglow-target-switch-two',
    href: '#/analysis/goldenglow/target-switch-2',
    label: 'ターゲット切替2',
    description: '敵HP・スキル総ダメージ',
    section: 'operator-analysis',
  },
  {
    id: 'goldenglow-target-switch-three',
    href: '#/analysis/goldenglow/target-switch-3',
    label: 'ターゲット切替3',
    description: '敵HP・術耐性別のMOD比較表',
    section: 'operator-analysis',
  },
  {
    id: 'goldenglow-single-trial',
    href: '#/analysis/goldenglow/single-trial',
    label: '単発シミュレーション',
    description: '',
    section: 'operator-analysis',
  },
  {
    id: 'goldenglow-trial-benchmark',
    href: '#/analysis/goldenglow/trial-benchmark',
    label: '試行回数の調査',
    description: '試行回数・計算時間',
    section: 'operator-analysis',
  },
]

export const PHYSICAL_ARTS_LAB_ITEM: NavigationItem = {
  id: 'physical-arts-lab',
  href: LAB_HASHES['physical-arts-lab'],
  label: STANDARD_PAGE_TITLES['physical-arts-lab'],
  description: '',
  section: 'analysis',
}

export const PHYSICAL_ARTS_VOTES_ITEM: NavigationItem = {
  id: 'physical-arts-votes',
  href: PHYSICAL_ARTS_VOTES_HASH,
  label: STANDARD_PAGE_TITLES['physical-arts-votes'],
  description: '',
  section: 'analysis',
}

export const PHYSICAL_ARTS_OPERATOR_COVERAGE_ITEM: NavigationItem = {
  id: 'physical-arts-operator-coverage',
  href: PHYSICAL_ARTS_OPERATOR_COVERAGE_HASH,
  label: STANDARD_PAGE_TITLES['physical-arts-operator-coverage'],
  description: '',
  section: 'analysis',
}

export const PHYSICAL_ARTS_ENEMY_DAMAGE_TOTALS_ITEM: NavigationItem = {
  id: 'physical-arts-enemy-damage-totals',
  href: PHYSICAL_ARTS_ENEMY_DAMAGE_TOTALS_HASH,
  label: STANDARD_PAGE_TITLES['physical-arts-enemy-damage-totals'],
  description: '',
  section: 'analysis',
}

export const PHYSICAL_ARTS_RELATIVE_DAMAGE_MARGIN_ITEM: NavigationItem = {
  id: 'physical-arts-relative-damage-margin',
  href: PHYSICAL_ARTS_RELATIVE_DAMAGE_MARGIN_HASH,
  label: STANDARD_PAGE_TITLES['physical-arts-relative-damage-margin'],
  description: '',
  section: 'analysis',
  children: [PHYSICAL_ARTS_ENEMY_DAMAGE_TOTALS_ITEM],
}

export const PHYSICAL_ARTS_ENEMY_DAMAGE_ITEM: NavigationItem = {
  id: 'physical-arts-enemy-damage',
  href: PHYSICAL_ARTS_ENEMY_DAMAGE_HASH,
  label: STANDARD_PAGE_TITLES['physical-arts-enemy-damage'],
  description: '',
  section: 'analysis',
}

export const PHYSICAL_ARTS_ENEMY_STAT_LEVEL_ITEM: NavigationItem = {
  id: 'physical-arts-enemy-stat-level',
  href: PHYSICAL_ARTS_ENEMY_STAT_LEVEL_HASH,
  label: STANDARD_PAGE_TITLES['physical-arts-enemy-stat-level'],
  description: '',
  section: 'analysis',
}

const SKILL_STAGE_DEFINITIONS_ITEM: NavigationItem = {
  id: 'skill-stage-definitions',
  href: SKILL_STAGE_DEFINITIONS_HASH,
  label: STANDARD_PAGE_TITLES['skill-stage-definitions'],
  description: '',
  section: 'analysis',
}

export const PHYSICAL_ARTS_LAB_GROUPS: readonly NavigationGroup[] = [
  {
    label: '参照',
    items: [ATTRIBUTE_EFFECTS_ITEM, SKILL_STAGE_DEFINITIONS_ITEM, PHYSICAL_ARTS_OPERATOR_COVERAGE_ITEM],
  },
  {
    label: '分析',
    items: [
      { ...PHYSICAL_ARTS_VOTES_ITEM, children: [PHYSICAL_ARTS_RELATIVE_DAMAGE_MARGIN_ITEM] },
      { ...PHYSICAL_ARTS_ENEMY_DAMAGE_ITEM, children: [PHYSICAL_ARTS_ENEMY_STAT_LEVEL_ITEM] },
    ],
  },
]

export const PHYSICAL_ARTS_LAB_ITEMS = PHYSICAL_ARTS_LAB_GROUPS.flatMap(group => group.items)

const NORMAL_ELITE_LAB_ITEM: NavigationItem = {
  id: 'normal-elite-lab',
  href: LAB_HASHES['normal-elite-lab'],
  label: STANDARD_PAGE_TITLES['normal-elite-lab'],
  description: '',
  section: 'analysis',
}

export const NORMAL_ELITE_STANDARDIZED_ITEM: NavigationItem = {
  id: 'normal-elite-standardized',
  href: NORMAL_ELITE_STANDARDIZED_HASH,
  label: STANDARD_PAGE_TITLES['normal-elite-standardized'],
  description: '',
  section: 'analysis',
}

export const NORMAL_ELITE_CONVERSION_ITEM: NavigationItem = {
  id: 'normal-elite-conversion',
  href: NORMAL_ELITE_CONVERSION_HASH,
  label: STANDARD_PAGE_TITLES['normal-elite-conversion'],
  description: '',
  section: 'analysis',
}

export const NORMAL_ELITE_BUBBLES_ITEM: NavigationItem = {
  id: 'normal-elite-bubbles',
  href: NORMAL_ELITE_BUBBLES_HASH,
  label: STANDARD_PAGE_TITLES['normal-elite-bubbles'],
  description: '',
  section: 'analysis',
}

export const NORMAL_ELITE_RANK_SPAWNS_ITEM: NavigationItem = {
  id: 'normal-elite-rank-spawns',
  href: NORMAL_ELITE_RANK_SPAWNS_HASH,
  label: STANDARD_PAGE_TITLES['normal-elite-rank-spawns'],
  description: '',
  section: 'analysis',
}

export const NORMAL_ELITE_STATS_ITEM: NavigationItem = {
  id: 'normal-elite-stats',
  href: NORMAL_ELITE_STATS_HASH,
  label: STANDARD_PAGE_TITLES['normal-elite-stats'],
  description: '',
  section: 'analysis',
  children: [
    NORMAL_ELITE_STANDARDIZED_ITEM, NORMAL_ELITE_CONVERSION_ITEM, NORMAL_ELITE_BUBBLES_ITEM, NORMAL_ELITE_RANK_SPAWNS_ITEM,
  ],
}

export const NORMAL_ELITE_LAB_ITEMS: readonly NavigationItem[] = [NORMAL_ELITE_STATS_ITEM]

const MECH_ACCORD_LAB_ITEM: NavigationItem = {
  id: 'mech-accord-lab',
  href: LAB_HASHES['mech-accord-lab'],
  label: STANDARD_PAGE_TITLES['mech-accord-lab'],
  description: '',
  section: 'analysis',
}

export const MECH_ACCORD_LAB_ITEMS: readonly NavigationItem[] = [{
  id: 'gg-s3-distribution',
  href: GG_S3_DISTRIBUTION_HASH,
  label: STANDARD_PAGE_TITLES['gg-s3-distribution'],
  description: '',
  section: 'analysis',
}]

export const PHYSICAL_ARTS_CHILD_LABS: readonly NavigationItem[] = [NORMAL_ELITE_LAB_ITEM, MECH_ACCORD_LAB_ITEM]

export const LAB_PATHS = {
  'physical-arts-lab': [HOME_LINK, PHYSICAL_ARTS_LAB_ITEM],
  'normal-elite-lab': [HOME_LINK, PHYSICAL_ARTS_LAB_ITEM, NORMAL_ELITE_LAB_ITEM],
  'mech-accord-lab': [HOME_LINK, PHYSICAL_ARTS_LAB_ITEM, MECH_ACCORD_LAB_ITEM],
} as const satisfies Record<LabId, readonly { label: string; href: string }[]>

export function getLabNotebookItem(lab: LabId): NavigationItem {
  return {
    id: 'lab-notebook',
    href: createLabNotebookHash(lab),
    label: STANDARD_PAGE_TITLES['lab-notebook'],
    description: '',
    section: 'information',
  }
}

export const LAB_SCRIPT_ITEM: NavigationItem = {
  id: 'lab-script',
  href: LAB_SCRIPT_HASH,
  label: STANDARD_PAGE_TITLES['lab-script'],
  description: '',
  section: 'information',
}

export function labNotebookTarget(lab: LabId, kind: LabNotebookKind = 'notebook'): string {
  return `arknights-${kind}-${lab}`
}

export const DC3_HOME_ITEM: NavigationItem = {
  id: 'dc3-home',
  href: '#/dc3',
  label: STANDARD_PAGE_TITLES['dc3-home'],
  description: '',
  section: 'analysis',
}

export const DC3_PAGE_PARENTS = [HOME_LINK, DC3_HOME_ITEM] as const
export const DC3_RESULTS_ITEM = {
  id: 'damage-three-comparison', href: '#/damage-3/comparison',
  label: STANDARD_PAGE_TITLES['damage-three-comparison'], description: '', section: 'analysis',
} satisfies NavigationItem
export const DC3_DETAIL_ITEM = {
  id: 'damage-three', href: createDamageCalculatorThreeHash(),
  label: STANDARD_PAGE_TITLES['damage-three'], description: '', section: 'analysis',
} satisfies NavigationItem
export const DC3_COVERAGE_ITEM = {
  id: 'damage-three-coverage', href: '#/damage-3/coverage',
  label: STANDARD_PAGE_TITLES['damage-three-coverage'], description: '', section: 'analysis',
} satisfies NavigationItem
export const DC3_NAV_ITEMS = [DC3_RESULTS_ITEM, DC3_DETAIL_ITEM, DC3_COVERAGE_ITEM] as const
export const DC3_LEGACY_ITEM = {
  id: 'dc3-legacy', href: DC3_LEGACY_HASH,
  label: STANDARD_PAGE_TITLES['dc3-legacy'], description: '', section: 'analysis',
} satisfies NavigationItem

export const ARCHIVE_ITEM: NavigationItem = {
  id: 'archive',
  href: '#/archive',
  label: STANDARD_PAGE_TITLES.archive,
  description: '',
  section: 'information',
}

export const PRIMARY_NAV_GROUPS: readonly NavigationGroup[] = [
  { label: 'ラボ', items: [{ ...PHYSICAL_ARTS_LAB_ITEM, children: PHYSICAL_ARTS_CHILD_LABS }] },
  { label: '敵データ', items: [{
    id: 'main-enemy-spawns',
    href: '#/analysis/enemies/main-spawns',
    label: STANDARD_PAGE_TITLES['main-enemy-spawns'],
    description: '',
    section: 'analysis',
  }] },
  { label: 'オペレーターデータ', items: [{
    id: 'operator-wiki-views',
    href: '#/analysis/operators/wiki-views',
    label: STANDARD_PAGE_TITLES['operator-wiki-views'],
    description: '',
    section: 'analysis',
  }, {
    id: 'operator-sd',
    href: '#/operators/sd',
    label: STANDARD_PAGE_TITLES['operator-sd'],
    description: '',
    section: 'information',
  }] },
  { label: '', items: [DC3_HOME_ITEM, {
    id: 'graph-export', href: GRAPH_EXPORT_HASH, label: STANDARD_PAGE_TITLES['graph-export'],
    description: '', section: 'analysis',
  }, ARCHIVE_ITEM] },
  ...(import.meta.env?.DEV ? [{ label: '開発者ツール', items: [{
    id: 'page-defaults', href: PAGE_DEFAULTS_HASH, label: STANDARD_PAGE_TITLES['page-defaults'],
    description: '', section: 'information',
  }] }] satisfies NavigationGroup[] : []),
]

const OUTPUT_ITEMS: readonly NavigationItem[] = [
  {
    id: 'bar-chart-workbench',
    href: '#/charts/bar',
    label: STANDARD_PAGE_TITLES['bar-chart-workbench'],
    description: '',
    section: 'analysis',
  },
  {
    id: 'slide-maker',
    href: '#/slide-maker',
    label: 'スライド作成',
    description: '画像と字幕から解説用スライドを作成',
    section: 'information',
  },
]

const OPERATOR_ITEMS: readonly NavigationItem[] = [
  {
    id: 'operators',
    href: '#/operators',
    label: 'Operator Database',
    description: '基本情報・素質・モジュール一覧',
    section: 'analysis',
  },
  {
    id: 'operator-pca',
    href: '#/analysis/operators/pca',
    label: 'オペレーター主成分分析',
    description: '',
    section: 'analysis',
  },
  {
    id: 'operator-pca-two',
    href: '#/analysis/operators/pca-2',
    label: 'オペレーター主成分分析２',
    description: '',
    section: 'analysis',
  },
]

const SKILL_ITEMS: readonly NavigationItem[] = [
  {
    id: 'skills',
    href: '#/skills',
    label: 'All Skills',
    description: '全スキルの一覧と絞り込み',
    section: 'analysis',
  },
  {
    id: 'skill-classification',
    href: '#/skill-classification',
    label: 'スキル大分類',
    description: '',
    section: 'analysis',
  },
  {
    id: 'talent-classification',
    href: '#/talent-classification',
    label: '素質大分類',
    description: '',
    section: 'analysis',
  },
  {
    id: 'trait-classification',
    href: '#/trait-classification',
    label: '特性大分類',
    description: '',
    section: 'analysis',
  },
  {
    id: 'trait-structure',
    href: '#/trait-structure',
    label: '特性構造',
    description: '',
    section: 'analysis',
  },
  {
    id: 'talent-structure',
    href: '#/talent-structure',
    label: '素質構造',
    description: '',
    section: 'analysis',
  },
  {
    id: 'skill-effects',
    href: '#/skill-effects',
    label: 'Skill Effects',
    description: 'スキル説明文の効果解析',
    section: 'analysis',
  },
  {
    id: 'skill-summary',
    href: '#/skill-summary',
    label: 'スキル効果の分解',
    description: '原文から条件・対象・効果を整理',
    section: 'analysis',
  },
  {
    id: 'skill-structure',
    href: '#/skill-structure',
    label: 'スキル構造',
    description: '',
    section: 'analysis',
  },
  {
    id: 'structure-coverage',
    href: '#/structure-coverage',
    label: '大分類・構造化の実装範囲',
    description: '',
    section: 'analysis',
  },
  {
    id: 'skill-json',
    href: '#/skill-json',
    label: 'Skill JSON',
    description: 'blackboardの個別表示・キー一覧',
    section: 'analysis',
  },
  SKILL_DPS_ANALYSIS_ITEM,
  SKILL_NUMERIC_STATISTICS_ITEM,
]

export const SKILL_LEARNING_ITEMS: readonly NavigationItem[] = [
  {
    id: 'skill-kmeans',
    href: '#/analysis/skills/kmeans',
    label: 'K-means 学習ラボ',
    description: '',
    section: 'analysis',
  },
  {
    id: 'skill-hdbscan',
    href: '#/analysis/skills/hdbscan',
    label: 'HDBSCAN 学習ラボ',
    description: '',
    section: 'analysis',
  },
  {
    id: 'skill-hierarchical',
    href: '#/analysis/skills/hierarchical',
    label: '階層クラスタリング 学習ラボ',
    description: '',
    section: 'analysis',
  },
]

const REFERENCE_ITEMS: readonly NavigationItem[] = [
  {
    id: 'code-analysis',
    href: '#/analysis/code',
    label: 'GGのDAT解析',
    description: 'GG関連の名前・クラス・処理を調べる',
    section: 'analysis',
  },
  {
    id: 'sources',
    href: '#/sources',
    label: 'Data Sources',
    description: '利用データと参照元・算出方法',
    section: 'information',
  },
]

const DAMAGE_ITEMS: readonly NavigationItem[] = [
  {
    id: 'damage',
    href: '#/damage',
    label: 'Damage Calculator',
    description: '攻撃・スキルダメージ計算',
    section: 'analysis',
  },
  {
    id: 'damage-two',
    href: '#/damage-2',
    label: 'Damage Calculator 2',
    description: 'ダメージ・DPSテーブル',
    section: 'analysis',
  },
  DC3_LEGACY_ITEM,
  {
    id: 'damage-three-attribute-comparison',
    href: '#/damage-3/attribute-comparison',
    label: 'DC3 属性比較',
    description: '',
    section: 'analysis',
  },
  DAMAGE_THREE_POWER_BY_YEAR_ITEM,
  DAMAGE_THREE_SKILL_ATTRIBUTE_MATRIX_ITEM,
  {
    id: 'physical-arts-comparison',
    href: '#/damage-3/physical-arts-comparison',
    label: '物理・術ダメージ比較',
    description: '',
    section: 'analysis',
  },
  DAMAGE_VERIFICATION_ITEM,
  {
    id: 'comparison',
    href: '#/comparison',
    label: 'Build Comparison',
    description: '複数ビルドの重ね合わせ比較',
    section: 'analysis',
  },
]

const ENEMY_ITEMS: readonly NavigationItem[] = [
  {
    id: 'enemies',
    href: '#/enemies',
    label: '敵データベース',
    description: '敵の検索・ステータス・能力',
    section: 'analysis',
  },
  {
    id: 'enemies-2',
    href: '#/enemies-2',
    label: STANDARD_PAGE_TITLES['enemies-2'],
    description: '',
    section: 'analysis',
  },
  {
    id: 'enemy-analysis',
    href: '#/analysis/enemies',
    label: '敵の統計分析',
    description: '敵ステータスの分布・統計量',
    section: 'analysis',
  },
  {
    id: 'enemy-regression',
    href: '#/analysis/enemies/regression',
    label: '敵の重回帰分析',
    description: '',
    section: 'analysis',
  },
  {
    id: 'enemy-immunities',
    href: '#/analysis/enemies/immunities',
    label: '敵の状態異常耐性',
    description: '',
    section: 'analysis',
  },
  {
    id: 'enemy-defense-resistance',
    href: '#/analysis/enemies/defense-resistance',
    label: STANDARD_PAGE_TITLES['enemy-defense-resistance'],
    description: '',
    section: 'analysis',
  },
  ENEMY_RATING_PAIRS_ITEM,
  {
    id: 'enemy-defense-resistance-formula',
    href: '#/analysis/enemies/defense-resistance/formula',
    label: '防御力・術耐性の対応式',
    description: '',
    section: 'analysis',
  },
  {
    id: 'enemy-map-coverage',
    href: '#/analysis/enemies/maps',
    label: '集計マップ確認',
    description: '',
    section: 'analysis',
  },
  {
    id: 'main-enemy-trends',
    href: '#/analysis/enemies/main-trends',
    label: 'メイン敵ステータス推移',
    description: '章別の敵ステータス・平均と中央値',
    section: 'analysis',
  },
  {
    id: 'enemy-wiki-stats',
    href: '#/analysis/enemies/wiki-stats',
    label: '敵別 Wiki 閲覧数',
    description: '敵ページの閲覧数・コメント件数',
    section: 'analysis',
  },
]

const MAP_ITEMS: readonly NavigationItem[] = [
  {
    id: 'roguelike',
    href: '#/roguelike',
    label: '統合戦略',
    description: '',
    section: 'analysis',
  },
  {
    id: 'maps',
    href: '#/maps',
    label: 'マップデータベース',
    description: 'マップの検索・地形・出現する敵',
    section: 'analysis',
  },
  {
    id: 'td-maps',
    href: '#/maps/td',
    label: STANDARD_PAGE_TITLES['td-maps'],
    description: '泡影を穿つ碧雷のステージ・地形・出現敵',
    section: 'analysis',
  },
  {
    id: 'ink-pavilion',
    href: INK_PAVILION_HASH,
    label: STANDARD_PAGE_TITLES['ink-pavilion'],
    description: '',
    section: 'analysis',
  },
]

const OPERATOR_ANALYSIS_ITEMS: readonly NavigationItem[] = [
  {
    id: 'goldenglow-home',
    href: '#/analysis/goldenglow',
    label: 'ゴールデングロー',
    description: 'スキルダメージ・爆発・ターゲット切替',
    section: 'operator-analysis',
  },
  {
    id: 'surtr-home',
    ...SURTR_HOME_LINK,
    description: 'S3 DPS・継続時間・総ダメージ・余燼の分析',
    section: 'operator-analysis',
  },
]

export const ARCHIVE_NAV_GROUPS: readonly NavigationGroup[] = [
  { label: '敵', items: ENEMY_ITEMS },
  { label: 'ダメージ計算・比較', items: DAMAGE_ITEMS },
  { label: 'オペレーター', items: OPERATOR_ITEMS },
  { label: 'オペレーター個別分析', items: OPERATOR_ANALYSIS_ITEMS },
  { label: 'スキル・素質・特性', items: SKILL_ITEMS },
  { label: 'スキル学習', items: SKILL_LEARNING_ITEMS },
  { label: 'マップ・統合戦略', items: MAP_ITEMS },
  { label: 'グラフ・スライド作成', items: OUTPUT_ITEMS },
  { label: 'コード解析・資料', items: REFERENCE_ITEMS },
]

function collectNavigationItems(items: readonly NavigationItem[]): NavigationItem[] {
  const indexed = new Map<NavigationPage, NavigationItem>()
  function visit(item: NavigationItem) {
    if (indexed.has(item.id)) return
    indexed.set(item.id, item)
    item.children?.forEach(visit)
  }
  items.forEach(visit)
  return [...indexed.values()]
}

// Use the same hierarchy as the lab directories, including nested analysis pages.
const labPages: Record<LabId, readonly NavigationItem[]> = {
  'physical-arts-lab': PHYSICAL_ARTS_LAB_ITEMS,
  'normal-elite-lab': NORMAL_ELITE_LAB_ITEMS,
  'mech-accord-lab': MECH_ACCORD_LAB_ITEMS,
}
const labByPage = new Map<NavigationPage, LabId>()
for (const lab of Object.keys(labPages) as LabId[]) {
  for (const item of collectNavigationItems(labPages[lab])) labByPage.set(item.id, lab)
}

export function getLabForPage(page: NavigationPage): LabId | undefined {
  return labByPage.get(page)
}

export const APP_NAV_ITEMS: readonly NavigationItem[] = collectNavigationItems([
  ...PRIMARY_NAV_GROUPS.flatMap(group => group.items),
  ...PHYSICAL_ARTS_LAB_ITEMS,
  ...NORMAL_ELITE_LAB_ITEMS,
  ...MECH_ACCORD_LAB_ITEMS,
  ...DC3_NAV_ITEMS.map(item => ({ ...item, label: `${DC3_HOME_ITEM.label} ${item.label}` })),
  ...ARCHIVE_NAV_GROUPS.flatMap(group => group.items),
])
