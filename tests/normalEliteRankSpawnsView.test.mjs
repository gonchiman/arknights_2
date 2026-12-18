import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
import react from '@vitejs/plugin-react'
import { getStatMetricColor } from '../src/lib/statMetricColors.ts'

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
const render = props => renderToStaticMarkup(createElement(chart, { bins, metric: 'defense', ...props }))
const bars = svg => [...svg.matchAll(/<rect x="[^"]+" y="([^"]+)" width="([^"]+)" height="([^"]+)" fill="(?!transparent)([^"]+)"/g)]
  .map(([, top, width, height, fill]) => ({ top: Number(top), width: Number(width), height: Number(height), fill }))

test('通常敵は指標の基準色、エリートは黒を40%混ぜた色で、画面・凡例・出力をそろえる', () => {
  const size = { width: 928, height: 384 }
  for (const [metric, elite] of [['defense', '#3A5863'], ['magicResistance', '#6F4933']]) {
    const colors = [getStatMetricColor(metric), elite]
    const image = rankSpawnsChartImage({ title: 'ランク別の敵出現回数', metric, grouped: true, bins, conditions: [] })
    const legend = renderToStaticMarkup(image.legend)
    const plot = renderToStaticMarkup(image.chart(size))
    const screen = render({ ...size, metric })
    assert.ok(screen.includes(legend) && screen.includes(plot))
    assert.deepEqual([...legend.matchAll(/<rect [^>]*fill="([^"]+)"/g)].map(m => m[1]), colors)
    assert.deepEqual(bars(plot).map(bar => bar.fill), bins.flatMap(() => colors))
    assert.doesNotMatch(screen, /--enemy-level-/)
  }
})

test('棒の下段を通常敵、上段をエリートとし、画面とPNGでランク・軸・出現回数をそろえる', () => {
  const size = { width: 928, height: 384 }
  const html = render(size)
  const image = rankSpawnsChartImage({
    title: '防御力ランク別の敵出現回数', metric: 'defense', bins, conditions: ['メインストーリー', '出現回数', '集計版 v12', '分析版 v1'],
  })
  assert.equal(image.outputWidth, 1920)
  assert.equal(image.filenameParts[0], '積み上げヒストグラム')
  assert.equal(html, render({ ...size, grouped: true }))
  const plot = renderToStaticMarkup(image.chart(size))
  assert.ok(html.includes(plot))
  const legend = renderToStaticMarkup(image.legend)
  assert.ok(html.includes(legend))
  assert.match(legend, /通常敵 4,204回.*エリート 147回/)
  assert.match(html, />5,000<\/text>/)
  assert.match(html, /D 通常敵4,204回、エリート147回/)
  assert.match(plot, /下段は通常敵、上段はエリート/)
  const stacked = bars(plot)
  assert.equal(stacked.length, 20)
  const [normal, elite] = stacked.slice(2, 4)
  assert.ok(Math.abs(normal.width - (size.width - 68) / 10 * .96) < 1e-6)
  assert.ok(Math.abs(elite.top + elite.height - normal.top) < 1e-6)
  assert.ok(Math.abs(normal.height / elite.height - 4204 / 147) < 1e-6)
})

test('合計表示は指標色で全ランクを描き、区分別の棒の高さ・基準線・総出現回数を保つ', () => {
  const sample = bins.map(bin => {
    if (bin.rating === 'C') return { ...bin, normal: 120 }
    if (bin.rating === 'B') return { ...bin, elite: 203 }
    return bin
  })
  for (const metric of ['defense', 'magicResistance']) {
    const props = { bins: sample, metric, grouped: false }
    const image = rankSpawnsChartImage({ ...props, title: 'ランク別の敵出現回数', conditions: [] })
    assert.equal(image.filenameParts[0], 'ヒストグラム')
    const legend = renderToStaticMarkup(image.legend)
    assert.match(legend, /通常敵＋エリート 4,674回/)
    assert.ok(legend.includes(getStatMetricColor(metric)))
    for (const width of [285, 928]) {
      const size = { width, height: 384 }
      const html = render({ ...size, ...props })
      const plot = renderToStaticMarkup(image.chart(size))
      assert.ok(html.includes(legend) && html.includes(plot))
      assert.match(plot, /通常敵とエリートの合計。.*D 合計4,351回/)
      assert.doesNotMatch(plot, /下段|上段|--enemy-level-/)
      assert.equal(plot.match(/transform="rotate\(-90 /g)?.length ?? 0, width === 285 ? 10 : 0)
      const values = [...plot.matchAll(/class="chart-strip-label"[^>]*>([^<]+)<\/text>/g)].map(m => m[1])
      assert.deepEqual(values, ['0', '4,351', '120', '203', '0', '0', '0', '0', '0', '0'])
      const stacked = bars(render({ ...size, ...props, image: true, grouped: true }))
      const totals = bars(plot)
      assert.equal(totals.length, 10)
      totals.forEach(({ top, height, fill }, i) => {
        const lower = stacked[2 * i]
        const upper = stacked[2 * i + 1]
        assert.equal(fill, getStatMetricColor(metric))
        assert.equal(top, upper.top)
        assert.ok(Math.abs(height - (lower.height + upper.height)) < 1e-6)
      })
    }
  }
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
