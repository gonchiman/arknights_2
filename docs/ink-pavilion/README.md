# 墨染めの書閣の分析データ

`src/data/ink-pavilion/v1.json` は本ページ専用の初版。既存の敵集計版やマップ一覧には混ぜない。公開済みのファイルを変更せず、対象・値・条件・抽出規則が変わるときは次の版を保存する。

## 初版の範囲

- 日本版 `d2b8f07783b60d920573e1cf5b2cd8f3e36e1891` の初期地形12列×8行、字枠16マスと初期文字（財2・山1・空字枠13）。
- 指標なしの基本出現5種類39体。`waves` の通常スケジュールだけを数え、名前付き追加グループを含めない。39体はギミックで生まれる敵を含めた実戦中の総数を意味しない。
- 餉事・操戈は印字による条件付き出現、旺財は指標による追加として別に保存。追加体数は確定値にしない。
- 敵数値はDBの該当レベルを継承し、ステージの `m_defined: true` の上書きを適用した初期値。例：挟潮・来はHP10,000・術耐性50、浪裏玄跳はHP29,000。戦闘中の変化や指標による強化を含めない。

入力JSONの固定コミット・パス・SHA256、抽出規則、初版の対象と変更記録はスナップショット内に保存する。地形の圧縮と数値の上書きには既存の `extractMapGeometry` と `resolveMainEnemyReference` を使う。条件名は固定版の元データと[ステージ資料](https://prts.wiki/w/大炎_墨染书阁)を照合して記録する。

## 画像出力

「地形」「出現敵」は、各タブの右矢印から共通の[グラフ出力](../chart-image/README.md#グラフ出力)で開く。PNGは1,920×1,080 px。出現敵は通常出現の表を出力し、「条件付き出現」を開いてから右矢印を押すと条件付き出現の表も含める。「分析結果に戻る」でタブと開閉状態を復元する。

地形には [MapBoard](../../src/components/MapInformation.tsx) と[グラフ画像フレーム](../../src/components/ChartImageFrame.tsx)を使う。出現敵には同じ敵の表と[表画像フレーム](../../src/components/ComparisonTableImageFrame.tsx)を使う。

## 再確認

```powershell
node --use-system-ca --experimental-strip-types scripts/generateInkPavilion.mjs
node --experimental-strip-types --test tests/inkPavilion.test.ts
```

生成スクリプトは公開GitHubの固定コミットだけを読み、元JSONはメモリ内で処理する。保存済みv1と値または来歴が異なれば停止する。`--write` は初版がまだ存在しない場合だけ作成する。

`src/lib/inkPavilion.ts` の `inkPavilion` が既存 `MapDetail` / `MapIndex` へ適合させる。`map` は `index.maps[0]` と同じ要素。`tileMarks` のキーは画面上端を0行目、左端を0列目とした `row-col`。空の字枠は「字」と表示する。登録敵一覧の基礎値と混同しないよう、このページの表はステージ初期値として扱う。

収録するのは正規化した地形分類・初期マーカー・敵名・初期数値・出現条件のみ。ゲーム画像、音声、モデル、元のlevel JSON、経路、ウェーブ、敵行動やゲームプレイの再現用データは保存しない。
