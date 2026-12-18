import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import react from '@vitejs/plugin-react'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
import pageDefaults from '../src/data/pageDefaults.json' with { type: 'json' }
import {
  APP_NAV_ITEMS, ATTRIBUTE_EFFECTS_ITEM, DAMAGE_THREE_SKILL_ATTRIBUTE_MATRIX_ITEM, PHYSICAL_ARTS_ENEMY_DAMAGE_ITEM,
  PHYSICAL_ARTS_ENEMY_DAMAGE_TOTALS_ITEM,
  PHYSICAL_ARTS_ENEMY_STAT_LEVEL_ITEM, PHYSICAL_ARTS_OPERATOR_COVERAGE_ITEM, PHYSICAL_ARTS_RELATIVE_DAMAGE_MARGIN_ITEM,
  PHYSICAL_ARTS_VOTES_ITEM, PRIMARY_NAV_GROUPS, getStandardPageTitle,
} from '../src/lib/navigation.ts'
import {
  GG_S3_DISTRIBUTION_HASH, MECH_ACCORD_LAB_HASH, NORMAL_ELITE_BUBBLES_HASH, NORMAL_ELITE_CONVERSION_HASH,
  NORMAL_ELITE_LAB_HASH, NORMAL_ELITE_RANK_SPAWNS_HASH, NORMAL_ELITE_STANDARDIZED_HASH, NORMAL_ELITE_STATS_HASH, parseHashRoute,
} from '../src/lib/routes.ts'

let server, HomePage, AppSidebar, ArchivePage, Dc3HomePage, NavigationDirectory
let PhysicalArtsLabPage, NormalEliteLabPage, MechAccordLabPage, LabNotebookPage

before(async () => {
  server = await createServer({
    configFile: false, plugins: [react()], appType: 'custom', logLevel: 'error',
    cacheDir: 'node_modules/.vite/archive-navigation-test',
    server: { middlewareMode: true, watch: null, hmr: false },
  })
  ;({ HomePage } = await server.ssrLoadModule('/src/components/HomePage.tsx'))
  ;({ AppSidebar } = await server.ssrLoadModule('/src/components/AppSidebar.tsx'))
  ;({ ArchivePage } = await server.ssrLoadModule('/src/components/ArchivePage.tsx'))
  ;({ PhysicalArtsLabPage, NormalEliteLabPage, MechAccordLabPage } = await server.ssrLoadModule('/src/components/PhysicalArtsLabPage.tsx'))
  ;({ LabNotebookPage } = await server.ssrLoadModule('/src/components/LabNotebookPage.tsx'))
  ;({ Dc3HomePage } = await server.ssrLoadModule('/src/components/Dc3HomePage.tsx'))
  ;({ NavigationDirectory } = await server.ssrLoadModule('/src/components/NavigationDirectory.tsx'))
})
after(async () => { await server?.close() })

function linkTargets(component, props) {
  const markup = renderToStaticMarkup(createElement(component, props))
  return [...markup.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g)].map(match => match[1])
}

test('ホームとサイドバーに親子ラボ、敵・オペレーターデータとグラフ出力の入口がある', () => {
  const mainStorySpawns = '#/analysis/enemies/main-spawns'
  const operatorWikiViews = '#/analysis/operators/wiki-views'
  const operatorSd = '#/operators/sd'
  const entries = [
    '#/labs/physical-arts', NORMAL_ELITE_LAB_HASH, MECH_ACCORD_LAB_HASH,
    mainStorySpawns, operatorWikiViews, operatorSd, '#/dc3', '#/charts/export', '#/archive', '#/dev/page-defaults',
  ]
  assert.deepEqual(parseHashRoute(entries[0]), { view: 'physical-arts-lab' })
  assert.equal(getStandardPageTitle('physical-arts-lab'), '物理・術比較ラボ')
  assert.deepEqual(parseHashRoute(mainStorySpawns), { view: 'main-enemy-spawns' })
  assert.equal(getStandardPageTitle('main-enemy-spawns'), 'メインストーリーの出現敵一覧')
  const enemyData = PRIMARY_NAV_GROUPS.find(group => group.label === '敵データ')
  assert.deepEqual(enemyData?.items.map(item => item.href), [mainStorySpawns])
  const operatorData = PRIMARY_NAV_GROUPS.find(group => group.label === 'オペレーターデータ')
  assert.deepEqual(operatorData?.items.map(item => item.href), [operatorWikiViews, operatorSd])
  assert.deepEqual(parseHashRoute(operatorSd), { view: 'operator-sd' })
  assert.equal(getStandardPageTitle('operator-sd'), 'オペレーターSD')
  assert.equal(APP_NAV_ITEMS.filter(item => item.id === 'main-enemy-spawns').length, 1)
  assert.deepEqual(linkTargets(HomePage), [...entries, operatorWikiViews])
  const sidebar = linkTargets(AppSidebar, { activePage: 'archive', open: true, onClose() {} })
  assert.deepEqual(sidebar.filter(href => href !== '#/'), entries)
})

