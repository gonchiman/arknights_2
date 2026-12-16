# DC3の画面と画像出力

ホームの「DC3」から、次の3ページを開く。各ページのパンくず、見出し帯、アドレスコピーは [Dc3PageLayout](../../src/components/Dc3PageLayout.tsx) と [PageLayout](../../src/components/PageLayout.tsx) を使う。旧「計算詳細」は「ホーム / 保管庫 / Damage Calculator 3」から参照できる。旧画面と現行画面の計算処理は共通。

| ページ | URL | 画像にする内容 |
| --- | --- | --- |
| [計算結果一覧](../../src/components/DamageCalculatorThreeComparisonPage.tsx) | `#/damage-3/comparison` | 絞り込み・並べ替え後の表示列と行、スキル情報、個別条件の詳細、攻撃内訳など。内訳は対象の詳細で出力する。 |
| [計算詳細](../../src/components/DamageCalculatorThree.tsx) | `#/damage-3` | 選択スキルの情報表、効果の適用、計算結果、計算に使った値。直接攻撃や継続ダメージなどの表が分かれる場合は表ごとに出力する。 |
| [実装範囲](../../src/components/DamageCalculatorThreeCoveragePage.tsx) | `#/damage-3/coverage` | 対応一覧、版の比較、MOD対応のグラフと表、履歴や対応詳細の表。MOD一覧の表は現在のページの最大50件を対象とし、絞り込み後の総数と位置を条件欄に示す。 |
| 旧画面 | `#/archive/damage-3` | 旧レイアウトを保持。画像出力は現行の「計算詳細」で行う。 |

## 保存と復帰

見出しの矢印から「グラフ出力」を開く。[Dc3OutputButton](../../src/components/Dc3OutputButton.tsx) が表示時点の見出し、条件、並び順、表示値を渡す。表は横スクロールの外にある列も含め、操作専用の列を除く。棒グラフは各区分の件数と色を保持する。同じタブで「分析結果に戻る」またはブラウザーの戻る操作を使うと、選択や開いていた詳細が復元される。ページの再読み込み後は画面内の選択を保持しない。

- [グラフ出力](../../src/components/GraphExportPage.tsx)のプレビューと保存に同じデータを使う。画像は16:9、1920×1080px。フォルダー保存ではアプリ専用フォルダーの `DC3` に保存する。
- 表は [GraphExportDataTable](../../src/components/GraphExportDataTable.tsx) を使い、最大15行ずつに分割する。数値サイズは自動、タイトルと条件の文字サイズは[標準値](../../src/lib/tableImageTypography.ts)を使用する。描画時の寸法・画素数を[共通フレーム](../../src/components/ComparisonTableImageFrame.tsx)と[画像寸法の検証](../../src/lib/chartImageRasterSize.ts)で確認する。
- グラフは [CoverageStackedBars](../../src/components/CoverageStackedBars.tsx) を画面と共有し、[GraphExportDc3Chart](../../src/components/GraphExportDc3Chart.tsx) で[共通の画像枠](../chart-image/README.md)に配置する。6行を超える版の比較は[区分別に最大6行](../../src/lib/dc3CoverageImageRanges.ts)で分割する。分割時は出力範囲を選んでPNGを保存するか、全範囲をZIPで保存できる。

## 保存したPNGの見本

各ページで以下の条件を指定し、対象の見出しから「グラフ出力」を開き「ダウンロード」で再生成する。

- [計算詳細の計算結果](examples/calculation.png) はスルト S3 ラグナロク、昇進2 Lv.80、信頼100%、潜在1、特化3、MODなし、攻撃対象1体、小数点以下0桁。
- [版の比較の区分別の対応状況](examples/coverage.png) は v1～v11、全職業、全レアリティ、出力範囲「総合 v1 ～ 総合 v6」。全範囲では4区分をそれぞれ6行と5行に分けて8枚になる。
