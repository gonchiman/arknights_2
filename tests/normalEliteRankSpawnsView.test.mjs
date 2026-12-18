import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
import react from '@vitejs/plugin-react'

let server, chart, rankSpawnsChartImage
before(async () => {
  server = await createServer({
    configFile: false, plugins: [react()], appType: 'custom', logLevel: 'error',
    cacheDir: 'node_modules/.vite/normal-elite-rank-spawns-test',
    server: { middlewareMode: true, watch: null, preTransformRequests: false, hmr: false, ws: false },
  })
  chart = (await server.ssrLoadModule('/src/components/NormalEliteRankSpawnsChart.tsx')).NormalEliteRankSpawnsChart
  rankSpawnsChartImage = (await server.ssrLoadModule('/src/components/GraphExportRankSpawns.tsx')).rankSpawnsChartImage
})
after(async () => { await server?.close() })

const bins = ['E', 'D', 'C', 'B', 'B+', 'A', 'A+', 'S', 'S+', 'SS'].map(rating => ({
  rating, normal: rating === 'D' ? 4204 : 0, elite: rating === 'D' ? 147 : 0,
}))
const render = props => renderToStaticMarkup(createElement(chart, { bins, ...props }))

test('棒の下段を通常敵、上段をエリートとし、画面とPNGでランク・軸・出現回数をそろえる', () => {
  const size = { width: 928, height: 384 }
  const html = render(size)
  const image = rankSpawnsChartImage({
    title: '防御力ランク別の敵出現回数', bins, conditions: ['メインストーリー', '出現回数', '集計版 v12', '分析版 v1'],
  })
  assert.equal(image.outputWidth, 1920)
  const plot = renderToStaticMarkup(image.chart(size))
  assert.ok(html.includes(plot))
  const legend = renderToStaticMarkup(image.legend)
  assert.ok(html.includes(legend))
  assert.match(legend, /通常敵 4,204回.*エリート 147回/)
  assert.match(html, />5,000<\/text>/)
  assert.match(html, /D 通常敵4,204回、エリート147回/)
  assert.match(plot, /下段は通常敵、上段はエリート/)
  const bars = [...plot.matchAll(/<rect x="[^"]+" y="([^"]+)" width="([^"]+)" height="([^"]+)" fill="var\(--enemy-level-(elite|normal)\)"/g)]
  assert.equal(bars.length, 20)
  const [, normalY, width, normalH, lower] = bars[2]
  const [, eliteY, , eliteH, upper] = bars[3]
  assert.deepEqual([lower, upper], ['normal', 'elite'])
  assert.ok(Math.abs(Number(width) - (size.width - 68) / 10 * .96) < 1e-6)
  assert.ok(Math.abs(Number(eliteY) + Number(eliteH) - Number(normalY)) < 1e-6)
  assert.ok(Math.abs(Number(normalH) / Number(eliteH) - 4204 / 147) < 1e-6)
})

test('狭い画面では数値だけを回転し、出現しないランクも両区分の0を残す', () => {
  for (const width of [285, 736]) {
    const html = render({ width })
    assert.equal(html.match(/transform="rotate\(-90 /g)?.length ?? 0, width === 285 ? 20 : 0)
    assert.equal(html.match(/class="chart-strip-label"[^>]*>0<\/text>/g)?.length, 18)
    assert.match(html, />SS<\/text>/)
    assert.doesNotMatch(html, /NaN|Infinity|undefined|tabindex|<title/)
  }
})