test('初期値管理は開発時だけホームとサイドバーから開ける', async () => {
  const hash = '#/dev/page-defaults'
  const devRoutes = await server.ssrLoadModule('/src/lib/routes.ts')
  const devNav = await server.ssrLoadModule('/src/lib/navigation.ts')
  assert.deepEqual(devRoutes.parseHashRoute(hash), { view: 'page-defaults' })
  for (const page of ['bubbles', 'conversion', 'operator-sd']) {
    const target = devRoutes.createPageDefaultsHash(page)
    assert.equal(target, hash + '?page=' + page)
    assert.deepEqual(devRoutes.parseHashRoute(target), { view: 'page-defaults', page })
  }
  for (const query of ['?page=', '?page=unknown', '?page=bubbles&page=conversion']) {
    assert.deepEqual(devRoutes.parseHashRoute(hash + query), { view: 'page-defaults' })
  }
  assert.equal(devNav.getStandardPageTitle('page-defaults'), '初期値管理')
  const sidebar = renderToStaticMarkup(createElement(AppSidebar, { activePage: 'page-defaults', open: true, onClose() {} }))
  assert.match(sidebar, /href="#\/dev\/page-defaults" aria-current="page">初期値管理<\/a>/)
  assert.doesNotMatch(renderToStaticMarkup(createElement(ArchivePage)), /初期値管理/)

  // Native imports have no Vite development flag.
  assert.deepEqual(parseHashRoute(hash), { view: 'operators' })
  assert.ok(!APP_NAV_ITEMS.some(item => item.id === 'page-defaults'))
})

test('ホームとサイドバーは親ラボの直下に子ラボを常時表示し、開いたラボだけを現在地にする', () => {
  const tree = /物理・術比較ラボ<\/a><ul><li><a[^>]*>通常敵・エリート耐久力比較ラボ<\/a><\/li><li><a[^>]*>操機術師の倍率分布ラボ<\/a><\/li><\/ul>/
  assert.match(renderToStaticMarkup(createElement(HomePage)), tree)
  for (const href of ['#/labs/physical-arts', NORMAL_ELITE_LAB_HASH, MECH_ACCORD_LAB_HASH]) {
    const activePage = parseHashRoute(href).view
    const markup = renderToStaticMarkup(createElement(AppSidebar, { activePage, open: true, onClose() {} }))
    assert.match(markup, tree)
    const current = [...markup.matchAll(/<a\b[^>]*aria-current="page"[^>]*>/g)]
    assert.equal(current.length, 1)
    assert.ok(current[0][0].includes('href="' + href + '"'))
  }
})

test('親ラボと子ラボは研究の問いを独立した見出し帯に収め、ページのコピーを重複させない', () => {
  for (const lab of [PhysicalArtsLabPage, NormalEliteLabPage, MechAccordLabPage]) {
    const markup = renderToStaticMarkup(createElement(lab))
    assert.match(markup, /data-band="section"><div class="page-output-heading"><h2 class="lab-theme">[^<]+？<\/h2><\/div><\/div>/)
    assert.doesNotMatch(markup, /<h2[^>]*>研究テーマ<\/h2>/)
  }
})

