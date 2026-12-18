import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
import react from '@vitejs/plugin-react'

let server, chart, table
before(async () => {
  server = await createServer({
    configFile: false, plugins: [react()], appType: 'custom', logLevel: 'error',
    cacheDir: 'node_modules/.vite/normal-elite-conversion-test',
    server: { middlewareMode: true, watch: null, preTransformRequests: false, hmr: false },
  })
  const [plots, tables] = await Promise.all([
    server.ssrLoadModule('/src/components/NormalEliteConversionChart.tsx'),
    server.ssrLoadModule('/src/components/NormalEliteConversionTable.tsx'),
  ])
  chart = plots.NormalEliteConversionChart
  table = tables.NormalEliteConversionTable
})
after(async () => { await server?.close() })

const reference = { count: 100, defenseMean: 200, defenseSd: 400, resistanceMean: 20, resistanceSd: 20 }
const render = (component, props) => renderToStaticMarkup(createElement(component, { reference, ...props }))

test('画面と出力で術耐性0～100の両端と負の換算値を保つ', () => {
  for (const { width, image } of [{ width: 240 }, { width: 960 }, { width: 928, image: true }]) {
    for (const [resistance, expected] of [[0, '−200.00'], [10, '0.00'], [100, '1,800.00']]) {
      const svg = render(chart, { width, image, resistance })
      assert.ok(svg.includes(resistance + ' → ' + expected))
      assert.match(svg, /防御力 0 未満（理論値）/)
      assert.match(svg, /stroke-dasharray=/)
      assert.doesNotMatch(svg, /NaN|Infinity|undefined/)
      assert.equal(svg.includes('>術耐性</text>'), !image)
    }
  }
})

const labels = ['全敵', '通常敵＋エリート', '通常敵', 'エリート']
const otherReferences = {
  all: { ...reference, defenseMean: 180 }, both: { ...reference, defenseMean: 190 }, elite: { ...reference, defenseMean: 210 },
}
const exportDocument = mode => ({
  kind: 'normal-elite-conversion', title: '防御力・術耐性のZスコア換算', aggregationVersion: 'v12', analysisVersion: 'v1',
  conditions: ['メインストーリー', '出現回数', '通常敵'], reference,
  selection: { scope: 'main', unit: 'SPAWNS', enemy: 'normal', resistance: 37, mode },
})

test('一括出力のグラフと表は各条件の名称、換算結果とファイル名を揃える', async () => {
  const { folderImages } = await server.ssrLoadModule('/src/components/GraphExportFolderBatch.tsx')
  for (const mode of ['chart', 'table']) {
    const document = exportDocument(mode)
    const images = folderImages({ ...document, otherReferences })
    assert.deepEqual(images.map(item => item.label), labels)
    assert.deepEqual(folderImages(document).map(item => item.key), ['normal'])
    for (const [index, { image, prepared }] of images.entries()) {
      const expected = (520 + index * 10).toFixed(2)
      const target = 'メインストーリー・' + labels[index]
      if (mode === 'chart') {
        assert.ok(renderToStaticMarkup(image.legend).includes(target))
        assert.ok(renderToStaticMarkup(image.titleContent).includes(expected))
        assert.ok(image.filenameParts.includes(labels[index]))
      } else {
        assert.ok(prepared.frameProps.footer.includes(target))
        assert.ok(renderToStaticMarkup(prepared.frameProps.title).includes(expected))
        assert.ok(prepared.filename.includes('_' + labels[index] + '_'))
      }
    }
  }
})

test('グラフ出力は全4条件で入力値と平均値を個別に切り替え、換算式と換算線を保つ', async () => {
  const { folderImages } = await server.ssrLoadModule('/src/components/GraphExportFolderBatch.tsx')
  const document = { ...exportDocument('chart'), otherReferences }
  for (const markers of [
    undefined, { input: true, mean: true }, { input: true, mean: false },
    { input: false, mean: true }, { input: false, mean: false },
  ]) {
    const { input, mean } = markers ?? { input: true, mean: true }
    const images = folderImages(document, markers)
    assert.deepEqual(images.map(item => item.label), labels)
    for (const [index, { image, label }] of images.entries()) {
      const expected = (520 + index * 10).toFixed(2)
      const legend = renderToStaticMarkup(image.legend)
      const title = renderToStaticMarkup(image.titleContent)
      const svg = renderToStaticMarkup(image.chart({ width: 928, height: 384 }))
      assert.ok(legend.includes('メインストーリー・' + label))
      assert.match(legend, /出現回数\s+100回/)
      assert.match(title, /防御力 ≈ .*20\.0000.*× 術耐性/)
      assert.match(svg, /<line [^>]*stroke-width="2\.5"/)
      assert.match(svg, /<line [^>]*stroke-dasharray=/)
      assert.equal(legend.includes('入力値'), input)
      assert.equal(svg.includes('<circle'), input)
      assert.equal(/<path [^>]*stroke-dasharray=/.test(svg), input)
      assert.equal(svg.includes('37 → ' + expected), input)
      assert.equal(/術耐性\s*37/.test(svg), input)
      assert.equal(title.includes('術耐性 37'), input)
      assert.equal(title.includes('換算防御力 ' + expected), input)
      assert.equal(title.includes('共通のZスコア +0.850'), input)
      assert.equal(image.filenameParts.includes('術耐性 37'), input)
      assert.equal(legend.includes('平均値'), mean)
      assert.equal(/<path [^>]* Z"/.test(svg), mean)
    }
  }
})

test('画面と出力の換算表で入力値を1回だけ強調し、対応する防御力とZスコアを表示する', () => {
  for (const image of [false, true]) {
    for (const [resistance, count, defense, z] of [[0, 11, '−200.00', '−1.000'], [37, 12, '540.00', '+0.850']]) {
      const html = render(table, { resistance, image })
      const rows = html.match(/<tbody>(.*?)<\/tbody>/)[1].match(/<tr\b.*?<\/tr>/g)
      assert.equal(rows.length, count)
      const selected = rows.filter(row => row.includes('conversion-input-row'))
      assert.equal(selected.length, 1)
      assert.ok(selected[0].includes('>' + defense + '<'))
      assert.ok(selected[0].includes('>' + z + '<'))
      assert.equal(html.includes('role="region"'), !image)
    }
  }
})
