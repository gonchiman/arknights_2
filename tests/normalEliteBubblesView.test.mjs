import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
import react from '@vitejs/plugin-react'

let server, chart
before(async () => {
  server = await createServer({
    configFile: false, plugins: [react()], appType: 'custom', logLevel: 'error',
    cacheDir: 'node_modules/.vite/normal-elite-bubbles-test',
    server: { middlewareMode: true, watch: null, preTransformRequests: false, hmr: false },
  })
  chart = (await server.ssrLoadModule('/src/components/NormalEliteBubbleChart.tsx')).NormalEliteBubbleChart
})
after(async () => { await server?.close() })

const data = {
  reference: { count: 310, defenseMean: 500, defenseSd: 450, resistanceMean: 30, resistanceSd: 20 },
  points: [
    { defense: 100, resistance: 10, normal: 10, elite: 0, boss: 0 },
    { defense: 250, resistance: 20, normal: 10, elite: 20, boss: 1 },
    { defense: 800, resistance: 30, normal: 80, elite: 180, boss: 6 },
    { defense: 3000, resistance: 90, normal: 0, elite: 0, boss: 3 },
  ],
}
const render = (selection, image = true) => renderToStaticMarkup(createElement(chart, {
  data, selection, width: image ? 928 : 320, image,
}))

test('種類数を選ぶと区分別・合算の画面、読み上げ名と画像が同じ単位になる', async () => {
  const { bubblesChartImage } = await server.ssrLoadModule('/src/components/GraphExportBubbles.tsx')
  for (const mode of ['split', 'combined']) {
    const selection = { mode, groups: ['normal', 'elite'], unit: 'TYPES', limit: 500, focus: null }
    const snapshot = bubblesChartImage({ title: '防御力・術耐性別の種類数の割合', aggregationVersion: 'v12', analysisVersion: 'v4',
      selection, conditions: ['メインストーリー', '種類数', '防御力 0～500', '注目なし'], data })
    assert.match(renderToStaticMarkup(snapshot.legend), /種類数の割合/)
    for (const html of [render(selection, false), renderToStaticMarkup(snapshot.chart({ width: 928, height: 380 }))]) {
      assert.match(html, /種類数の割合/)
      assert.match(html, mode === 'split' ? /全100種類/ : /全300種類/)
      assert.doesNotMatch(html, /出現割合|[0-9]回/)
    }
  }
})

test('相関係数のPNGは全範囲と絞り込みの両表を1回ずつ表示し、欠損と符号を維持する', async () => {
  const { prepareBubbleCorrelationImage, bubblesComposition } = await server.ssrLoadModule('/src/components/GraphExportBubbles.tsx')
  const row = { group: 'normal', types: 3, spawns: 1200, typeR: -0.0128, spawnR: 0.5 }
  const document = {
    title: '防御力と術耐性の相関係数', aggregationVersion: 'v12', analysisVersion: 'v4',
    conditions: ['メインストーリー', '通常敵', '防御力 0～500'],
    correlations: [{ limit: 'all', rows: [row] },
      { limit: 500, rows: [{ ...row, types: 1, spawns: 20, typeR: null, spawnR: null }] }],
  }
  assert.equal(bubblesComposition(document), 'テーブル')
  const prepared = prepareBubbleCorrelationImage(document)
  const html = renderToStaticMarkup(prepared.frameProps.children)
  assert.equal(html.match(/<table /g)?.length, 2)
  assert.match(html, /防御力 全範囲.*1,200.*\+0\.500.*-0\.013.*防御力 0～500.*>20<.*>—<.*>—</)
  assert.match(prepared.filename, /通常敵.*500.*v12.*v4/)
  assert.equal(prepared.output.width, 1920)
  assert.equal(prepared.aspectRatio, 16 / 9)
  assert.equal(prepareBubbleCorrelationImage({ ...document, correlations: undefined }), null)
})

test('出現割合が同じ円は3区分・両範囲・画像出力で同じ面積を保つ', () => {
  const radii = []
  for (const image of [true, false]) {
    for (const limit of [500, 'all']) {
      const html = render({ limit, focus: { defense: 250, resistance: 20 } }, image)
      assert.equal(html.match(/>10\.00%<\/span>/g)?.length, 3)
      assert.doesNotMatch(html, /NaN|Infinity|undefined/)
      const panels = [...html.matchAll(/<svg class="bubble-plot"[^>]*>(.*?)<\/svg>/gs)]
      assert.equal(panels.length, 3)
      for (const [, panel] of panels) {
        assert.match(panel, /class="bubble-reference"/)
        assert.equal(panel.includes('>術耐性</text>'), !image)
        radii.push(Number(panel.match(/<circle r="([\d.]+)"/)[1]))
      }
      if (limit === 500) {
        assert.match(html, /通常敵 20\.0%/)
        assert.match(html, /エリート 10\.0%/)
        assert.match(html, /ボス 10\.0%/)
      }
    }
  }
  assert.ok(radii[0] > 0 && radii.every(radius => radius === radii[0]))
})