test('物理・術比較ラボは「分析ページ」を参照と分析に分け、得票と敵別の分析を並べる', () => {
  const markup = renderToStaticMarkup(createElement(PhysicalArtsLabPage))
  assert.match(markup, /物理属性と術属性はどちらのほうが強いのか？/)
  assert.match(markup, /aria-label="ホーム \/ 物理・術比較ラボの場所をコピー"/)
  assert.match(markup, /aria-label="ホーム \/ 物理・術比較ラボ \/ 分析ページの場所をコピー"/)
  assert.match(markup, /aria-label="ホーム \/ 物理・術比較ラボ \/ 子ラボの場所をコピー"/)
  assert.match(markup, /aria-label="ホーム \/ 物理・術比較ラボ \/ ツールの場所をコピー"/)
  assert.deepEqual([...markup.matchAll(/<h3\b[^>]*>([^<]+)<\/h3>/g)].map(match => match[1]), ['参照', '分析'])
  assert.match(markup, /<h2>分析ページ<\/h2>.*参照<\/h3>.*属性限定効果一覧<\/a>.*スキル段階定義<\/a>.*集計対象オペレーター<\/a>.*分析<\/h3>.*出現敵に対する物理・術の得票<\/a>/)
  assert.match(markup, /<h2>子ラボ<\/h2>.*<h2>ツール<\/h2>.*ラボノート<\/a>.*スクリプト<\/a>/)
  assert.match(markup, /<h2>分析ページ<\/h2>.*敵の防御力・術耐性の水準.*<\/section>.*<h2>子ラボ<\/h2>.*通常敵・エリート耐久力比較ラボ<\/a>.*操機術師の倍率分布ラボ<\/a>/)
  assert.deepEqual(linkTargets(PhysicalArtsLabPage), [
    '#/', ATTRIBUTE_EFFECTS_ITEM.href, '#/labs/physical-arts/skill-stage-definitions',
    PHYSICAL_ARTS_OPERATOR_COVERAGE_ITEM.href, PHYSICAL_ARTS_VOTES_ITEM.href,
    PHYSICAL_ARTS_RELATIVE_DAMAGE_MARGIN_ITEM.href, PHYSICAL_ARTS_ENEMY_DAMAGE_TOTALS_ITEM.href, PHYSICAL_ARTS_ENEMY_DAMAGE_ITEM.href,
    PHYSICAL_ARTS_ENEMY_STAT_LEVEL_ITEM.href, NORMAL_ELITE_LAB_HASH, MECH_ACCORD_LAB_HASH,
    '#/labs/physical-arts/notebook', '#/labs/physical-arts/script',
  ])
  assert.match(markup, /出現敵に対する物理・術の得票<\/a><ul><li><a[^>]*>出現敵に対する物理・術のダメージ差<\/a><ul><li><a[^>]*>出現敵への物理・術の合計ダメージ<\/a><\/li><\/ul><\/li><\/ul><\/li><li><a[^>]*>敵別の物理・術ダメージ<\/a>/)
  assert.match(markup, /敵別の物理・術ダメージ<\/a><ul><li><a[^>]*>敵の防御力・術耐性の水準<\/a>/)
  assert.equal(getStandardPageTitle('physical-arts-enemy-damage'), PHYSICAL_ARTS_ENEMY_DAMAGE_ITEM.label)
  assert.equal(getStandardPageTitle('physical-arts-enemy-stat-level'), PHYSICAL_ARTS_ENEMY_STAT_LEVEL_ITEM.label)
})

test('通常敵・エリート耐久力比較ラボは研究テーマと親への経路を表示し、分析ページからステータス比較を開ける', () => {
  const markup = renderToStaticMarkup(createElement(NormalEliteLabPage))
  assert.match(markup, /通常敵とエリート敵では、HP・防御力・術耐性にどのような違いがあるのか？/)
  assert.match(markup, /aria-current="page">通常敵・エリート耐久力比較ラボ</)
  assert.match(markup, /aria-label="ホーム \/ 物理・術比較ラボ \/ 通常敵・エリート耐久力比較ラボの場所をコピー"/)
  assert.match(markup, /aria-label="ホーム \/ 物理・術比較ラボ \/ 通常敵・エリート耐久力比較ラボ \/ 分析ページの場所をコピー"/)
  assert.match(markup, /<h2>分析ページ<\/h2>.*>ステータス比較<\/a><ul><li><a[^>]*>標準化ステータス比較<\/a><\/li><li><a[^>]*>術耐性スケーリング<\/a><\/li><li><a[^>]*>防御力・術耐性別の出現割合<\/a>/)
  assert.match(markup, />防御力・術耐性別の出現割合<\/a><\/li><li><a[^>]*>敵ステータスのランク分布<\/a>/)
  assert.match(markup, /aria-label="ホーム \/ 物理・術比較ラボ \/ 通常敵・エリート耐久力比較ラボ \/ ツールの場所をコピー"/)
  assert.match(markup, /<h2>ツール<\/h2>.*ラボノート<\/a>/)
  assert.deepEqual(linkTargets(NormalEliteLabPage), [
    '#/', '#/labs/physical-arts', NORMAL_ELITE_STATS_HASH, NORMAL_ELITE_STANDARDIZED_HASH, NORMAL_ELITE_CONVERSION_HASH,
    NORMAL_ELITE_BUBBLES_HASH, NORMAL_ELITE_RANK_SPAWNS_HASH, '#/labs/physical-arts/normal-elite/notebook',
  ])
  assert.doesNotMatch(markup, /<h2>子ラボ<\/h2>/)
})

