# 墨染めの書閣の分析データ

`src/data/ink-pavilion/v1.json` は本ページの地形・出現敵データの初版。既存の敵集計版やマップ一覧には混ぜない。公開済みのファイルを変更せず、対象・値・条件・抽出規則が変わるときは次の版を保存する。

## 初版の範囲

- 日本版 `d2b8f07783b60d920573e1cf5b2cd8f3e36e1891` の初期地形12列×8行、字枠16マスと初期文字（財2・山1・空字枠13）。
- 指標なしの基本出現5種類39体。`waves` の通常スケジュールだけを数え、名前付き追加グループを含めない。39体はギミックで生まれる敵を含めた実戦中の総数を意味しない。
- 餉事・操戈は印字による条件付き出現、旺財は指標による追加として別に保存。追加体数は確定値にしない。
- 敵数値はDBの該当レベルを継承し、ステージの `m_defined: true` の上書きを適用した初期値。例：挟潮・来はHP10,000・術耐性50、浪裏玄跳はHP29,000。戦闘中の変化や指標による強化を含めない。

入力JSONの固定コミット・パス・SHA256、抽出規則、初版の対象と変更記録はスナップショット内に保存する。地形の圧縮と数値の上書きには既存の `extractMapGeometry` と `resolveMainEnemyReference` を使う。条件名は固定版の元データと[ステージ資料](https://prts.wiki/w/大炎_墨染书阁)を照合して記録する。

## 敵区分 v1

`src/data/ink-pavilion/enemy-classes-v1.json` は地形・出現敵データ v1 と同じ日本版の固定敵図鑑から、基本出現と条件付き出現の敵8種の区分を敵IDで照合した初版。基本出現39体の内訳は通常12体、エリート27体。出現条件と敵区分は別の項目として扱い、条件付き出現の体数は未確定のままにする。

「出現敵」の両方の表では敵名の隣に「区分」を置き、敵データベース2と同じ表示名を使う。グラフ出力も同じ区分を描画し、画像の条件と既定のファイル名に `敵区分 v1` を含める。区分版を持たない保存済みの出力設定は、それまでの列構成で復元する。

```powershell
node --use-system-ca --experimental-strip-types scripts/generateInkPavilionEnemyClasses.mjs
node --experimental-strip-types --test tests/inkPavilionEnemyClasses.test.ts
```

## 画像出力

「地形」「出現敵」「ウェーブ」の各タブの右矢印から共通の[グラフ出力](../chart-image/README.md#グラフ出力)で開く。PNGは1,920×1,080 px。「地形」は「移動経路を表示」のチェック状態に応じて、地形図または経路を重ねた地形図を出力する。「出現敵」は通常出現の表を出力し、「条件付き出現」を開いていればその表も含める。「ウェーブ」は区間別の出現数の表を出力する。「分析結果に戻る」で、元のタブ、条件付き出現の開閉、移動経路のチェック状態、出現区間と出現口の選択を復元する。

グラフ出力の「画像を保存」は、`Arknights Analyze Tool` の中に `墨染めの書閣` フォルダーを作成または再利用し、各PNGをそこへ保存する。ローカルの開発サーバーとプレビューでは、ドキュメント内のフォルダーへ直接保存する。「出力設定」の「保存先」にサブフォルダーまで表示する。

移動経路の「画像の構成」は「表示中の経路」が初期値。「区間別の経路＋数直線」に切り替えると、全区間・全出現口を対象に、戦闘開始からの出現時間帯の目安と区間ごとの地形図を1枚にまとめる。経路の表示方式は地形タブの選択を引き継ぐ。全区間版の既定名には「区間別の経路＋数直線」を含める。プレビュー見出しのアドレスコピーに選択中の構成を反映し、手入力のファイル名は構成ごとに保持する。

地形には [MapBoard](../../src/components/MapInformation.tsx) と[グラフ画像フレーム](../../src/components/ChartImageFrame.tsx)を使う。出現敵には同じ敵の表と[表画像フレーム](../../src/components/ComparisonTableImageFrame.tsx)を使う。

## 区間別出現数 v1

`src/data/ink-pavilion/wave-counts-v1.json` は、地形・出現敵データ v1 と同じ固定版を使い、指標なしの通常出現を敵・ウェーブ・区間ごとに合計する。1ウェーブの3区間は14体・17体・8体で、敵別の合計は既存の出現敵一覧と一致する。指標や印字による追加出現は集計対象外。

「ウェーブ」タブは左から敵名・区間1〜3・合計の順に表示する。表は画面と画像で [InkPavilionWaveTable](../../src/components/InkPavilionWaveTable.tsx) を共有する。見本は「ウェーブ」の右矢印からグラフ出力を開き、初期設定のまま「ダウンロード」で保存する。 [区間別出現数 v1 のPNG](examples/wave-counts-v1.png)

```powershell
node --use-system-ca --experimental-strip-types scripts/generateInkPavilionWaveCounts.mjs
node --experimental-strip-types --test tests/inkPavilionWaves.test.ts
```

## 移動経路

`src/data/ink-pavilion/route-overview-v1.json` は、指標なしの通常出現を出現口別に集計した初版。地形データv1と同じ日本版の固定コミットを使う。元のウェーブや経路設定は生成時だけ読み、出現口・経路数・体数・経由地点を結ぶ線・転送の入口と出口を保存する。

| 出現口 | 経路数 | 出現数 |
| --- | ---: | ---: |
| B | 3 | 9体 |
| C | 2 | 4体 |
| D | 1 | 26体 |
| 合計 | 6 | 39体 |

待機時間だけが異なる経路は同じ形として数え、同じ出現口で重複する線は1本にまとめる。矢印は登録された経由地点の接続を示す。転送入口と出口の間は線を切る。出現口Aからの通常出現は0体。

「地形」の「移動経路を表示」にチェックを入れると、地形図に経路が重なる。「全出現口」では選択中の区間のすべての経路を表示する。出現口を選ぶと対応する経路を強調し、集計欄を切り替える。

```powershell
node --use-system-ca --experimental-strip-types scripts/generateInkPavilionRouteOverview.mjs
node --experimental-strip-types --test tests/inkPavilionRoutes.test.ts
```

### 推定経路 v1

`src/data/ink-pavilion/route-estimate-v1.json` は、地形データv1と経路データv1を基に、B・Dの地上区間を通行可能なマスで結んだ初版。上下左右の移動距離を1、斜めを√2とし、地上通行可の平地を使う。斜めは隣り合う上下・左右のマスも通行できるときに限り、穴を経路から外す。この条件で、登録経由地点間の全12区間に最短候補を1つずつ確認した。

同じ長さの最短候補が複数ある場合、全候補の共通区間を実線、分岐候補を破線で描く。候補がない区間は経由地点を表示する。Cの飛行区間には登録経由地点の接続と転送の切れ目を描く。推定線はマスの中心を結び、登録経由地点の間の通行候補を示す。

地形タブで「移動経路を表示」をオンにしたときの初期表示は「推定経路」。隣の「経由地点の接続」で直線表示に切り替える。画像出力と「分析結果に戻る」には表示中の方式と出現口を引き継ぐ。

```powershell
node scripts/generateInkPavilionRouteEstimate.mjs
node --experimental-strip-types --test tests/inkPavilionRouteEstimate.test.ts
```

### 推定通過数 v1

`src/data/ink-pavilion/route-traffic-v1.json` は、推定経路 v1 の地上区間に指標なしの通常出現数を割り当てた初版。元の出現データにある各敵の経路を参照し、同じ敵が同じ向きの区間を繰り返す場合も、その区間では1体として数える。最短候補が複数ある区間では、全候補で通る体数と、いずれかの候補で通りうる体数を保存する。線幅は上限に比例し、差がある区間は破線で示す。

「推定経路」では、Bの地上区間が9体、Dが26体。全体表示で両方が通る上側防衛地点の直前は35体に合算する。B・Dの出現口付近と合流区間に体数を表示する。Cの飛行は凡例に出現数4体を表示する。体数は指標なしの通常出現を通した集計。

画像出力では通過数の版を保存する。以前の推定経路の出力は、保存時の均一な線幅で表示する。

```powershell
node --use-system-ca --experimental-strip-types scripts/generateInkPavilionRouteTraffic.mjs
node --experimental-strip-types --test tests/inkPavilionRouteTraffic.test.ts
```

### 通過数 v2（経由地点の接続）

`src/data/ink-pavilion/route-traffic-v2.json` に、登録された経由地点を直線で結ぶ場合の通過数を追加した。始点・終点・向きが一致する接続ごとに、指標なしの通常出現の各敵を1回数える。転送中は線を引かない。線幅は推定経路と共通の尺度を使い、途中で重なる別々の接続は平行にずらして表示する。

Bの8区間には3体または9体、Cの11区間には2体または4体、Dの4区間には26体が通る。地上の推定経路には通過数 v1 を使い、経由地点の接続には v2 を使う。画像出力ではそれぞれの版を保存する。

```powershell
node --use-system-ca --experimental-strip-types scripts/generateInkPavilionConnectionTraffic.mjs
node --experimental-strip-types --test tests/inkPavilionConnectionTraffic.test.ts
```

### 区間別経路 v1

`src/data/ink-pavilion/route-sections-v1.json` は、固定版の出現アクションをウェーブと出現区間で分け、出現口別の経路、地上の推定線、表示方式ごとの通過数を集計した初版。ウェーブ1の区間1・2・3は14体・17体・8体で、推定経路のB・Dには上側防衛地点の直前にそれぞれ14体・13体・8体の合流がある。Cの飛行経路は区間2に表示する。

初期選択は「全区間」。出現区間を選ぶと、その区間に出現する敵の経路全体を表示する。線幅は全区間で同じ尺度を使う。選択中の出現口に通常出現がない区間へ移ると「全出現口」に戻る。PNGとファイル名にはウェーブ、出現区間、出現口、通過数の版を含める。個別の区間では区間別経路の版も含める。

[区間2のPNG見本](examples/route-section-2-v1.png)は「全出現口」「推定経路」、16:9・幅1,920pxで保存した敵区分別経路の追加前の出力。

```powershell
node --use-system-ca --experimental-strip-types scripts/generateInkPavilionRouteSections.mjs
node --experimental-strip-types --test tests/inkPavilionRouteSections.test.ts
```

### 敵区分別経路 v1

`src/data/ink-pavilion/route-classes-v1.json` は、指標なしの通常出現を対象に、敵区分 v1 を使って、出現区間・出現口・移動方向が同じ経路を通る通常、エリート、ボスの体数を集計する。推定経路でB・Dが合流する線では体数を合算してから割合を求める。通過数に幅がある区間や未分類の敵が通る区間には出現口色の線を使う。

### 敵区分の割合帯 v2

地形タブでは、出現口の脇と推定経路のB・D合流地点に、体数と固定幅の割合の帯を1つずつ表示する。通常は灰色、エリートはオレンジ、ボスは深い赤で示す。出現口の内訳は、口から出る最初の接続の内訳を足し、出現数と一致するときに表示する。Cの2方向の出現を合計し、転送後の経路は重複して数えない。区間2ではBが3/3体、Cが4/4体、Dが8/10体、B・D合流地点が11/13体のエリート。指標なしの基本出現にはボスが0体。

線・矢印は出現口や合流の色で描き、通過数は線幅で示す。通過数と内訳が確定する線には少数でも読み取れるよう基準幅を加え、35体で従来と同じ幅にする。帯と体数の位置は配置を非表示にした地形タブと「表示中の経路」「区間別の経路＋数直線」のPNGで共通。新規の出力設定とファイル名は `敵区分の割合帯 v2` を記録する。出力設定の `敵区分別経路 v1` は経路線に縞を入れる方式、区分版なしは従来の単色と線幅で再現する。

地形タブで「移動経路を表示」と「配置を表示」を両方オンにすると、体数と割合の帯を凡例に移し、オペレーターの背景と名前・向きの間に経路を描く。「経路を薄くする範囲」は「経路全体」が初期値で、「重なる部分だけ」では配置済みのマス内の線と矢印に限って不透明度を元の60%にする。画像出力から戻ると選択した範囲を復元する。

```powershell
node --use-system-ca --experimental-strip-types scripts/generateInkPavilionRouteClasses.mjs
node --experimental-strip-types --test tests/inkPavilionRouteClasses.test.ts
```

### 区間別の出現時間 v1

`src/data/ink-pavilion/section-timing-v1.json` は、区間別経路 v1 と同じ日本版の固定データから、指標なしの通常出現の開始・終了を集計する。各区間の開始時刻は、直前の区間の最終出現時刻に開始前の待ち時間を加えて求める。そこに区間内の最初と最後の通常出現の設定時刻を加える。戦闘開始からの目安は区間1が約5〜94秒、区間2が約102〜195秒、区間3が約199〜238秒。条件付きの追加出現やプレイ中の経過は集計に含めない。

```powershell
node --use-system-ca --experimental-strip-types scripts/generateInkPavilionSectionTiming.mjs
```

## 配置と通常攻撃範囲

「地形」で「配置を表示」をオンにすると、攻撃範囲を「非表示」「選択中」（初期値）「全員」で切り替えられる。保存した配置を読み込むと先頭の1人を選択する。全員表示では2人以上の範囲が重なるマスを濃くする。移動経路と配置マーカーは範囲の手前に表示する。画像出力は従来どおり地形・経路が対象で、画面に戻ると範囲の表示形式と選択を復元する。

[範囲データ v1](../../src/data/ink-pavilion/attack-ranges-v1.json) は日本版の範囲定義73種を右向きの相対座標で保存する。配置対象の最高昇進段階の `rangeId` を参照し、向きに合わせて回転して盤外を除く。初版の日本版データで418人・29種を確認。範囲の欠落時は推測せず未対応人数を示す。配置不可のマスも含め、スキル発動や特殊効果による範囲変化、敵ごとの攻撃可否は判定しない。

```powershell
node --use-system-ca scripts/generateInkPavilionAttackRanges.mjs
node --experimental-strip-types --test tests/inkPavilionAttackRange.test.ts
```

## 地形の表示版

「地形」には現行の表示版 v9 を使い、地形図の右上に版を表示する。地形データ v1 と表示版は別に管理する。出力を開いた時点の表示版を記録し、プレビュー・PNG・既定のファイル名に反映する。

| 表示版 | 見た目 |
| --- | --- |
| v1 初期表示 | 配置不可マスは斜線。特殊マスは「◇」、空の字枠は「字」。 |
| v2 配置不可の描き分け | 地上通行可の4マスは「×」、飛行のみの36マスは斜線。特殊マスと字枠の凡例に記号を追加。 |
| v3 特殊マスと飛行出現口 | 「転入」「転出」「柵」を表示し、飛行出現口Cに「飛」を添える。 |
| v4 記号中心 | 字枠は枠線、転送入口・出口・柵・穴は[記号](../../src/components/MapTerrainIcon.tsx)。飛行出現口Cには白い三角を添える。 |
| v5 地面マスの配色を統一 | 地上・字枠・柵・転送入口・出口の下地を同じ薄いグレー（`#e0e1df`）に揃え、記号で区別。 |
| v6 マスの縁に柵 | 四隅に隙間を空けてマスの四辺に柵を描き、中央に地面を残す。凡例は「柵（近距離配置可）」。 |
| v7 四辺の短い線 | マスの縁に4本の短い線を描く。凡例は「柵（近距離配置可）」。 |
| v8 将棋式の座標 | 上辺に右から1〜12の筋、右辺に上から一〜八の段を表示。 |
| v9 配置不可マスの斜線 | 「配置不可・飛行のみ」の斜線と凡例に `#a3aaa8` を使う。 |

防衛地点の「BASE」と出現口の「A〜D」は全版共通。公開済みの表示版は[表示版一覧](../../src/lib/inkPavilionAppearance.ts)と[描画設定](../../src/components/InkPavilionBoard.tsx)で保持し、新しい見た目は次の版として追加する。

## 再確認

```powershell
node --use-system-ca --experimental-strip-types scripts/generateInkPavilion.mjs
node --experimental-strip-types --test tests/inkPavilion.test.ts
```

生成スクリプトは公開GitHubの固定コミットだけを読み、元JSONはメモリ内で処理する。保存済みv1と値または来歴が異なれば停止する。`--write` は初版がまだ存在しない場合だけ作成する。

`src/lib/inkPavilion.ts` の `inkPavilion` が既存 `MapDetail` / `MapIndex` へ適合させる。`map` は `index.maps[0]` と同じ要素。`tileMarks` のキーは画面上端を0行目、左端を0列目とした `row-col`。データ上の「字」は空の字枠を示す。登録敵一覧の基礎値と混同しないよう、このページの表はステージ初期値として扱う。

地形・出現敵データに収録するのは正規化した地形分類・初期マーカー・敵名・初期数値・出現条件のみ。ゲーム画像、音声、モデル、元のlevel JSON、経路、ウェーブ、敵行動やゲームプレイの再現用データは保存しない。
