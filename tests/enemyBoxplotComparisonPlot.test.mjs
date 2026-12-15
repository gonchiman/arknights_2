import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
import react from '@vitejs/plugin-react'

let server
let charts
let comparison
before(async () => {
  server = await createServer({
    configFile: false, plugins: [react()], cacheDir: 'node_modules/.vite/enemy-boxplot-comparison-test',
    resolve: { preserveSymlinks: true }, logLevel: 'error',
    server: { middlewareMode: true, watch: null, preTransformRequests: false, hmr: false }, appType: 'custom',
  })
  charts = await server.ssrLoadModule('/src/components/EnemyBoxplotComparisonPlot.tsx')
  comparison = await server.ssrLoadModule('/src/components/NormalEliteBoxplot.tsx')
})
after(async () => { await server?.close() })

const stats = {
  minimum: 0, firstQuartile: 85, median: 120, thirdQuartile: 220, maximum: 4000,
  lowerWhisker: 0, upperWhisker: 400, mean: 238,
  outliers: [{ value: 450, count: 0.5 }, { value: 4000, count: 2 }], outlierCount: 2.5,
}
const data = { hasData: true, series: [
  { key: 'defense', label: '防御力', validCount: 11409, missingCount: 201, statistics: stats },
  { key: 'magicResistance', label: '術耐性', validCount: 11409, missingCount: 201,
    statistics: { ...stats, firstQuartile: 0, median: 20, thirdQuartile: 30, maximum: 90,
      upperWhisker: 75, outliers: [{ value: 80, count: 3 }], outlierCount: 3 } },
] }
const render = options => renderToStaticMarkup(createElement(charts.EnemyBoxplotComparisonPlot,
  { data, scale: 'RAW', range: 'ALL', width: 960, ...options }))