function assertIconOnlyLink(link, count) {
  const icons = link.match(/<svg\b[^>]*>/g) ?? []
  assert.equal(icons.length, count)
  for (const icon of icons) assert.match(icon, /aria-hidden="true"/)
  assert.equal(link.replace(/<[^>]+>/g, '').trim(), '')
}

for (const [name, title, target] of [
  ['NormalEliteStatsPage', 'ステータス比較'],
  ['NormalEliteStandardizedPage', '標準化ステータス比較'],
  ['NormalEliteConversionPage', '術耐性スケーリング', 'conversion'],
  ['NormalEliteBubblesPage', '防御力・術耐性別の出現割合', 'bubbles'],
  ['NormalEliteRankSpawnsPage', '敵ステータスのランク分布'],
]) {
  test(`${title}のパンくずには上位階層だけをリンクし、対象ページの設定に初期値管理を置く`, async () => {
    const { default: Page } = await server.ssrLoadModule(`/src/components/${name}.tsx`)
    const parents = ['#/', '#/labs/physical-arts', NORMAL_ELITE_LAB_HASH]
    assert.deepEqual(linkTargets(Page), target ? [...parents, '#/dev/page-defaults?page=' + target] : parents)
    const markup = renderToStaticMarkup(createElement(Page))
    assert.doesNotMatch(markup, /lab-notebook-link/)
    if (target) {
      const link = markup.match(/<a\b[^>]*href="#\/dev\/page-defaults\?page=[^"]+"[^>]*>.*?<\/a>/s)?.[0]
      assert.ok(link)
      assert.match(link, /target="_blank" rel="noopener"/)
      assert.match(link, /aria-label="初期値管理を別タブで開く"/)
      assertIconOnlyLink(link, 2)
      assert.match(markup, /data-band="section".*<h2>設定<\/h2>.*初期値管理を別タブで開く.*element-location-copy-button/)
    } else assert.doesNotMatch(markup, /初期値管理/)
    assert.ok(markup.includes(`aria-current="page">${title}<`))
    const path = `ホーム / 物理・術比較ラボ / 通常敵・エリート耐久力比較ラボ / ${title}`
    const labels = [...markup.matchAll(/aria-label="([^"]+の場所をコピー)"/g)].map(match => match[1])
    assert.deepEqual(labels.slice(0, 2), [path + 'の場所をコピー', path + ' / 設定の場所をコピー'])
  })
}

test('術耐性スケーリングは常に4本の選択欄を表示し、設定ファイルで指定した換算線を初期選択する', async () => {
  const { default: Page } = await server.ssrLoadModule('/src/components/NormalEliteConversionPage.tsx')
  const markup = renderToStaticMarkup(createElement(Page))
  assert.match(markup, /aria-expanded="false"[^>]*>変更<\/button>/)
  const targets = markup.match(/<legend>表示する換算線<\/legend>(.*?)<\/fieldset>/s)?.[1] ?? ''
  const inputs = [...targets.matchAll(/<input type="checkbox"[^>]+>/g)].map(match => match[0])
  const enemies = inputs.map(input => input.match(/value="([^"]+)"/)?.[1])
  assert.deepEqual(enemies, ['normal', 'elite', 'both', 'all'])
  assert.deepEqual(inputs.map(input => input.includes('checked')),
    enemies.map(enemy => pageDefaults.conversion.enemies.includes(enemy)))
  assert.match(targets, /通常敵＋エリート（合算）/)
})

