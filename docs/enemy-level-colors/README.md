# 敵区分の共通配色

## 対象と使い方

通常敵・エリート・ボス・未分類を色で区別する場合に使う。ステータス名を色で区別する場合は[ステータス指標の共通配色](../stat-metric-colors/README.md)を使う。グラフの軸が防御力と術耐性でも、円が敵区分を示す場合は敵区分の色を使う。

指標色を保って通常敵とエリートを積み上げるヒストグラムと、[敵ステータスのランク分布](../normal-elite-rank-spawns/README.md)の構成比グラフには、[指標色の濃淡](../stat-metric-colors/README.md#通常敵とエリートの積み上げ)を使う。

[EnemyLevelColors.css](../../src/components/EnemyLevelColors.css) を [index.css](../../src/index.css) から読み込む。色値はこの CSS で管理し、表示順やフィルターの選択数によらず区分で決める。画面、凡例、出力プレビュー、PNG で同じ定義を使う。通常敵・エリート・ボスにはメダル配色の「標準」を使う。

| 敵区分 | 色と模様 | CSS 変数 |
| --- | --- | --- |
| 通常敵 | ブロンズ | `--enemy-level-normal` |
| エリート | シルバー | `--enemy-level-elite` |
| ボス | ゴールド | `--enemy-level-boss` |
| 未分類 | 薄いグレーの斜線 | `--enemy-level-unknown`、背景は `--enemy-level-hatch` |

- 系列の親に `enemy-level-normal`、`enemy-level-elite`、`enemy-level-boss` のいずれかを付け、点や線に `currentColor` を指定する。既存の図で塗りや線だけを指定する場合は対応する CSS 変数を参照する。
- 未分類は等級の順序に含めない。背景には斜線を使い、SVG の点は [EnemyLevelHatch](../../src/components/EnemyLevelHatch.tsx) を同じ SVG に置いて図ごとに異なる ID を渡す。欠損値、耐性なし、比較対象外は、それぞれの状態に応じた表示を維持する。
- 区分名と凡例または直接ラベルを併用する。図に応じて点の形、線幅、不透明度を調整できる。小さい文字は濃くするか本文色を使い、色見本とマークは区分色のままにする。

## 適用箇所

- 耐久力比較ラボの[バブルチャート](../../src/components/NormalEliteBubbleChart.tsx)、[箱ひげ図](../../src/components/NormalEliteBoxplot.tsx)、[標準化ステータス比較](../../src/components/NormalEliteStandardizedChart.tsx)。バブルチャートでは分析版 v2 からボスを選択できる。[分析版 v3 の「合算」](../normal-elite-bubbles/README.md#分析版-v3)では、1 区分のときはその区分の色、2 区分のときは紫、3 区分のときは「全敵」として濃いグレーを使う。ほかの図は通常敵とエリートを比較する。
- [敵統計の散布図・個体プロット・箱ひげ図の外れ値](../../src/components/EnemyStatisticsPanel.tsx)、[回帰診断](../../src/components/EnemyRegressionDiagnostics.tsx)、[敵データベースの区分枠](../../src/components/EnemyDatabase.tsx)は [EnemyAnalysis.css](../../src/components/EnemyAnalysis.css) で参照する。[耐性保有率](../../src/components/EnemyImmunityRatios.tsx)は耐性ありの部分を区分別に塗る。
- [経路図](../../src/components/InkPavilionRouteBoard.tsx)の[敵区分の割合帯 v2](../ink-pavilion/README.md#敵区分の割合帯-v2)と凡例。出現口を表す線と、保存済みの旧版の縞模様は既存の配色を維持する。
- 条件の左右、オペレーターの職業、別の属性などを色で示す図には適用しない。

## 見本と変更時の確認

[通常敵・エリート・ボスの確認用 PNG（分析版 v2）](../normal-elite-bubbles/examples/main-v2.png) は、[防御力・術耐性別の出現割合](../normal-elite-bubbles/README.md)の初期状態から「ボス」を追加し、「グラフ出力」でダウンロードしたもの。分析版 v3 で同じ 3 色を確認するときは「区分別」で 3 区分を選び、全範囲、防御力 100・術耐性 10 とする。色以外の値はこの見本の条件に依存する。

[防御力の箱ひげ図](../normal-elite-stats/examples/main-defense-boxplot-v2.png)はメインストーリー・出現回数・箱とひげ、[標準化後の平均値](../normal-elite-standardized/examples/main-mean-chart-v1.png)はメインストーリー・出現回数・平均値で保存した確認用 PNG。いずれも通常敵とエリートの2区分で、バブルチャートと色をそろえる。

変更時は実画面と保存した PNG で区分名と色の対応を確認する。表示範囲を狭めても色や割合の分母が変わらないこと、未分類の斜線と「耐性なし」を区別できることを確認する。配色のみの変更では分析版を更新しない。