test('一部の区分に存在しない組み合わせは0回で円を描かず、指定なしなら範囲内の件数を表示する', () => {
  const focused = render({ limit: 500, focus: { defense: 100, resistance: 10 } })
  assert.match(focused, />0回<\/strong><span>0\.00%/)
  assert.equal(focused.match(/<circle /g)?.length, 4)
  const unselected = render({ limit: 500, focus: null })
  assert.match(unselected, /20回<\/strong><span>2通り/)
  assert.match(unselected, /20回<\/strong><span>1通り/)
  assert.match(unselected, /1回<\/strong><span>1通り/)
  assert.doesNotMatch(unselected, /stroke-dasharray="2 3"/)
})

test('ボスだけにある座標を選択しても3区分を共通の順序・配色で描く', () => {
  for (const image of [true, false]) {
    const html = render({ limit: 'all', focus: { defense: 3000, resistance: 90 } }, image)
    assert.deepEqual([...html.matchAll(/class="bubble-panel enemy-level-([a-z]+)"/g)].map(m => m[1]),
      ['normal', 'elite', 'boss'])
    assert.equal(html.match(/>0回<\/strong><span>0\.00%/g)?.length, 2)
    assert.match(html, />ボス<\/h3><span>全10回<\/span>.*3回<\/strong><span>30\.00%/)
    assert.match(html, image ? /repeat\(3, minmax\(0, 1fr\)\)/ : /grid-template-columns:1fr/)
    assert.doesNotMatch(html, /NaN|Infinity|undefined/)
  }
})

test('選んだ区分だけを共通順に並べ、出力名・表示範囲の割合・列幅をそろえる', async () => {
  const { bubblesChartImage } = await server.ssrLoadModule('/src/components/GraphExportBubbles.tsx')
  const labels = { normal: '通常敵', elite: 'エリート', boss: 'ボス' }
  for (const groups of [
    ['normal'], ['elite'], ['boss'], ['elite', 'normal'], ['boss', 'normal'], ['boss', 'elite'],
    ['boss', 'elite', 'normal'], undefined,
  ]) {
    const selection = { limit: 500, groups, focus: null }
    const visible = Object.keys(labels).filter(key => !groups || groups.includes(key))
    const snapshot = bubblesChartImage({ title: 'テスト', aggregationVersion: 'v12', analysisVersion: 'v2',
      selection, conditions: ['メインストーリー', '出現回数', '防御力 0～500', '注目なし'], data })
    assert.equal(snapshot.filenameParts[1], visible.map(key => labels[key]).join('・'))
    const image = renderToStaticMarkup(snapshot.chart({ width: 928, height: 380 }))
    const screen = renderToStaticMarkup(createElement(chart, { data, selection, width: 928 }))
    for (const html of [screen, image]) {
      const panels = [...html.matchAll(/class="bubble-panel enemy-level-([a-z]+)"/g)]
      assert.deepEqual(panels.map(m => m[1]), visible)
      const width = Math.floor((928 - 16 * (visible.length - 1)) / visible.length)
      assert.ok(html.includes(`class="bubble-plot" width="${width}"`))
      for (const [key, name] of Object.entries(labels)) {
        assert.equal(html.includes(name), visible.includes(key))
        if (visible.includes(key)) assert.ok(html.includes(name + (key === 'normal' ? ' 20.0%' : ' 10.0%')))
      }
      assert.doesNotMatch(html, /NaN|Infinity|undefined/)
    }
  }
})

test('合算は画面とPNGで同じ座標を1つにまとめ、表示範囲外の出現も分母に含める', async () => {
  const { bubblesChartImage } = await server.ssrLoadModule('/src/components/GraphExportBubbles.tsx')
  const focus = { defense: 250, resistance: 20 }
  for (const [groups, label, total, count, coverage, circles] of [
    [['elite', 'normal'], '通常敵＋エリート', 300, 30, '13.3%', 2],
    // 防御力100・術耐性10に出現するのは通常敵だけ。
    [['boss', 'elite'], 'エリート＋ボス', 210, 21, '10.0%', 1],
    [['normal', 'elite', 'boss'], '全敵', 310, 31, '13.2%', 2],
  ]) {
    const selection = { mode: 'combined', limit: 500, groups, focus }
    const snapshot = bubblesChartImage({ title: 'テスト', aggregationVersion: 'v12', analysisVersion: 'v3',
      selection, conditions: ['メインストーリー', '出現回数', '防御力 0～500', '注目 防御力 250・術耐性 20'], data })
    assert.match(snapshot.title, /合算/)
    const filename = snapshot.filenameParts.join('_')
    assert.match(filename, /合算/)
    assert.ok(filename.includes(label))
    const image = renderToStaticMarkup(snapshot.chart({ width: 928, height: 380 }))
    for (const html of [render(selection, false), image]) {
      const plots = [...html.matchAll(/<svg class="bubble-plot"[^>]*>(.*?)<\/svg>/gs)]
      assert.equal(plots.length, 1)
      assert.equal(plots[0][1].match(/<circle /g)?.length, circles)
      assert.ok(html.includes('全' + total + '回'))
      assert.ok(html.includes('>' + count + '回</strong><span>10.00%'))
      assert.ok(html.includes(label + ' ' + coverage))
    }
  }
})