test('分析ページのヘッダーだけに所属ラボのノートへのリンクを置き、ラボごとにタブを使い分ける', async () => {
  const { LabNotebookLink } = await server.ssrLoadModule('/src/components/LabNotebookLink.tsx')
  const notebook = page => renderToStaticMarkup(createElement(LabNotebookLink, { page }))
  const { PageLayout, PageOutputHeader } = await server.ssrLoadModule('/src/components/PageLayout.tsx')
  function header(page, band, showAddressCopy = true) {
    return renderToStaticMarkup(createElement(PageLayout, { page },
      createElement(PageOutputHeader, { band, showAddressCopy }, '現在地')))
  }
  const labs = [
    ['#/labs/physical-arts/notebook', [
      'attribute-effects', 'skill-stage-definitions', 'physical-arts-operator-coverage', 'physical-arts-votes',
      'physical-arts-relative-damage-margin', 'physical-arts-enemy-damage-totals', 'physical-arts-enemy-damage',
      'physical-arts-enemy-stat-level',
    ]],
    [NORMAL_ELITE_LAB_HASH + '/notebook', [
      'normal-elite-stats', 'normal-elite-standardized', 'normal-elite-conversion', 'normal-elite-bubbles',
      'normal-elite-rank-spawns',
    ]],
    [MECH_ACCORD_LAB_HASH + '/notebook', ['gg-s3-distribution']],
  ]
  const targets = new Set()
  for (const [href, pages] of labs) {
    const labTargets = new Set()
    for (const page of pages) {
      const showCopy = page !== 'attribute-effects'
      const markup = notebook(page)
      assert.equal(markup.match(/lab-notebook-link/g)?.length, 1, page)
      assert.ok(markup.includes(`href="${href}"`), page)
      assert.match(markup, /aria-label="[^"]+のラボノートを別タブで開く"/)
      assertIconOnlyLink(markup, 1)
      const target = markup.match(/target="([^"]+)"/)?.[1]
      assert.ok(target && !target.startsWith('_'))
      labTargets.add(target)
      targets.add(target)
      const breadcrumb = header(page, 'breadcrumb', showCopy)
      assert.doesNotMatch(breadcrumb, /lab-notebook-link/)
      assert.equal(breadcrumb.includes('element-location-copy-button'), showCopy)
      assert.doesNotMatch(header(page, 'section'), /lab-notebook-link/)
      assert.doesNotMatch(header(page, 'tabs'), /lab-notebook-link/)
    }
    assert.equal(labTargets.size, 1)
  }
  assert.equal(targets.size, labs.length)
  for (const page of ['home', 'graph-export', 'enemies-2', 'archive', 'lab-notebook', 'lab-script', 'page-defaults', 'physical-arts-lab', 'normal-elite-lab', 'mech-accord-lab']) {
    assert.equal(notebook(page), '', page)
    assert.doesNotMatch(header(page, 'breadcrumb'), /lab-notebook-link/)
  }
})

test('ラボノートはラボごとのパンくずとページのコピーを保ち、空のユニット1つで始まる', () => {
  for (const [lab, parentPath, targets] of [
    ['physical-arts-lab', 'ホーム / 物理・術比較ラボ', ['#/', '#/labs/physical-arts']],
    ['normal-elite-lab', 'ホーム / 物理・術比較ラボ / 通常敵・エリート耐久力比較ラボ', ['#/', '#/labs/physical-arts', NORMAL_ELITE_LAB_HASH]],
    ['mech-accord-lab', 'ホーム / 物理・術比較ラボ / 操機術師の倍率分布ラボ', ['#/', '#/labs/physical-arts', MECH_ACCORD_LAB_HASH]],
  ]) {
    const markup = renderToStaticMarkup(createElement(LabNotebookPage, { lab }))
    assert.deepEqual(linkTargets(LabNotebookPage, { lab }), targets)
    assert.match(markup, /aria-current="page">ラボノート</)
    assert.doesNotMatch(markup, /lab-marker-tools|lab-marker-palette|lab-unit-marks|マーカー|inputMode="none"/)
    assert.deepEqual([...markup.matchAll(/aria-label="([^"]+の場所をコピー)"/g)].map(match => match[1]),
      [parentPath + ' / ラボノートの場所をコピー'])
    assert.match(markup, /aria-label="画像領域"/)
    assert.match(markup, /role="separator"/)
    assert.equal([...markup.matchAll(/<textarea\b/g)].length, 1)
    assert.match(markup, /<textarea\b[^>]*aria-label="ユニット1のテキスト領域"[^>]*><\/textarea>/)
    assert.match(markup, /ユニットを追加<\/button>/)
    assert.match(markup, /aria-label="ユニット1の画像を選択"/)
    assert.match(markup, /aria-label="ユニット1を削除"/)
    assert.doesNotMatch(markup, /lab-unit-swap/)
    assert.match(markup, /ゴミ箱（0）/)
    assert.doesNotMatch(markup, /画像を追加<\/button>/)
    assert.doesNotMatch(markup, /\d+\s*文字/)
  }
})