const marks = markup => [...markup.matchAll(/<g class="enemy-boxplot-marks"[^>]*>(.*?)<\/g>/g)].map(match => match[1])
const medianPositions = markup => marks(markup).map(mark => Number(mark.match(/<line[^>]*x1="([^"]+)"[^>]*stroke-width="2.5"/)?.[1]))
const finite = markup => assert.doesNotMatch(markup, /NaN|Infinity|undefined/)
const axisTicks = markup => [...markup.matchAll(/<text[^>]*class="enemy-rating-comparison-tick">([^<]+)<\/text>/g)]
  .map(match => Number(match[1].replaceAll(',', '')))

test('normal and elite resistance keeps the same 0–100 axis on screen and in images with or without outliers', () => {
  const normal = { ...data.series[1].statistics, mean: 20, upperWhisker: 65, outliers: [{ value: 90, count: 3 }] }
  const series = [
    { key: 'normal', label: '通常敵', validCount: 100, statistics: normal },
    { key: 'elite', label: 'エリート', validCount: 80, statistics: {
      ...normal, firstQuartile: 20, median: 35, thirdQuartile: 50, mean: 35, upperWhisker: 80, maximum: 80,
      outliers: [], outlierCount: 0,
    } },
  ]
  for (const options of [{ width: 220 }, { width: 960 }, { width: 928, height: 425, imageMode: true }]) {
    const plot = range => renderToStaticMarkup(createElement(comparison.NormalEliteBoxplot,
      { metric: 'magicResistance', series, range, title: '術耐性の箱ひげ図', ...options }))
    const whiskers = plot('WHISKERS')
    const all = plot('ALL')
    for (const html of [whiskers, all]) {
      assert.deepEqual(axisTicks(html), [0, 20, 40, 60, 80, 100])
    }
    assert.deepEqual(medianPositions(whiskers), medianPositions(all))
    assert.doesNotMatch(whiskers, /class="enemy-boxplot-outlier"/)
    assert.match(all, /class="enemy-boxplot-outlier"/)
  }
})

test('normal and elite share an unscaled axis and keep directly labelled medians in both ranges', () => {
  const series = [
    { key: 'normal', label: '通常敵', validCount: 10, statistics: stats },
    { key: 'elite', label: 'エリート', validCount: 15, statistics: {
      ...stats, firstQuartile: 220, median: 500, thirdQuartile: 800, upperWhisker: 1600,
    } },
  ]
  const plot = (range, options = {}) => renderToStaticMarkup(createElement(comparison.NormalEliteBoxplot,
    { metric: 'defense', series, range, title: '防御力の箱ひげ図', width: 288, ...options }))
  for (const range of ['WHISKERS', 'ALL']) {
    const legend = renderToStaticMarkup(createElement(comparison.NormalEliteBoxplotLegend, { range }))
    assert.equal(legend.includes('外れ値'), range === 'ALL')
    for (const options of [{}, { imageMode: true, width: 928, height: 425 }]) {
      const html = plot(range, options)
      finite(html)
      assert.equal(axisTicks(html).at(-1), range === 'ALL' ? 4000 : 2000)
      assert.match(html, /防御力の箱ひげ図/)
      assert.match(html, /通常敵.*下ひげ 0.*中央値 120.*エリート.*中央値 500/)
      assert.equal((html.match(/class="enemy-boxplot-axis"/g) ?? []).length, 1)
      assert.equal((html.match(/class="enemy-boxplot-outlier"/g) ?? []).length, range === 'ALL' ? 4 : 0)
      const [normal, elite] = medianPositions(html)
      const zero = Number(html.match(/class="enemy-boxplot-axis".*?<line x1="([^"]+)"/)[1])
      assert.ok(Math.abs((normal - zero) / (elite - zero) - 120 / 500) < 1e-9)
      const labels = [...html.matchAll(/<text x="([^"]+)"[^>]*class="enemy-boxplot-median"[^>]*>([^<]+)<\/text>/g)]
      assert.deepEqual(labels.map(m => [Number(m[1]), m[2]]), [[normal, '120'], [elite, '500']])
      assert.doesNotMatch(html, /<button|<input|<select|tabindex=|onClick/)
    }
  }
  series[0].statistics = { ...stats, firstQuartile: 0, median: 0, thirdQuartile: 0.4, upperWhisker: 0.7 }
  series[1].statistics = null
  const missing = plot('WHISKERS')
  finite(missing)
  assert.match(missing, /enemy-boxplot-median" text-anchor="start">0<\/text>/)
  assert.match(missing, />0\.2<\/text>/)
  assert.match(missing, /データなし/)
})

test('raw axes remain independent while normalized median lines share one position', () => {
  const original = structuredClone(data)
  const raw = render()
  const normalized = render({ scale: 'MEDIAN' })
  assert.equal(marks(raw).length, 2)
  assert.notEqual(...medianPositions(raw))
  assert.equal(...medianPositions(normalized))
  assert.match(normalized, /中央値に対する倍率/)
  assert.match(raw, />4,000<\/text>/)
  assert.match(normalized, />33.33<\/text>/)
  assert.match(raw, /enemy-rating-comparison-series defense/)
  assert.match(raw, /enemy-rating-comparison-series magicResistance/)
  assert.deepEqual(data, original)
})

test('whisker-only bounds include the full box for interpolated quartiles beyond the last inlier', () => {
  const statistics = {
    minimum: 0, firstQuartile: 0, median: 0, thirdQuartile: 5, maximum: 20, mean: 5,
    lowerWhisker: 0, upperWhisker: 0, outliers: [{ value: 20, count: 1 }], outlierCount: 1,
  }
  const axis = charts.getBoxplotAxis([{ statistics }], 'WHISKERS')
  assert.ok(axis.maximum >= statistics.thirdQuartile && axis.maximum < statistics.maximum)
})

test('whisker range hides only outlier marks, retaining maximum bands and fractional outlier counts', () => {
  const all = render()
  const whiskers = render({ range: 'WHISKERS' })
  assert.equal((all.match(/class="enemy-boxplot-outlier"/g) ?? []).length, 3)
  assert.doesNotMatch(whiskers, /class="enemy-boxplot-outlier"/)
  assert.match(whiskers, /外れ値 2.5体（&lt;0.1%） · 点は非表示/)
  assert.match(whiskers, />4,000<\/text>/)
  assert.match(whiskers, />90<\/text>/)
  assert.ok(medianPositions(whiskers)[0] > medianPositions(all)[0], 'the box grows in the narrower whisker domain')
})

test('outlier information uses weighted frequency and valid counts across units and scales', () => {
  const weighted = structuredClone(data)
  weighted.series[0].validCount = 12.5
  weighted.series[0].missingCount = 87.5
  for (const scale of ['RAW', 'MEDIAN']) {
    for (const unit of ['体', '種類', '件']) {
      const markup = render({ data: weighted, scale, unit })
      assert.match(markup, new RegExp(`外れ値 2.5${unit}（20.0%）`))
      assert.doesNotMatch(markup, /2.5%/)
      finite(markup)
    }
  }
  const hidden = render({ data: weighted, showOutlierInfo: false })
  assert.doesNotMatch(hidden, /外れ値 /)
  assert.equal((hidden.match(/class="enemy-boxplot-outlier"/g) ?? []).length, 3)
  assert.match(render({ data: weighted, range: 'WHISKERS', showOutlierInfo: false }), /ひげ外 2.5体 非表示/)
})

test('zero median is unavailable only for normalization, independently of a missing series', () => {
  const special = structuredClone(data)
  special.series[0].statistics = Object.fromEntries(Object.keys(stats).map(key => [key, key === 'outliers' ? [] : 0]))
  special.series[1].statistics = null
  special.series[1].validCount = 0
  const raw = render({ data: special })
  const normalized = render({ data: special, scale: 'MEDIAN' })
  assert.equal(marks(raw).length, 1)
  assert.equal(marks(normalized).length, 0)
  assert.match(normalized, /換算不可（中央値0）/)
  assert.match(normalized, /データなし/)
  assert.match(normalized, /外れ値 0体（0.0%）/)
  assert.match(normalized, /外れ値 —/)
  finite(raw)
  finite(normalized)
})

test('zero-median normalization preserves original outlier information', () => {
  const special = structuredClone(data)
  special.series[0].statistics.median = 0
  special.series[0].validCount = 25
  assert.match(render({ data: special, scale: 'MEDIAN' }), /外れ値 2.5体（10.0%）/)
})

test('narrow and extended plots preserve finite geometry, bands, and read-only output', () => {
  for (const scale of ['RAW', 'MEDIAN']) {
    for (const range of ['ALL', 'WHISKERS']) {
      for (const width of [320, 960]) {
        const naturalHeight = charts.getEnemyBoxplotComparisonPlotHeight(scale)
        for (const height of [naturalHeight - 100, naturalHeight + 100]) {
          const markup = render({ scale, range, width, height, imageMode: true })
          finite(markup)
          assert.match(markup, /is-image/)
          assert.equal((markup.match(/class="chart-strip-title"/g) ?? []).length, 10)
          assert.doesNotMatch(markup, /<button|<input|<select|tabindex=|onClick|rotate\(/)
          const viewHeight = Number(markup.match(/viewBox="0 0 [\d.]+ ([\d.]+)"/)?.[1])
          assert.ok(viewHeight >= naturalHeight)
          for (const match of markup.matchAll(/\b(?:x|x1|x2|cx)="([\d.]+)"/g)) {
            assert.ok(Number(match[1]) <= width, `horizontal coordinate ${match[1]} fits ${width}`)
          }
          for (const match of markup.matchAll(/\b(?:y|y1|y2|cy)="([\d.]+)"/g)) {
            assert.ok(Number(match[1]) <= viewHeight, `vertical coordinate ${match[1]} fits ${viewHeight}`)
          }
        }
      }
    }
  }
})
