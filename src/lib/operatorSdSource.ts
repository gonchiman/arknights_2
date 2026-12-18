// Standard outfits only. Keep the actual artwork at its source.
// https://github.com/ArknightsAssets/ArknightsSpines/tree/cn/build/Relax
const RELAX_BASE = 'https://raw.githubusercontent.com/ArknightsAssets/ArknightsSpines/cn/build/Relax/'
const filenames: Record<string, string> = {
  char_294_ayer: 'build_Char_294_ayer',
  char_440_pinecn: 'Build_char_440_pinecn',
  char_201_moeshd: 'char_201_moeshd',
  char_283_midn: 'char_283_midn',
  char_4054_malist: 'char_4054_malist',
  char_4014_lunacu: 'char_4014_lunacu',
  char_1026_gvial2: 'char_1026_gvial2',
}

// Standard base previews from https://rhodes-style.com/operators/<slug>
// for operators added after the Relax collection's last update.
const posters: Record<string, string> = {
  char_1022_flwr2: 'perfumer-the-distilled/videos/sd/normal/20260105210833843.webp', // 萃香パフューマー
  char_1043_leizi2: 'leizi-the-thunderbringer/videos/sd/normal/20250704230739978.webp', // 司霆レイズ
  char_1044_hsgma2: 'hoshiguma-the-breacher/videos/sd/normal/20250730000439699.webp', // 斬業ホシグマ
  char_1045_svash2: 'silverash-the-reignfrost/videos/sd/normal/20251029200801919.webp', // 凛御シルバーアッシュ
  char_1046_sbell2: 'pramanix-the-prerita/videos/sd/normal/20251030205411601.webp', // 聖聆プラマニクス
  char_1047_halo2: 'astgenne-the-lightchaser/videos/sd/normal/20251028220300207.webp', // 溯光アステジーニ
  char_1048_orchd2: 'violet-mizutsune-orchid/videos/sd/normal/20260529224439804.webp', // 焔狐竜オーキッド
  char_1049_catap2: 'zinogre-s-catapult/videos/sd/normal/20260528214852935.webp', // ジンオウSカタパルト
  char_1050_chen3: 'chen-the-dawnstreak/videos/sd/normal/20260208231459008.webp', // 赤刃明霄チェン
  char_1051_headb2: 'zima-the-ragingwave/videos/sd/normal/20260405234022036.webp', // 怒潮ズィマー
  char_1052_kalts2: 'kaltsit-esperanta/videos/sd/normal/20260430110749740.webp', // ケルシー・エスペランタ
  char_2027_wang: 'wang/videos/sd/normal/20260210122754899.webp', // ウァン
  char_394_hadiya: 'hadiya/videos/sd/normal/20251026233119424.webp', // ハディヤ
  char_4031_liesel: 'ripresa/videos/sd/normal/20260307212053460.webp', // リプレーザ
  char_4037_demetr: 'bellone/videos/sd/normal/20260308222507333.webp', // ベッローネ
  char_4051_akkord: 'akkord/videos/sd/normal/20251026232728634.webp', // アコルト
  char_4056_titi: 'titi/videos/sd/normal/20260106182528280.webp', // ティティ
  char_4166_varkis: 'varkaris/videos/sd/normal/20260104185252648.webp', // ヴァルカリス
  char_4182_oblvns: 'togawa-sakiko/videos/sd/normal/20250902214446697.webp', // 豊川祥子
  char_4183_mortis: 'wakaba-mutsumi/videos/sd/normal/20250901214509239.webp', // 若葉睦
  char_4184_dolris: 'misumi-uika/videos/sd/normal/20250901215352958.webp', // 三角初華
  char_4185_amoris: 'nyamu-ytuenji/videos/sd/normal/20250829141322770.webp', // 祐天寺にゃむ
  char_4186_tmoris: 'yahata-umiri/videos/sd/normal/20250830181937600.webp', // 八幡海鈴
  char_4195_radian: 'raidian/videos/sd/normal/20250716132950695.webp', // レイディアン
  char_4196_reckpr: 'record-keeper/videos/sd/normal/20250703183816723.webp', // レコードキーパー
  char_4199_makiri: 'matsukiri/videos/sd/normal/20250727204142751.webp', // マツキリ
  char_4202_haruka: 'haruka/videos/sd/normal/20250730221908491.webp', // ハルカ
  char_4203_kichi: 'kichise/videos/sd/normal/20250728231036399.webp', // キチセイ
  char_4204_mantra: 'mantra/videos/sd/normal/20251008190641720.webp', // マントラ
  char_4207_branch: 'vetochki/videos/sd/normal/20251006210521136.webp', // ヴェトチキ
  char_4208_wintim: 'snegurochka/videos/sd/normal/20251006205551708.webp', // スネグーラチカ
  char_4211_snhunt: 'snow-hunter/videos/sd/normal/20251027210120398.webp', // スノーハンター
  char_4212_nasti: 'nasti/videos/sd/normal/20251205231723905.webp', // ナスティ
  char_4213_skybx: 'skybox/videos/sd/normal/20251201230940505.webp', // スカイボックス
  char_4214_cairn: 'cairn/videos/sd/normal/20251202231035459.webp', // ケルン
  char_4215_buddy: 'rhodes-island-recon/videos/sd/normal/20260527214206399.webp', // ロドス隠密隊
  char_4221_ju: 'ju/videos/sd/normal/20260207121056284.webp', // ジュー
  char_4222_taraxa: 'taraxacum/videos/sd/normal/20260207142014891.webp', // タラクサカム
  char_4223_botany: 'botadi/videos/sd/normal/20260403204626588.webp', // ボタニ
  char_4224_turdus: 'ukusik/videos/sd/normal/20260403204857435.webp', // ウクシク
  char_4225_tanya: 'crackborne/videos/sd/normal/20260428201151934.webp', // クラックボーン
  char_4226_veen: 'viy/videos/sd/normal/20260428200953007.webp', // ヴィイ
  char_4227_gallus: 'gallus/videos/sd/normal/20260428200214991.webp', // GALLUS²
  char_4228_closur: 'closure/videos/sd/normal/20260428202207429.webp', // クロージャ
  char_4229_aphris: 'aphrissa/videos/sd/normal/20260709225709330.webp', // アフリッサ
  char_4234_pedro: 'pedro/videos/sd/normal/20260707224353056.webp', // ペドロ
}

export function getOperatorSdSource(operatorId: string) {
  if (!/^char_\d+_[a-zA-Z0-9_]+$/.test(operatorId)) return null
  const poster = posters[operatorId]
  if (poster) return { kind: 'image', url: 'https://d1q5xojm0kgvi5.cloudfront.net/operators/' + poster } as const
  const filename = filenames[operatorId] ?? 'build_' + operatorId
  return { kind: 'frame', url: RELAX_BASE + filename + '.webm' } as const
}