test('スクリプトは独立したアドレスでラボノートと同じ編集画面を開く', () => {
  const route = parseHashRoute('#/labs/physical-arts/script')
  assert.deepEqual(route, { view: 'lab-script', lab: 'physical-arts-lab' })
  assert.equal(getStandardPageTitle(route.view), 'スクリプト')
  const props = { lab: route.lab, kind: 'script' }
  const markup = renderToStaticMarkup(createElement(LabNotebookPage, props))
  assert.match(markup, /aria-current="page">スクリプト</)
  assert.match(markup, /aria-label="ホーム \/ 物理・術比較ラボ \/ スクリプトの場所をコピー"/)
  assert.deepEqual(linkTargets(LabNotebookPage, props), ['#/', '#/labs/physical-arts'])
  const notebook = renderToStaticMarkup(createElement(LabNotebookPage, { lab: route.lab }))
  assert.equal(markup, notebook.replaceAll('ラボノート', 'スクリプト'))
})

test('ラボノートは選択したマーカーを示し、本文を変更せず指定範囲を強調する', async () => {
  const { LabNotebookMarkers, NotebookMarkedText } = await server.ssrLoadModule('/src/components/LabNotebookMarkers.tsx')
  const palette = renderToStaticMarkup(createElement(LabNotebookMarkers, { selection: { start: 0, end: 1, color: 'mint' } }))
  assert.deepEqual([...palette.matchAll(/aria-label="([^"]+)" aria-pressed="(true|false)"/g)].map(m => m.slice(1)), [
    ['黄色のマーカー', 'false'], ['ミントのマーカー', 'true'], ['ピンクのマーカー', 'false'],
  ])
  assert.match(palette, /aria-label="マーカーを消す"/)
  assert.doesNotMatch(palette, /完了/)
  const unit = { text: '物理<術\n続き', marks: [
    { start: 0, end: 2, color: 'yellow' }, { start: 3, end: 4, color: 'pink' },
  ] }
  assert.equal(renderToStaticMarkup(createElement(NotebookMarkedText, { unit })),
    '<mark data-color="yellow">物理</mark>&lt;<mark data-color="pink">術</mark>\n続き')
})

test('操機術師の倍率分布ラボからGG S3の分布とラボノートを開ける', () => {
  const markup = renderToStaticMarkup(createElement(MechAccordLabPage))
  assert.match(markup, /浮遊ユニットの攻撃倍率は、オペレーターやスキルごとにどう分布するのか？/)
  assert.match(markup, /aria-current="page">操機術師の倍率分布ラボ</)
  assert.match(markup, /aria-label="ホーム \/ 物理・術比較ラボ \/ 操機術師の倍率分布ラボの場所をコピー"/)
  assert.match(markup, /aria-label="ホーム \/ 物理・術比較ラボ \/ 操機術師の倍率分布ラボ \/ ツールの場所をコピー"/)
  assert.match(markup, /<h2>ツール<\/h2>.*ラボノート<\/a>/)
  assert.match(markup, /<h2>分析ページ<\/h2>.*>GG S3の攻撃倍率分布<\/a>/)
  assert.deepEqual(linkTargets(MechAccordLabPage), [
    '#/', '#/labs/physical-arts', GG_S3_DISTRIBUTION_HASH, MECH_ACCORD_LAB_HASH + '/notebook',
  ])
  assert.doesNotMatch(markup, /ページ一覧|子ラボ/)
})

