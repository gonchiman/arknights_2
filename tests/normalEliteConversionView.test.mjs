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