test('GG S3は固定の試算条件と通常弾の棒グラフ・テーブルを分けて表示する', async () => {
  const { default: Page } = await server.ssrLoadModule('/src/components/GgS3DistributionPage.tsx')
  assert.deepEqual(linkTargets(Page), ['#/', '#/labs/physical-arts', MECH_ACCORD_LAB_HASH])
  const markup = renderToStaticMarkup(createElement(Page))
  assert.doesNotMatch(markup, /敵を選択|敵を変更|<select|<input/)
  assert.match(markup, /集計範囲.*メインストーリー.*重み付け.*出現回数/)
  assert.match(markup, /仮想連戦.*30秒 × 200,000回/)
  assert.match(markup, /平均倍率.*48\.3%.*62\.48発/)
  assert.match(markup, /role="tab" aria-selected="true"[^>]*>棒グラフ<\/button>/)
  assert.match(markup, /role="tab" aria-selected="false"[^>]*>テーブル<\/button>/)
  assert.match(markup, /aria-label="グラフ出力へ"/)
  assert.equal(markup.match(/data-category-group=/g)?.length, 7)
  assert.match(markup, /攻撃倍率 20%・構成比 27\.7%/)
  assert.match(markup, /攻撃倍率 110%・構成比 7\.9%/)
  const path = 'ホーム / 物理・術比較ラボ / 操機術師の倍率分布ラボ / GG S3の攻撃倍率分布'
  assert.deepEqual([...markup.matchAll(/aria-label="([^"]+の場所をコピー)"/g)].map(m => m[1]),
    [path + 'の場所をコピー', path + ' / 設定の場所をコピー', path + ' / 棒グラフの場所をコピー'])
})

test('関連するページは親ページと同じ項目内のリストに表示する', () => {
  const parent = { ...DAMAGE_THREE_SKILL_ATTRIBUTE_MATRIX_ITEM, children: [ATTRIBUTE_EFFECTS_ITEM] }
  const props = { label: '関連ページ', groups: [{ label: '', items: [parent] }] }
  const markup = renderToStaticMarkup(createElement(NavigationDirectory, props))
  assert.deepEqual(linkTargets(NavigationDirectory, props), [parent.href, ATTRIBUTE_EFFECTS_ITEM.href])
  assert.match(markup, /<\/a>\s*<ul\b[^>]*>\s*<li\b/)
})

test('DC3の入口に計算結果一覧、計算詳細、実装範囲がこの順で並び、ホームに戻れる', () => {
  assert.deepEqual(parseHashRoute('#/dc3'), { view: 'dc3-home' })
  assert.equal(getStandardPageTitle('dc3-home'), 'DC3')
  const markup = renderToStaticMarkup(createElement(Dc3HomePage))
  const links = [...markup.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([^<]+)<\/a>/g)]
  assert.deepEqual(links.map(([, href, label]) => [href, label]), [
    ['#/', 'ホーム'],
    ['#/damage-3/comparison', '計算結果一覧'],
    ['#/damage-3', '計算詳細'],
    ['#/damage-3/coverage', '実装範囲'],
  ])
  for (const [, href, label] of links.slice(1)) {
    assert.equal(getStandardPageTitle(parseHashRoute(href).view), label)
  }
  assert.match(markup, /aria-label="ホーム \/ DC3の場所をコピー"/)
})

test('保管庫から全ての保管対象を重複なく開け、ホームにも戻れる', () => {
  assert.deepEqual(parseHashRoute('#/archive'), { view: 'archive' })
  assert.equal(getStandardPageTitle('archive'), '保管庫')
  const targets = linkTargets(ArchivePage)
  assert.deepEqual(targets.filter(href => href === '#/archive/damage-3'), ['#/archive/damage-3'])
  assert.ok(!targets.includes('#/damage-3') && !targets.includes('#/damage-3/comparison'))
  assert.match(renderToStaticMarkup(createElement(ArchivePage)), />Damage Calculator 3<\/a>/)
  assert.ok(targets.includes('#/'))
  const outsideArchive = [
    'physical-arts-lab', 'normal-elite-lab', 'normal-elite-stats', 'normal-elite-standardized', 'normal-elite-conversion',
    'normal-elite-bubbles', 'normal-elite-rank-spawns', 'mech-accord-lab', 'gg-s3-distribution',
    'attribute-effects', 'physical-arts-votes', 'physical-arts-operator-coverage',
    'physical-arts-relative-damage-margin', 'physical-arts-enemy-damage-totals', 'physical-arts-enemy-damage',
    'physical-arts-enemy-stat-level', 'skill-stage-definitions', 'main-enemy-spawns',
    'dc3-home', 'damage-three-comparison', 'damage-three', 'damage-three-coverage',
    'operator-wiki-views', 'operator-sd', 'graph-export', 'archive',
  ]
  const archived = APP_NAV_ITEMS.filter(item => !outsideArchive.includes(item.id))
  assert.deepEqual(targets.filter(href => href !== '#/').sort(), archived.map(item => item.href).sort())
  assert.match(renderToStaticMarkup(createElement(ArchivePage)), /aria-label="保管庫の場所をコピー"/)
})
