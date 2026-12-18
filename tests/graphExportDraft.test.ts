import assert from 'node:assert/strict'
import test, { type TestContext } from 'node:test'
import { dc3CoverageRanges } from '../src/lib/dc3CoverageImageRanges.ts'
import { getEnemyRatingRanges } from '../src/lib/enemyStatRatings.ts'
import { buildGgS3Distribution, GG_S3_V1 } from '../src/lib/ggS3Distribution.ts'
import { graphExportReturnHash, openGraphExport, readGraphExportDraft, type GraphExportDraft } from '../src/lib/graphExportDraft.ts'
import {
  INK_PAVILION_ROUTE_CLASS_DISPLAY_VERSION, INK_PAVILION_ROUTE_CLASS_VERSION,
} from '../src/lib/inkPavilionRouteClasses.ts'
import { RELATIVE_DAMAGE_MARGIN_BIN_WIDTH } from '../src/lib/physicalArtsRelativeDamageMargin.ts'
import { normalEliteBoxplotDocuments } from '../src/lib/normalEliteBoxplot.ts'
import { buildBubbleCorrelations } from '../src/lib/normalEliteBubbleCorrelation.ts'
import { CONVERSION_ENEMIES, CONVERSION_LINES, conversionDocuments, conversionSeries } from '../src/lib/normalEliteConversion.ts'
import { RANK_SPAWN_METRICS } from '../src/lib/normalEliteRankSpawns.ts'
import { NORMAL_ELITE_METRICS } from '../src/lib/normalEliteStats.ts'
import { DEFAULT_NORMAL_ELITE_SELECTION } from '../src/lib/normalEliteStatsTable.ts'
import { parseHashRoute } from '../src/lib/routes.ts'
import { summarizeSkillDamageRateHistogram } from '../src/lib/skillDamageRateHistogram.ts'
import { createSkillJsonSelectionKey } from '../src/lib/skillJsonAnalysis.ts'

function mockBrowser(t: TestContext) {
  const items = new Map<string, string>()
  const location = { hash: '' }
  const history = { state: {}, replacedUrl: '', replaceState(_state: unknown, _title: string, url: string) { this.replacedUrl = url } }
  const sessionStorage = {
    setItem(key: string, value: string) { items.set(key, value) },
    getItem(key: string) { return items.get(key) ?? null },
  }
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'window')
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { sessionStorage, history, location } })
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'window', previous)
    else Reflect.deleteProperty(globalThis, 'window')
  })
  return { sessionStorage, history, location }
}

const votes = { physicalWins: 6.5, ties: 1, artsWins: 2.5, count: 10 }
const conditions = ['集計版 v11', '全体', '属性限定効果を適用']
const common = { aggregationVersion: 'v11', scope: 'all', kind: 'COUNTER', policy: 'apply', scrollLeft: 31, scrollY: 282 } as const
const sourceLab = 'physical-arts'

test('DC3は元のページ・スキル指定と表を保存し、無関係な戻り先や不揃いな列を拒否する', t => {
  const browser = mockBrowser(t)
  const table = { columns: [{ label: '項目' }, { label: '値', numeric: true }], rows: [['最終攻撃力', '3,319']] }
  for (const hash of ['#/damage-3/comparison', '#/damage-3/coverage',
    '#/damage-3?operatorId=char_350_surtr&skillId=skchr_surtr_3&skillIndex=3&levelIndex=9']) {
    const draft = {
      document: { kind: 'dc3-table', title: '計算結果', conditions: ['スルト S3'], table },
      returnView: { tab: 'dc3', hash },
    } satisfies GraphExportDraft
    openGraphExport(draft)
    const id = new URLSearchParams(browser.location.hash.split('?')[1]).get('draft')!
    assert.equal(browser.history.replacedUrl, hash)
    assert.equal(graphExportReturnHash(id, '', 'dc3'), hash)
    assert.deepEqual(readGraphExportDraft(id), draft)
    for (const invalid of [{ ...draft, returnView: { tab: 'dc3', hash: '#/archive' } },
      { ...draft, sourceLab }, { ...draft, document: { ...draft.document, table: { ...table, rows: [['不足']] } } }]) {
      browser.sessionStorage.setItem('arknights-graph-export:v1:' + id, JSON.stringify(invalid))
      assert.equal(readGraphExportDraft(id), null)
    }
  }
})

test('DC3の対応状況は対象なしを保持し、件数が一致しないグラフを拒否する', t => {
  const browser = mockBrowser(t)
  const bar = { label: '総合', unit: 'スキル', total: 1,
    buckets: [{ key: 'SUPPORTED', label: '対応', count: 1, color: 'var(--coverage-bar-blue)' }] }
  const draft = {
    document: { kind: 'dc3-coverage', title: '対応状況', conditions: [],
      rows: [bar, { ...bar, total: 0, buckets: [{ ...bar.buckets[0], count: 0 }] }] },
    returnView: { tab: 'dc3', hash: '#/damage-3/coverage' },
  } satisfies GraphExportDraft
  openGraphExport(draft)
  const id = new URLSearchParams(browser.location.hash.split('?')[1]).get('draft')!
  assert.deepEqual(readGraphExportDraft(id), draft)
  for (const groupSize of [0, -1, 1.2, 3]) {
    browser.sessionStorage.setItem('arknights-graph-export:v1:' + id, JSON.stringify({
      ...draft, document: { ...draft.document, groupSize },
    }))
    assert.equal(readGraphExportDraft(id), null)
  }
  bar.total = 2
  browser.sessionStorage.setItem('arknights-graph-export:v1:' + id, JSON.stringify(draft))
  assert.equal(readGraphExportDraft(id), null)
})

test('DC3の版別グラフは項目ごとに最大6行ずつ、重複や抜けなく出力する', () => {
  const groups = ['総合', 'スキル', '素質', '特性']
  const rows = groups.flatMap(name => Array.from({ length: 11 }, (_, index) => ({ label: `${name} v${index + 1}` })))
  assert.deepEqual(dc3CoverageRanges(rows.slice(0, 4)), [])
  const pages = dc3CoverageRanges(rows, 11)
  assert.equal(pages.length, 8)
  assert.equal(pages[0].label, '総合 v1 ～ 総合 v6')
  assert.equal(pages[7].label, '特性 v7 ～ 特性 v11')
  assert.deepEqual(pages.flatMap(page => rows.slice(page.start, page.end)), rows)
  for (const page of pages) {
    assert.ok(page.end - page.start <= 6)
    assert.equal(Math.floor(page.start / 11), Math.floor((page.end - 1) / 11))
  }
})

test('段階定義の変更履歴は得票と集計条件を保持し、旧2列の出力も元のページへ戻せる', t => {
  const browser = mockBrowser(t)
  const legacyRows = [{ version: 'v2', summary: '更新' }, { version: 'v1', summary: '初版' }]
  const rows = [{ ...legacyRows[0], votes: null }, { ...legacyRows[1], votes }]
  const draft = {
    sourceLab,
    document: { kind: 'skill-stage-history', title: 'スキル段階定義の変更履歴', conditions: ['メインストーリー', '敵集計 v12', 'スキル単位'], rows },
    returnView: { tab: 'skill-stage-definitions' },
  } satisfies GraphExportDraft
  const roundTrip = (data: GraphExportDraft) => {
    openGraphExport(data)
    return readGraphExportDraft(new URLSearchParams(browser.location.hash.split('?')[1]).get('draft')!)
  }
  assert.deepEqual(roundTrip(draft), draft)
  const legacy = { ...draft, document: { ...draft.document, rows: legacyRows, conditions: [] } }
  assert.deepEqual(roundTrip(legacy), legacy)
  assert.equal(browser.history.replacedUrl, '#/labs/physical-arts/skill-stage-definitions')
  assert.deepEqual(parseHashRoute(browser.history.replacedUrl), { view: 'skill-stage-definitions' })
  for (const invalid of [[], [...rows].reverse(), [{ version: 'v1', summary: '' }], [rows[0], legacyRows[1]],
    [{ ...legacyRows[1], votes: { ...votes, count: 12 } }], [{ ...legacyRows[1], votes: { ...votes, ties: -1 } }]]) {
    assert.equal(roundTrip({ ...draft, document: { ...draft.document, rows: invalid } }), null)
  }
})

const operator = { operatorName: 'スルト', operatorId: 'surtr', votes }
const skill = { key: 'surtr-1', skillIndex: 1, skillName: 'レーヴァテイン', votes }
const list = { query: 'スルト', unit: 'rate', page: 2 } as const
const sort = { key: 'skillIndex', direction: 'asc' } as const
const marginBins = Array.from({ length: 200 / RELATIVE_DAMAGE_MARGIN_BIN_WIDTH }, (_, index) => {
  const lower = -100 + index * RELATIVE_DAMAGE_MARGIN_BIN_WIDTH
  return { lower, upper: lower + RELATIVE_DAMAGE_MARGIN_BIN_WIDTH, votes: lower === 0 ? 6.5 : lower === -80 ? 2.5 : 0 }
})
const marginResult = {
  bins: marginBins, physical: { votes: 6.5, median: 5, p90: 5 }, arts: { votes: 2.5, median: 75, p90: 75 },
  ties: 1, totalVotes: 10, skillCount: 2, stageCount: 3,
}

test('相対ダメージ差の階級・出力型・オペレーターを保持し、分析ページへ戻る', t => {
  const browser = mockBrowser(t)
  const result = marginResult
  for (const [outputKind, outputLabel] of [['COUNTER', '反撃型'], ['ALL', '全出力型']] as const) {
    const draft = {
      sourceLab,
      document: { kind: 'relative-damage-margin', title: 'ダメージ差', conditions: [...conditions, outputLabel], outputKind, result },
      returnView: { tab: 'relative-damage-margin', outputKind, aggregationVersion: 'v12', scrollY: 140 },
    } satisfies GraphExportDraft
    openGraphExport(draft)
    const id = new URLSearchParams(browser.location.hash.split('?')[1]).get('draft')!
    assert.deepEqual(readGraphExportDraft(id), draft)
    assert.deepEqual(parseHashRoute(browser.history.replacedUrl), { view: 'physical-arts-relative-damage-margin', exportReturn: id })

    const selection = { id: 'surtr', name: 'スルト' }
    const selectedDraft = {
      ...draft,
      document: { ...draft.document, operator: selection },
      returnView: { ...draft.returnView, operatorId: selection.id },
    } satisfies GraphExportDraft
    openGraphExport(selectedDraft)
    const selectedId = new URLSearchParams(browser.location.hash.split('?')[1]).get('draft')!
    assert.deepEqual(readGraphExportDraft(selectedId), selectedDraft)
    assert.deepEqual(parseHashRoute(browser.history.replacedUrl), { view: 'physical-arts-relative-damage-margin', exportReturn: selectedId })

    for (const invalid of [
      { ...draft, returnView: { ...draft.returnView, outputKind: outputKind === 'ALL' ? 'COUNTER' : 'ALL' } },
      { ...draft, document: { ...draft.document, outputKind: 'UNKNOWN' }, returnView: { ...draft.returnView, outputKind: 'UNKNOWN' } },
      { ...draft, document: { ...draft.document, result: { ...result, bins: marginBins.slice(1) } } },
      { ...draft, document: { ...draft.document, result: { ...result, totalVotes: 9 } } },
      { ...selectedDraft, returnView: { ...selectedDraft.returnView, operatorId: 'ash' } },
      { ...selectedDraft, returnView: draft.returnView },
      { ...selectedDraft, document: draft.document },
      { ...selectedDraft, document: { ...selectedDraft.document, operator: { ...selection, name: ' ' } } },
      { ...selectedDraft, document: { ...selectedDraft.document, operator: { ...selection, id: ' ' } },
        returnView: { ...selectedDraft.returnView, operatorId: ' ' } },
    ]) {
      browser.sessionStorage.setItem('arknights-graph-export:v1:' + id, JSON.stringify(invalid))
      assert.equal(readGraphExportDraft(id), null)
    }
  }
})

test('相対ダメージ差の個別スキルを保存し、不整合な選択を復元しない', t => {
  const browser = mockBrowser(t)
  const selectedOperator = { id: 'surtr', name: 'スルト' }
  const identity = { operatorId: selectedOperator.id, skillIndex: 3, skillId: 'surtr-s3' }
  const selectedSkill = { key: createSkillJsonSelectionKey(identity), name: 'ラグナロク', index: identity.skillIndex }
  const draft = {
    sourceLab,
    document: {
      kind: 'relative-damage-margin', title: 'ダメージ差', conditions: [...conditions, '全出力型'], outputKind: 'ALL',
      operator: selectedOperator, skill: selectedSkill, result: { ...marginResult, skillCount: 1 },
    },
    returnView: {
      tab: 'relative-damage-margin', outputKind: 'ALL', aggregationVersion: 'v12', scrollY: 140,
      operatorId: selectedOperator.id, skillKey: selectedSkill.key,
    },
  } satisfies GraphExportDraft
  openGraphExport(draft)
  const id = new URLSearchParams(browser.location.hash.split('?')[1]).get('draft')!
  assert.deepEqual(readGraphExportDraft(id), draft)
  assert.deepEqual(parseHashRoute(browser.history.replacedUrl), { view: 'physical-arts-relative-damage-margin', exportReturn: id })

  const differentSkillKey = createSkillJsonSelectionKey({ ...identity, skillIndex: 2, skillId: 'surtr-s2' })
  const differentOperatorKey = createSkillJsonSelectionKey({ ...identity, operatorId: 'ash' })
  for (const invalid of [
    { ...draft, returnView: { ...draft.returnView, skillKey: differentSkillKey } },
    { ...draft, returnView: { ...draft.returnView, skillKey: undefined } },
    { ...draft, document: { ...draft.document, skill: undefined } },
    { ...draft, document: { ...draft.document, operator: undefined }, returnView: { ...draft.returnView, operatorId: undefined } },
    { ...draft, document: { ...draft.document, skill: { ...selectedSkill, name: ' ' } } },
    { ...draft, document: { ...draft.document, skill: { ...selectedSkill, index: 0 } } },
    { ...draft, document: { ...draft.document, skill: { ...selectedSkill, index: 1.5 } } },
    { ...draft, document: { ...draft.document, skill: { ...selectedSkill, index: 2 } } },
    ...[differentOperatorKey, 'not-json', ' '].map(key => ({
      ...draft, document: { ...draft.document, skill: { ...selectedSkill, key } }, returnView: { ...draft.returnView, skillKey: key },
    })),
  ]) {
    browser.sessionStorage.setItem('arknights-graph-export:v1:' + id, JSON.stringify(invalid))
    assert.equal(readGraphExportDraft(id), null)
  }
})

test('GG S3の倍率分布は7行を維持して操機術師の子ラボへ戻る', t => {
  const browser = mockBrowser(t)
  const { table, population, sampling, battle } = buildGgS3Distribution()
  assert.deepEqual(table.rows, [
    ['20%', '17.28発', '27.7%'], ['35%', '14.95発', '23.9%'], ['50%', '11.34発', '18.2%'],
    ['65%', '7.54発', '12.1%'], ['80%', '4.16発', '6.7%'], ['95%', '2.26発', '3.6%'], ['110%', '4.95発', '7.9%'],
  ])
  const document = {
    kind: 'gg-s3-distribution', title: 'GG S3の攻撃倍率分布', table,
    conditions: [population, sampling, battle], aggregationVersion: GG_S3_V1.enemyVersion, analysisVersion: GG_S3_V1.version,
  } as const
  const returnView = { tab: document.kind, aggregationVersion: document.aggregationVersion }
  const draft = { sourceLab, document, returnView } satisfies GraphExportDraft
  openGraphExport(draft)
  const id = new URLSearchParams(browser.location.hash.split('?')[1]).get('draft')!
  assert.deepEqual(readGraphExportDraft(id), draft)
  assert.equal(browser.history.replacedUrl, '#/labs/physical-arts/mech-accord/gg-s3-distribution?exportReturn=' + id)
  assert.deepEqual(parseHashRoute(browser.history.replacedUrl), { view: document.kind, exportReturn: id })
  for (const invalid of [
    { ...draft, document: { ...document, table: { ...table, rows: table.rows.slice(1) } } },
    { ...draft, document: { ...document, analysisVersion: 'v2' } },
    { ...draft, returnView: { ...returnView, aggregationVersion: 'v11' } },
    { ...draft, returnView: { ...returnView, tab: 'normal-elite-stats' } },
  ]) {
    browser.sessionStorage.setItem('arknights-graph-export:v1:' + id, JSON.stringify(invalid))
    assert.equal(readGraphExportDraft(id), null)
  }
})

test('GG S3の棒グラフは7本の未丸めの構成比と試算条件を保持する', t => {
  const browser = mockBrowser(t)
  const { bins, table, population, sampling, battle, versions } = buildGgS3Distribution()
  const document = {
    kind: 'gg-s3-distribution-chart', title: 'GG S3の攻撃倍率分布', bins,
    conditions: [population, sampling, battle], footerConditions: [versions],
    aggregationVersion: GG_S3_V1.enemyVersion, analysisVersion: GG_S3_V1.version,
  } as const
  const returnView = { tab: 'gg-s3-distribution', aggregationVersion: document.aggregationVersion } as const
  const draft = { sourceLab, document, returnView } satisfies GraphExportDraft
  openGraphExport(draft)
  const id = new URLSearchParams(browser.location.hash.split('?')[1]).get('draft')!
  assert.deepEqual(readGraphExportDraft(id), draft)
  assert.deepEqual(parseHashRoute(browser.history.replacedUrl), { view: returnView.tab, exportReturn: id })
  assert.ok(Math.abs(bins.reduce((sum, bin) => sum + bin.share, 0) - 100) < 1e-9)
  assert.deepEqual(bins.map(b => [b.scale + '%', b.hits.toFixed(2) + '発', b.share.toFixed(1) + '%']), table.rows)
  for (const invalid of [
    { ...document, bins: bins.slice(1) },
    { ...document, bins: [...bins].reverse() },
    { ...document, bins: [{ ...bins[0], share: 110 }, ...bins.slice(1)] },
    { ...document, footerConditions: null },
    { ...document, analysisVersion: 'v2' },
  ]) {
    browser.sessionStorage.setItem('arknights-graph-export:v1:' + id, JSON.stringify({ ...draft, document: invalid }))
    assert.equal(readGraphExportDraft(id), null)
  }
})

test('通常敵・エリートのステータス比較は一覧・個別の表と集計条件を保持して子ラボのページへ戻る', t => {
  const browser = mockBrowser(t)
  const aggregationVersion = 'v12'
  for (const selection of [
    { mode: 'list', scope: 'main', unit: 'SPAWNS', statistic: 'median', metric: 'defense' },
    { mode: 'detail', scope: 'all', unit: 'TYPES', statistic: 'mean', metric: 'magicResistance' },
  ] as const) {
    const list = selection.mode === 'list'
    const columns = [
      { label: list ? 'ステータス' : '統計量' }, { label: '通常敵', numeric: true },
      { label: 'エリート', numeric: true }, { label: '差', numeric: true },
    ]
    const rows = Array.from({ length: list ? 7 : 8 }, () => [list ? '防御力' : '中央値', '100', '250', '+150'])
    const document = {
      kind: 'normal-elite-stats', title: 'ステータス比較', conditions: ['分析版 v1'], aggregationVersion,
      table: { columns, rows },
    } as const
    const returnView = { tab: 'normal-elite-stats', aggregationVersion, ...selection } as const
    const draft = { sourceLab, document, returnView } satisfies GraphExportDraft
    openGraphExport(draft)
    const id = new URLSearchParams(browser.location.hash.split('?')[1]).get('draft')!
    assert.deepEqual(readGraphExportDraft(id), draft)
    assert.deepEqual(parseHashRoute(browser.history.replacedUrl), { view: 'normal-elite-stats', exportReturn: id })

    for (const invalid of [
      { ...draft, document: { ...document, table: { columns, rows: rows.slice(1) } } },
      { ...draft, document: { ...document, table: { columns: columns.slice(1), rows: rows.map(row => row.slice(1)) } } },
      { ...draft, document: { ...document, table: { columns, rows: rows.map(row => [row[0], 100, '250', '+150']) } } },
      { ...draft, returnView: { ...returnView, aggregationVersion: 'v11' } },
      { ...draft, document: { ...document, aggregationVersion: 'v11' }, returnView: { ...returnView, aggregationVersion: 'v11' } },
      { ...draft, returnView: { ...returnView, mode: list ? 'detail' : 'list' } },
      { ...draft, returnView: { ...returnView, metric: 'unknown' } },
      { ...draft, returnView: { ...returnView, statistic: 'variance' } },
      { ...draft, returnView: { ...returnView, unit: 'MAPS' } },
    ]) {
      browser.sessionStorage.setItem('arknights-graph-export:v1:' + id, JSON.stringify(invalid))
      assert.equal(readGraphExportDraft(id), null)
    }
  }
})

test('ステータス比較の箱ひげ図とテーブルは表示範囲と設定の開閉を含めて復元する', t => {
  const browser = mockBrowser(t)
  const aggregationVersion = 'v12'
  const selection = { scope: 'all', metric: 'massLevel', unit: 'TYPES', range: 'ALL' } as const
  const base = { title: '重量', conditions: ['分析版 v2'], aggregationVersion }
  const box = {
    minimum: 0, lowerWhisker: 0, firstQuartile: 1, median: 2, thirdQuartile: 3, upperWhisker: 4,
    maximum: 10, mean: 3, outlierCount: 1, outliers: [{ value: 10, count: 1 }],
  }
  const series = [
    { key: 'normal', label: '通常敵', validCount: 0, statistics: null },
    { key: 'elite', label: 'エリート', validCount: 9, statistics: box },
  ] as const
  const chart = { ...base, kind: 'normal-elite-boxplot', selection, series } as const
  assert.deepEqual(normalEliteBoxplotDocuments(chart), [chart])
  const otherSeries = Object.fromEntries(NORMAL_ELITE_METRICS
    .filter(({ key }) => key !== selection.metric).map(({ key }) => [key, series]))
  const batch = {
    sourceLab, document: { ...chart, otherSeries },
    returnView: { tab: 'normal-elite-stats', aggregationVersion, ...selection, mode: 'chart', settingsOpen: true },
  } satisfies GraphExportDraft
  openGraphExport(batch)
  const batchId = new URLSearchParams(browser.location.hash.split('?')[1]).get('draft')!
  assert.deepEqual(readGraphExportDraft(batchId), batch)
  for (const invalid of [
    null, {}, { ...otherSeries, defense: undefined }, { ...otherSeries, massLevel: series },
    { ...otherSeries, attack: [series[1], series[0]] },
    { ...otherSeries, maxHp: [series[0], { ...series[1], validCount: 0, statistics: null }] },
  ]) {
    browser.sessionStorage.setItem('arknights-graph-export:v1:' + batchId, JSON.stringify({
      ...batch, document: { ...chart, otherSeries: invalid },
    }))
    assert.equal(readGraphExportDraft(batchId), null)
  }
  const table = { ...base, kind: 'normal-elite-stats', table: {
    columns: ['統計量', '通常敵', 'エリート', '差'].map(label => ({ label })),
    rows: Array.from({ length: 8 }, () => ['中央値', '—', '2', '—']),
  } } as const
  assert.deepEqual(DEFAULT_NORMAL_ELITE_SELECTION, {
    scope: 'main', unit: 'SPAWNS', metric: 'defense', range: 'WHISKERS', mode: 'chart', settingsOpen: false,
  })
  for (const mode of ['chart', 'table'] as const) {
    const returnView = { tab: 'normal-elite-stats', aggregationVersion, ...selection, mode, settingsOpen: true } as const
    const draft = { sourceLab, document: mode === 'chart' ? chart : table, returnView } satisfies GraphExportDraft
    openGraphExport(draft)
    const id = new URLSearchParams(browser.location.hash.split('?')[1]).get('draft')!
    assert.deepEqual(readGraphExportDraft(id), draft)
    assert.deepEqual(parseHashRoute(browser.history.replacedUrl), { view: 'normal-elite-stats', exportReturn: id })
    for (const invalid of [
      { ...draft, returnView: { ...returnView, mode: mode === 'chart' ? 'table' : 'chart' } },
      { ...draft, returnView: { ...returnView, settingsOpen: 'false' } },
      { ...draft, returnView: { ...returnView, range: 'bad' } },
      ...(mode === 'chart' ? [
        { ...draft, returnView: { ...returnView, metric: 'defense' } },
        { ...draft, returnView: { ...returnView, range: 'WHISKERS' } },
        { ...draft, document: { ...chart, series: [series[1], series[0]] } },
        { ...draft, document: { ...chart, series: [series[0], { ...series[1], statistics: { ...box, outliers: [] } }] } },
        { ...draft, document: { ...chart, series: [series[0], { ...series[1], statistics: { ...box, median: 9 } }] } },
      ] : []),
    ]) {
      browser.sessionStorage.setItem('arknights-graph-export:v1:' + id, JSON.stringify(invalid))
      assert.equal(readGraphExportDraft(id), null)
    }
  }
})

test('標準化ステータス比較のグラフと表は代表値・集計条件・設定の開閉を保って元のページへ戻る', t => {
  const browser = mockBrowser(t)
  const counts = { normalCount: 4, eliteCount: 1 }
  const rows = [
    { ...counts, key: 'maxHp', label: 'HP', normalRaw: 100, eliteRaw: 300, normalZ: -0.5, eliteZ: 2, difference: 2.5 },
    { ...counts, key: 'defense', label: '防御力', normalRaw: 50, eliteRaw: 30, normalZ: 0.5, eliteZ: -2, difference: -2.5 },
    { ...counts, key: 'magicResistance', label: '術耐性', normalRaw: 20, eliteRaw: 20, normalZ: null, eliteZ: null, difference: null },
  ] as const
  const kind = 'normal-elite-standardized'
  const aggregationVersion = 'v12'
  for (const selection of [
    { mode: 'chart', statistic: 'mean', scope: 'main', unit: 'SPAWNS' },
    { mode: 'table', statistic: 'median', scope: 'all', unit: 'TYPES' },
  ] as const) {
    const document = {
      kind, aggregationVersion, analysisVersion: 'v1', selection, rows,
      title: '標準化ステータス比較', conditions: ['集計版 v12', '分析版 v1'],
    } as const
    const returnView = { tab: kind, aggregationVersion, settingsOpen: selection.mode === 'table' } as const
    const draft = { sourceLab, document, returnView } satisfies GraphExportDraft
    openGraphExport(draft)
    const id = new URLSearchParams(browser.location.hash.split('?')[1]).get('draft')!
    assert.deepEqual(readGraphExportDraft(id), draft)
    assert.deepEqual(parseHashRoute(browser.history.replacedUrl), { view: kind, exportReturn: id })

    const [hp, defense, resistance] = rows
    for (const invalid of [
      { returnView: { ...returnView, tab: 'normal-elite-stats' } },
      { returnView: { ...returnView, aggregationVersion: 'v11' } },
      { returnView: { ...returnView, settingsOpen: 'false' } },
      { document: { ...document, analysisVersion: 'v2' } },
      ...[{ scope: 'event' }, { unit: 'MAPS' }, { mode: 'boxplot' }, { statistic: 'variance' }]
        .map(change => ({ document: { ...document, selection: { ...selection, ...change } } })),
      ...[
        [hp, defense], [hp, resistance, defense], [{ ...hp, label: '攻撃力' }, defense, resistance],
        [{ ...hp, normalCount: -1 }, defense, resistance], [hp, { ...defense, eliteCount: 0 }, resistance],
        [{ ...hp, normalRaw: '100' }, defense, resistance], [hp, { ...defense, normalZ: null }, resistance],
        [hp, { ...defense, difference: 2.5 }, resistance], [hp, defense, { ...resistance, difference: 0 }],
      ].map(rows => ({ document: { ...document, rows } })),
    ]) {
      browser.sessionStorage.setItem('arknights-graph-export:v1:' + id, JSON.stringify({ ...draft, ...invalid }))
      assert.equal(readGraphExportDraft(id), null)
    }
  }
})

test('術耐性スケーリングは入力値・基準値と設定・計算内訳の開閉を保ってグラフと表から戻る', t => {
  const browser = mockBrowser(t)
  const kind = 'normal-elite-conversion'
  const aggregationVersion = 'v12'
  const reference = { count: 4, defenseMean: 120, defenseSd: 80, resistanceMean: 20, resistanceSd: 10 }
  for (const [selection, conditions] of [
    [{ mode: 'chart', scope: 'main', unit: 'SPAWNS', enemy: 'all', resistance: 0 }, ['メインストーリー', '出現回数', '全敵']],
    [{ mode: 'table', scope: 'all', unit: 'TYPES', enemy: 'elite', resistance: 43 }, ['全体', '種類数', 'エリート']],
  ] as const) {
    const document = {
      kind, aggregationVersion, analysisVersion: 'v1', selection, reference, conditions, title: '術耐性スケーリング',
    } as const
    const returnView = { tab: kind, aggregationVersion, settingsOpen: selection.mode === 'table', detailOpen: selection.mode === 'chart' } as const
    const draft = { sourceLab, document, returnView } satisfies GraphExportDraft
    openGraphExport(draft)
    const id = new URLSearchParams(browser.location.hash.split('?')[1]).get('draft')!
    assert.deepEqual(readGraphExportDraft(id), draft)
    assert.deepEqual(parseHashRoute(browser.history.replacedUrl), { view: kind, exportReturn: id })
    assert.equal(graphExportReturnHash(id, aggregationVersion, kind), browser.history.replacedUrl)

    const otherReferences = Object.fromEntries(CONVERSION_ENEMIES.filter(([enemy]) => enemy !== selection.enemy)
      .map(([enemy], i) => [enemy, { ...reference, defenseMean: 100 + i }]))
    const batch = { ...draft, document: { ...document, otherReferences } }
    openGraphExport(batch)
    const batchId = new URLSearchParams(browser.location.hash.split('?')[1]).get('draft')!
    const restored = readGraphExportDraft(batchId)
    assert.deepEqual(restored, batch)
    assert.ok(restored?.document.kind === kind)
    const documents = conversionDocuments(restored.document)
    assert.equal(documents.length, CONVERSION_ENEMIES.length)
    assert.deepEqual(documents.find(item => item.selection.enemy === selection.enemy), document)
    assert.deepEqual(restored.document.selection, selection)
    for (const invalid of [
      null, {}, [], { ...otherReferences, normal: undefined }, { ...otherReferences, [selection.enemy]: reference },
      { ...otherReferences, normal: undefined, boss: reference },
      { ...otherReferences, normal: { ...reference, count: 0 } },
      { ...otherReferences, both: { ...reference, resistanceSd: 0 } },
    ]) {
      browser.sessionStorage.setItem('arknights-graph-export:v1:' + batchId, JSON.stringify({
        ...draft, document: { ...document, otherReferences: invalid },
      }))
      assert.equal(readGraphExportDraft(batchId), null)
    }

    for (const invalid of [
      { sourceLab: 'other' },
      { returnView: { ...returnView, tab: 'normal-elite-standardized' } },
      { returnView: { ...returnView, aggregationVersion: 'v11' } },
      { returnView: { ...returnView, settingsOpen: 1 } },
      { returnView: { ...returnView, detailOpen: 'false' } },
      { document: { ...document, analysisVersion: 'v2' } },
      { document: { ...document, conditions: [] } },
      { document: { ...document, conditions: [conditions[0], conditions[1], '通常敵'] } },
      ...[{ enemy: 'boss' }, { mode: 'boxplot' }, { resistance: 101 }, { resistance: 5.5 }]
        .map(change => ({ document: { ...document, selection: { ...selection, ...change } } })),
      ...[{ count: 0 }, { defenseMean: null }, { defenseSd: -1 }, { resistanceSd: 0 }]
        .map(change => ({ document: { ...document, reference: { ...reference, ...change } } })),
    ]) {
      browser.sessionStorage.setItem('arknights-graph-export:v1:' + id, JSON.stringify({ ...draft, ...invalid }))
      assert.equal(readGraphExportDraft(id), null)
    }
  }
})

test('敵ステータスのランク分布はv1の区分指定なし・区分別・合計を復元し、不正な設定・階級・戻り先を拒否する', t => {
  const browser = mockBrowser(t)
  const kind = 'normal-elite-rank-spawns'
  const aggregationVersion = 'v12'
  const returnView = { tab: kind, aggregationVersion } as const
  for (const [metric, label] of RANK_SPAWN_METRICS) {
    const bins = getEnemyRatingRanges(metric).map(({ rating }, index) => ({
      rating, normal: index === 0 ? 3 : 0, elite: index === 1 ? 2 : 0,
    }))
    const document = {
      kind, aggregationVersion, analysisVersion: 'v1', metric, bins, title: `${label}ランク別の敵出現回数`,
      conditions: ['メインストーリー', '出現回数', '集計版 v12', '分析版 v1'],
    } as const
    const draft = { sourceLab, document, returnView } satisfies GraphExportDraft
    openGraphExport(draft)
    const id = new URLSearchParams(browser.location.hash.split('?')[1]).get('draft')!
    assert.deepEqual(readGraphExportDraft(id), draft)
    assert.deepEqual(parseHashRoute(browser.history.replacedUrl), { view: kind, exportReturn: id })
    assert.equal(graphExportReturnHash(id, aggregationVersion, kind), browser.history.replacedUrl)

    for (const grouped of [true, false]) {
      const selected = { ...draft, document: { ...document, grouped } }
      openGraphExport(selected)
      const selectedId = new URLSearchParams(browser.location.hash.split('?')[1]).get('draft')!
      assert.deepEqual(readGraphExportDraft(selectedId), selected)
      assert.deepEqual(parseHashRoute(browser.history.replacedUrl), { view: kind, exportReturn: selectedId })
    }

    for (const invalid of [
      { sourceLab: 'other' },
      { returnView: { ...returnView, tab: 'normal-elite-bubbles' } },
      { returnView: { ...returnView, aggregationVersion: 'v11' } },
      ...[
        { aggregationVersion: 'v11' }, { analysisVersion: 'v2' }, { metric: 'attack' },
        { view: 'counts' }, { grouped: 'false' }, { grouped: 0 }, { grouped: null },
        { metric: metric === 'defense' ? 'magicResistance' : 'defense' },
        { conditions: document.conditions.slice(0, 2) },
        { conditions: ['全体', ...document.conditions.slice(1)] },
        { conditions: [...document.conditions.slice(0, 3), '分析版 v2'] },
        { bins: bins.slice(1) }, { bins: [{ ...bins[0], elite: -1 }, ...bins.slice(1)] },
      ].map(change => ({ document: { ...document, ...change } })),
    ]) {
      browser.sessionStorage.setItem('arknights-graph-export:v1:' + id, JSON.stringify({ ...draft, ...invalid }))
      assert.equal(readGraphExportDraft(id), null)
    }
  }
})

test('敵ステータスのランク分布v2は全タブで指標と出現回数の表示設定を保持し、分母の異なる図を区別する', t => {
  const browser = mockBrowser(t)
  const kind = 'normal-elite-rank-spawns'
  const aggregationVersion = 'v12'
  const returnView = { tab: kind, aggregationVersion } as const
  const conditions = ['メインストーリー', '出現回数', '集計版 v12', '分析版 v2']
  for (const [metric, label] of RANK_SPAWN_METRICS) {
    const bins = getEnemyRatingRanges(metric).map(({ rating }, i) => ({
      rating, normal: i === 0 ? 3 : 0, elite: i === 0 ? 2 : 0,
    }))
    for (const [view, title] of [
      ['counts', `${label}ランク別の敵出現回数`],
      ['byRank', `${label}ランク別の敵区分構成比`],
      ['byGroup', `敵区分別の${label}ランク構成比`],
    ] as const) {
      for (const grouped of [true, false]) {
        const document = { kind, aggregationVersion, analysisVersion: 'v2', metric, view, grouped, bins, title, conditions } as const
        const draft = { sourceLab, document, returnView } satisfies GraphExportDraft
        openGraphExport(draft)
        const id = new URLSearchParams(browser.location.hash.split('?')[1]).get('draft')!
        assert.deepEqual(readGraphExportDraft(id), draft)
        assert.deepEqual(parseHashRoute(browser.history.replacedUrl), { view: kind, exportReturn: id })
        for (const change of [
          { view: undefined }, { view: 'rank' }, { view: view === 'byRank' ? 'byGroup' : 'byRank' },
          { grouped: undefined }, { grouped: 'true' }, { analysisVersion: 'v3' },
          { conditions: [...conditions.slice(0, 3), '分析版 v1'] },
        ]) {
          browser.sessionStorage.setItem('arknights-graph-export:v1:' + id, JSON.stringify({
            ...draft, document: { ...document, ...change },
          }))
          assert.equal(readGraphExportDraft(id), null)
        }
      }
    }
  }
})

test('術耐性スケーリングは2～4対象の全組み合わせを復元し、重ねた結果とは別に従来の4条件を一括保存できる', t => {
  const browser = mockBrowser(t)
  const kind = 'normal-elite-conversion'
  const aggregationVersion = 'v12'
  const references = Object.fromEntries(CONVERSION_LINES.map(([key], i) =>
    [key, { count: 5 + i, defenseMean: 120 + i, defenseSd: 80, resistanceMean: 20, resistanceSd: 10 }]))
  for (let mask = 1; mask < 2 ** CONVERSION_LINES.length; mask++) {
    const selected = CONVERSION_LINES.filter((_, index) => mask & (1 << index))
    if (selected.length < 2) continue
    // Even if the user checked the lines in reverse order, each one keeps its own data.
    const enemy = selected.map(([key]) => key).reverse()
    const { [enemy[0]]: reference, ...otherReferences } = references
    for (const mode of ['chart', 'table'] as const) {
      const document = {
        kind, aggregationVersion, analysisVersion: 'v1', reference, otherReferences, title: '術耐性スケーリング',
        selection: { mode, scope: 'main', unit: 'SPAWNS', enemy, resistance: 37 },
        conditions: ['メインストーリー', '出現回数', selected.map(([, label]) => label).join('・')],
      } as const
      const returnView = { tab: kind, aggregationVersion, settingsOpen: true, detailOpen: false } as const
      const draft = { sourceLab, document, returnView } satisfies GraphExportDraft
      openGraphExport(draft)
      const id = new URLSearchParams(browser.location.hash.split('?')[1]).get('draft')!
      const restored = readGraphExportDraft(id)
      assert.deepEqual(restored, draft)
      assert.ok(restored?.document.kind === kind)
      assert.deepEqual(parseHashRoute(browser.history.replacedUrl), { view: kind, exportReturn: id })
      assert.deepEqual(conversionSeries(restored.document), selected.map(([enemy, label]) =>
        ({ enemy, label, reference: references[enemy] })))
      const batch = conversionDocuments(restored.document)
      assert.deepEqual(batch.map(item => [item.selection.enemy, item.conditions[2]]), CONVERSION_ENEMIES)
      assert.deepEqual(batch.map(item => item.reference), CONVERSION_ENEMIES.map(([key]) => references[key]))
      assert.ok(batch.every(item => item.selection.mode === mode && item.selection.resistance === 37 && !item.otherReferences))
      assert.deepEqual(restored.document, document)
    }
  }
})

test('防御力・術耐性別の出現割合は表示区分7通りと区分指定のない既存のv2で全座標・基準値・注目点を復元する', t => {
  const browser = mockBrowser(t)
  const kind = 'normal-elite-bubbles'
  const aggregationVersion = 'v12'
  const returnView = { tab: kind, aggregationVersion } as const
  const reference = { count: 9, defenseMean: 1300, defenseSd: 800, resistanceMean: 40, resistanceSd: 20 }
  const points = [
    { defense: 100, resistance: 10, normal: 2, elite: 0, boss: 0 },
    { defense: 1300, resistance: 40, normal: 0, elite: 5, boss: 0 },
    { defense: 2500, resistance: 70, normal: 0, elite: 0, boss: 2 },
  ]
  const data = { reference, points }
  const v1Data = { reference, points: points.slice(0, 2).map(({ boss, ...point }) => point) }
  const normal = { defense: 100, resistance: 10 }
  const elite = { defense: 1300, resistance: 40 }
  const boss = { defense: 2500, resistance: 70 }
  for (const selection of [
    // Existing v2 drafts omit groups and can focus any of the three groups.
    { limit: 'all', focus: normal },
    { limit: 500, focus: normal },
    { limit: 2000, focus: elite },
    { limit: 'all', focus: boss },
    { limit: 'all', focus: null },
    { limit: 500, groups: ['normal'], focus: normal },
    { limit: 2000, groups: ['elite'], focus: elite },
    { limit: 'all', groups: ['boss'], focus: boss },
    { limit: 2000, groups: ['normal', 'elite'], focus: elite },
    { limit: 'all', groups: ['normal', 'boss'], focus: boss },
    { limit: 'all', groups: ['elite', 'boss'], focus: null },
    { limit: 'all', groups: ['normal', 'elite', 'boss'], focus: normal },
  ] as const) {
    const { limit, focus } = selection
    const range = limit === 'all' ? '全範囲' : `0～${limit.toLocaleString('ja-JP')}`
    const document = {
      kind, aggregationVersion, analysisVersion: 'v2', selection, data, title: '防御力・術耐性別の出現割合',
      conditions: ['メインストーリー', '出現回数', `防御力 ${range}`,
        focus ? `注目 防御力 ${focus.defense.toLocaleString('ja-JP')}・術耐性 ${focus.resistance}` : '注目なし'],
    } as const
    const draft = { sourceLab, document, returnView } satisfies GraphExportDraft
    openGraphExport(draft)
    const id = new URLSearchParams(browser.location.hash.split('?')[1]).get('draft')!
    assert.deepEqual(readGraphExportDraft(id), draft)
    assert.deepEqual(parseHashRoute(browser.history.replacedUrl), { view: kind, exportReturn: id })
    assert.equal(graphExportReturnHash(id, aggregationVersion, kind), browser.history.replacedUrl)

    for (const invalid of [
      { sourceLab: 'other' },
      { returnView: { ...returnView, tab: 'normal-elite-conversion' } },
      { returnView: { ...returnView, aggregationVersion: 'v11' } },
      { document: { ...document, analysisVersion: 'v1', data: v1Data } },
      { document: { ...document, analysisVersion: 'v1' } },
      { document: { ...document, data: v1Data } },
      { document: { ...document, data: { reference, points: [{ ...points[0], boss: undefined }, ...points.slice(1)] } } },
      { document: { ...document, conditions: document.conditions.slice(0, 3) } },
      { document: { ...document, data: { reference, points: [] } } },
      { document: { ...document, data: { reference: { ...reference, defenseSd: 0 }, points } } },
      { document: { ...document, selection: { limit: 1000, focus: null } } },
      { document: { ...document, selection: { limit: 2000, focus: boss } } },
      { document: { ...document, selection: { limit: 'all', focus: { defense: 100, resistance: 40 } } } },
      ...[[], ['unknown'], ['normal', 'unknown'], ['boss', 'boss']]
        .map(groups => ({ document: { ...document, selection: { limit: 'all', groups, focus: null } } })),
      { document: { ...document, selection: { limit: 'all', groups: ['normal', 'elite'], focus: boss } } },
    ]) {
      browser.sessionStorage.setItem('arknights-graph-export:v1:' + id, JSON.stringify({ ...draft, ...invalid }))
      assert.equal(readGraphExportDraft(id), null)
    }
  }
})

test('防御力・術耐性別の出現割合のv3は区分別と合算の選択を復元し、版と設定の不整合を拒否する', t => {
  const browser = mockBrowser(t)
  const kind = 'normal-elite-bubbles'
  const aggregationVersion = 'v12'
  const returnView = { tab: kind, aggregationVersion } as const
  const focus = { defense: 120, resistance: 50 }
  const boss = { defense: 3000, resistance: 90 }
  const data = {
    reference: { count: 70, defenseMean: 240, defenseSd: 600, resistanceMean: 52, resistanceSd: 8 },
    points: [
      { ...focus, normal: 54, elite: 10, boss: 3 },
      { ...boss, normal: 0, elite: 0, boss: 3 },
    ],
  }
  const base = {
    kind, aggregationVersion, analysisVersion: 'v3', data, title: '防御力・術耐性別の出現割合',
    conditions: ['メインストーリー', '出現回数', '防御力 全範囲', '注目 防御力 120・術耐性 50'],
  } as const
  for (const mode of ['split', 'combined'] as const) {
    for (const groups of [
      ['normal'], ['elite'], ['boss'], ['normal', 'elite'], ['normal', 'boss'], ['elite', 'boss'], ['normal', 'elite', 'boss'],
    ] as const) {
      const document = { ...base, selection: { mode, groups, limit: 'all', focus } } as const
      const draft = { sourceLab, document, returnView } satisfies GraphExportDraft
      openGraphExport(draft)
      const id = new URLSearchParams(browser.location.hash.split('?')[1]).get('draft')!
      assert.deepEqual(readGraphExportDraft(id), draft)
      assert.deepEqual(parseHashRoute(browser.history.replacedUrl), { view: kind, exportReturn: id })
    }
  }

  const id = new URLSearchParams(browser.location.hash.split('?')[1]).get('draft')!
  const selection = { mode: 'combined', groups: ['normal', 'elite'], limit: 'all', focus }
  for (const invalid of [
    { analysisVersion: 'v2', selection },
    { selection: { ...selection, mode: undefined } },
    { selection: { ...selection, mode: 'unknown' } },
    ...[undefined, [], ['normal', 'normal'], ['unknown']].map(groups => ({ selection: { ...selection, groups } })),
    { selection: { ...selection, focus: boss } },
    { selection: { ...selection, groups: ['normal', 'boss'], limit: 2000, focus: boss } },
  ]) {
    browser.sessionStorage.setItem('arknights-graph-export:v1:' + id, JSON.stringify({
      sourceLab, document: { ...base, ...invalid }, returnView,
    }))
    assert.equal(readGraphExportDraft(id), null, JSON.stringify(invalid))
  }
})

test('防御力・術耐性別のv4は集計単位と相関係数の比較範囲を復元し、不整合な保存内容を拒否する', t => {
  const browser = mockBrowser(t)
  const kind = 'normal-elite-bubbles'
  const aggregationVersion = 'v12'
  const returnView = { tab: kind, aggregationVersion } as const
  const focus = { defense: 100, resistance: 10 }
  const data = {
    reference: { count: 8, defenseMean: 300, defenseSd: 200, resistanceMean: 30, resistanceSd: 10 },
    points: [
      { ...focus, normal: 2, elite: 0, boss: 0 },
      { defense: 500, resistance: 20, normal: 1, elite: 1, boss: 0 },
      { defense: 1200, resistance: 60, normal: 0, elite: 3, boss: 1 },
    ],
  }
  const selection = { mode: 'combined', groups: ['elite', 'normal'], limit: 500, focus, unit: 'TYPES' } as const
  const chart = {
    kind, aggregationVersion, analysisVersion: 'v4', data, selection, title: '防御力・術耐性別の種類数の割合',
    conditions: ['メインストーリー', '種類数', '防御力 0～500', '注目 防御力 100・術耐性 10'],
  } as const
  const correlations = buildBubbleCorrelations(data, data, selection)
  const table = { ...chart, correlations, title: '防御力と術耐性の相関係数',
    conditions: ['メインストーリー', '通常敵・エリート', '防御力 0～500'] }
  for (const document of [chart, table]) {
    const draft = { sourceLab, document, returnView } satisfies GraphExportDraft
    openGraphExport(draft)
    const id = new URLSearchParams(browser.location.hash.split('?')[1]).get('draft')!
    assert.deepEqual(readGraphExportDraft(id), draft)
    assert.deepEqual(parseHashRoute(browser.history.replacedUrl), { view: kind, exportReturn: id })
  }
  const [full, limited] = correlations
  const id = new URLSearchParams(browser.location.hash.split('?')[1]).get('draft')!
  for (const document of [
    { ...chart, analysisVersion: 'v3' },
    { ...chart, selection: { ...selection, unit: 'SPAWNS' } },
    { ...table, selection: { ...selection, unit: 'invalid' } },
    { ...table, selection: { ...selection, groups: ['normal'] } },
    { ...table, selection: { ...selection, limit: 'all' } },
    { ...table, correlations: undefined },
    { ...table, correlations: [full] },
    { ...table, correlations: [limited, full] },
    { ...table, correlations: [full, { ...limited, rows: limited.rows.slice(0, 2) }] },
    ...[{ group: 'boss' }, { typeR: -1.01 }, { spawnR: '0.5' }, { types: 1.5 }, { spawns: -1 }].map(invalid =>
      ({ ...table, correlations: [full, { ...limited, rows: [{ ...limited.rows[0], ...invalid }, ...limited.rows.slice(1)] }] })),
  ]) {
    browser.sessionStorage.setItem('arknights-graph-export:v1:' + id, JSON.stringify({ sourceLab, document, returnView }))
    assert.equal(readGraphExportDraft(id), null)
  }
})

test('術耐性スケーリングは選択中の基準値が揃えば一枚を保存でき、不足や不正な対象を拒否する', t => {
  const browser = mockBrowser(t)
  const kind = 'normal-elite-conversion'
  const aggregationVersion = 'v12'
  const reference = { count: 5, defenseMean: 120, defenseSd: 80, resistanceMean: 20, resistanceSd: 10 }
  const elite = { count: 3, defenseMean: 500, defenseSd: 150, resistanceMean: 35, resistanceSd: 15 }
  const document = {
    kind, aggregationVersion, analysisVersion: 'v1', reference, otherReferences: { elite }, title: '術耐性スケーリング',
    selection: { mode: 'chart', scope: 'main', unit: 'SPAWNS', enemy: ['normal', 'elite'], resistance: 40 },
    conditions: ['メインストーリー', '出現回数', '通常敵・エリート'],
  } satisfies Extract<GraphExportDraft['document'], { kind: 'normal-elite-conversion' }>
  const returnView = { tab: kind, aggregationVersion, settingsOpen: true, detailOpen: false } as const
  const draft = { sourceLab, document, returnView } satisfies GraphExportDraft
  openGraphExport(draft)
  const id = new URLSearchParams(browser.location.hash.split('?')[1]).get('draft')!
  assert.deepEqual(readGraphExportDraft(id), draft)
  assert.deepEqual(conversionDocuments(document), [document])
  for (const invalid of [
    { reference: undefined }, { otherReferences: undefined }, { otherReferences: {} },
    { otherReferences: { all: reference } }, { otherReferences: { elite: { ...elite, defenseSd: 0 } } },
    { otherReferences: { normal: reference, elite } }, { otherReferences: { elite, boss: reference } },
    { conditions: ['メインストーリー', '出現回数', '通常敵＋エリート'] },
    { selection: { ...document.selection, enemy: ['normal', 'elite', 'elite'] } },
  ]) {
    browser.sessionStorage.setItem('arknights-graph-export:v1:' + id, JSON.stringify({
      ...draft, document: { ...document, ...invalid },
    }))
    assert.equal(readGraphExportDraft(id), null)
  }
})

test('合計ダメージの出力は選択したスキル段階を保持し、不整合な選択を復元しない', t => {
  const browser = mockBrowser(t)
  const aggregationVersion = 'v12'
  const entryId = 'eyjafjalla-s2-splash'
  const draft = {
    sourceLab,
    document: {
      kind: 'enemy-damage-totals', title: 'エイヤフィヤトラ S2 イグニッション', aggregationVersion, entryId,
      conditions: ['周囲', 'メインストーリー'], unitLabel: '強化攻撃1回', footerConditions: ['分析版 v1'],
      result: { physical: 15_208_362.8, arts: 13_846_627.0125, votes: { physicalWins: 7_015, artsWins: 3_493, ties: 901, count: 11_409 } },
    },
    returnView: { tab: 'enemy-damage-totals', aggregationVersion, entryId, scrollY: 140 },
  } satisfies GraphExportDraft
  openGraphExport(draft)
  const id = new URLSearchParams(browser.location.hash.split('?')[1]).get('draft')!
  assert.deepEqual(readGraphExportDraft(id), draft)
  assert.deepEqual(parseHashRoute(browser.history.replacedUrl), { view: 'physical-arts-enemy-damage-totals', exportReturn: id })

  for (const invalid of [
    { ...draft, returnView: { ...draft.returnView, entryId: 'eyjafjalla-s2-main' } },
    { ...draft, returnView: { ...draft.returnView, aggregationVersion: 'v11' } },
    { ...draft, document: { ...draft.document, result: { ...draft.document.result, votes: { ...draft.document.result.votes, count: 1 } } } },
  ]) {
    browser.sessionStorage.setItem('arknights-graph-export:v1:' + id, JSON.stringify(invalid))
    assert.equal(readGraphExportDraft(id), null)
  }
})

test('合計ダメージの一覧・内訳の出力は同じページの絞り込みと内訳選択を復元する', t => {
  const browser = mockBrowser(t)
  const aggregationVersion = 'v12'
  const entryId = 'eyjafjalla-s2-splash'
  const listState = {
    query: 'エイヤ', profession: 'CASTER', rarity: 6, outputKind: 'NEXT_ATTACK', page: 0,
    sortKey: 'physicalTotal', sortDirection: 'descending', scrollLeft: 30,
  } as const
  for (const operatorId of [undefined, 'eyjafjalla']) {
    const draft = {
      sourceLab,
      document: {
        kind: 'enemy-damage-totals-table', title: '合計ダメージ', conditions: ['強化攻撃1回'], aggregationVersion,
        table: {
          columns: [{ label: '名前' }, { label: '物理合計', numeric: true, swatch: 'physical' }],
          rows: [['イグニッション', '15,208,362.8']],
        },
      },
      returnView: {
        tab: 'enemy-damage-totals', activeTab: 'operators', aggregationVersion, entryId, scrollY: 140,
        listState: operatorId ? { ...listState, operatorId } : listState,
      },
    } satisfies GraphExportDraft
    openGraphExport(draft)
    const id = new URLSearchParams(browser.location.hash.split('?')[1]).get('draft')!
    assert.deepEqual(readGraphExportDraft(id), draft)
    assert.deepEqual(parseHashRoute(browser.history.replacedUrl), { view: 'physical-arts-enemy-damage-totals', exportReturn: id })

    for (const invalid of [
      { ...draft, document: { ...draft.document, table: { ...draft.document.table, rows: [['イグニッション']] } } },
      { ...draft, returnView: { ...draft.returnView, activeTab: 'individual' } },
      { ...draft, returnView: { ...draft.returnView, listState: { ...listState, sortKey: 'not-a-column' } } },
    ]) {
      browser.sessionStorage.setItem('arknights-graph-export:v1:' + id, JSON.stringify(invalid))
      assert.equal(readGraphExportDraft(id), null)
    }
  }
})

test('スキル別の合計ダメージを出力し、両方の一覧で選んだ全体と内訳を復元する', t => {
  const browser = mockBrowser(t)
  const aggregationVersion = 'v12'
  const skillListState = {
    query: 'イグニッション', profession: 'CASTER', rarity: 6, outputKind: 'ALL', page: 1,
    sortKey: 'skillName', sortDirection: 'ascending', scrollLeft: 50,
  } as const
  const listState = {
    query: 'エイヤ', outputKind: 'ALL', page: 0, sortKey: 'skillCount', sortDirection: 'descending', scrollLeft: 20,
  } as const
  for (const skillId of [undefined, 'eyjafjalla-s2']) {
    const draft = {
      sourceLab,
      document: {
        kind: 'enemy-damage-totals-table', title: 'スキル別の物理・術の合計ダメージ', conditions: ['全体'],
        aggregationVersion,
        table: {
          columns: [{ label: 'スキル名' }, { label: '物理合計', numeric: true, swatch: 'physical' }],
          rows: [['イグニッション', '22,812,544.2']],
        },
      },
      returnView: {
        tab: 'enemy-damage-totals', activeTab: 'skills', aggregationVersion, entryId: 'eyjafjalla-s2-main', scrollY: 210,
        listState, skillListState: skillId ? { ...skillListState, skillId } : skillListState,
      },
    } satisfies GraphExportDraft
    openGraphExport(draft)
    const id = new URLSearchParams(browser.location.hash.split('?')[1]).get('draft')!
    assert.deepEqual(readGraphExportDraft(id), draft)
    assert.deepEqual(parseHashRoute(browser.history.replacedUrl), { view: 'physical-arts-enemy-damage-totals', exportReturn: id })

    for (const invalid of [
      { ...draft.returnView, skillListState: undefined },
      { ...draft.returnView, skillListState: { ...skillListState, sortKey: 'skillCount' } },
      { ...draft.returnView, skillListState: { ...skillListState, skillId: ' ' } },
      { ...draft.returnView, skillListState: { ...skillListState, outputKind: 'UNKNOWN' } },
      { ...draft.returnView, listState: { ...listState, sortKey: 'skillIndex' } },
      { ...draft.returnView, listState: { ...listState, outputKind: 'UNKNOWN' } },
    ]) {
      browser.sessionStorage.setItem('arknights-graph-export:v1:' + id, JSON.stringify({ ...draft, returnView: invalid }))
      assert.equal(readGraphExportDraft(id), null)
    }
  }
})

test('スキル別の差率の分布を出力し、絞り込みとヒストグラム表示に戻る', t => {
  const browser = mockBrowser(t)
  const aggregationVersion = 'v12'
  const result = summarizeSkillDamageRateHistogram([-0.61, -0.03, 0, 0.08, 0.4, null])
  const skillListState = {
    query: 'イグニッション', profession: 'CASTER', rarity: 6, outputKind: 'ALL', page: 1,
    sortKey: 'skillName', sortDirection: 'ascending', scrollLeft: 50, view: 'histogram',
  } as const
  const draft = {
    sourceLab,
    document: {
      kind: 'enemy-damage-totals-histogram', title: 'スキル別の差率の分布', conditions: ['全体'],
      aggregationVersion, result, footerConditions: ['属性限定効果を除外'],
      filenameConditions: ['メインストーリー', '全体'],
    },
    returnView: {
      tab: 'enemy-damage-totals', activeTab: 'skills', aggregationVersion, entryId: 'eyjafjalla-s2-main',
      skillListState, scrollY: 210,
    },
  } satisfies GraphExportDraft
  openGraphExport(draft)
  const id = new URLSearchParams(browser.location.hash.split('?')[1]).get('draft')!
  assert.deepEqual(readGraphExportDraft(id), draft)
  assert.deepEqual(parseHashRoute(browser.history.replacedUrl), { view: 'physical-arts-enemy-damage-totals', exportReturn: id })

  for (const invalid of [
    { ...draft, document: { ...draft.document, result: { ...result, bins: result.bins.slice(1) } } },
    { ...draft, document: { ...draft.document, result: { ...result, ties: result.ties + 1 } } },
    { ...draft, returnView: { ...draft.returnView, aggregationVersion: 'v13' } },
    { ...draft, returnView: { ...draft.returnView, activeTab: 'individual' } },
    { ...draft, returnView: { ...draft.returnView, skillListState: { ...skillListState, view: 'table' } } },
    { ...draft, returnView: { ...draft.returnView, skillListState: { ...skillListState, skillId: 'eyjafjalla-s2' } } },
  ]) {
    browser.sessionStorage.setItem('arknights-graph-export:v1:' + id, JSON.stringify(invalid))
    assert.equal(readGraphExportDraft(id), null)
  }
})

test('集計対象オペレーターの判定・表示範囲を保存して元の条件に戻る', t => {
  const browser = mockBrowser(t)
  const draft = {
    sourceLab,
    document: {
      kind: 'operator-coverage', title: '集計対象オペレーター', conditions, columns: 3,
      tiles: [
        { operatorId: 'ash', operatorName: 'Ash', status: 'full' },
        { operatorId: 'ifrit', operatorName: 'イフリータ', status: 'partial' },
        { operatorId: '12f', operatorName: '12F', status: 'outside' },
      ],
      counts: { full: 240, partial: 44, outside: 68 },
      range: { start: 25, end: 27, total: 30 },
    },
    returnView: {
      tab: 'operator-coverage', aggregationVersion: 'v11', scope: 'all', kind: 'COUNTER', policy: 'apply',
      enemyLevels: ['ELITE', 'BOSS'],
      query: '', rarity: 6, profession: 'CASTER', status: 'all', sort: 'skills',
      offset: 24, selectedId: 'ifrit', scrollY: 282,
    },
  } satisfies GraphExportDraft
  openGraphExport(draft)
  const id = new URLSearchParams(browser.location.hash.split('?')[1]).get('draft')!
  assert.deepEqual(readGraphExportDraft(id), draft)
  assert.deepEqual(parseHashRoute(browser.history.replacedUrl), {
    view: 'physical-arts-operator-coverage', conditions: { aggregationVersion: 'v11' }, exportReturn: id,
  })
  for (const invalid of [
    { ...draft, returnView: { ...draft.returnView, offset: 0 } },
    { ...draft, returnView: { ...draft.returnView, enemyLevels: [] } },
    { ...draft, document: { ...draft.document, range: { start: 25, end: 28, total: 30 } } },
    { ...draft, document: { ...draft.document,
      tiles: [{ ...draft.document.tiles[0], status: 'pending' }, ...draft.document.tiles.slice(1)] } },
  ]) {
    browser.sessionStorage.setItem('arknights-graph-export:v1:' + id, JSON.stringify(invalid))
    assert.equal(readGraphExportDraft(id), null)
  }
})

test('集計対象オペレーターの表示密度と10列×10行の画像を復元する', t => {
  const browser = mockBrowser(t)
  const tiles = Array.from({ length: 100 }, (_, index) => ({
    operatorId: `operator-${index + 101}`,
    operatorName: `オペレーター ${index + 101}`,
    status: 'full' as const,
  }))
  const draft = {
    sourceLab,
    document: {
      kind: 'operator-coverage', title: '集計対象オペレーター', conditions, columns: 10, tiles,
      counts: { full: 240, partial: 44, outside: 68 }, range: { start: 101, end: 200, total: 352 },
    },
    returnView: {
      tab: 'operator-coverage', aggregationVersion: 'v11', scope: 'all', kind: 'ALL', policy: 'apply',
      query: '', status: 'all', sort: 'name', offset: 100, selectedId: tiles[0].operatorId, scrollY: 0, density: 10,
    },
  } satisfies GraphExportDraft
  openGraphExport(draft)
  const id = new URLSearchParams(browser.location.hash.split('?')[1]).get('draft')!
  assert.deepEqual(readGraphExportDraft(id), draft)

  for (const invalid of [
    { ...draft, document: { ...draft.document, columns: 11 } },
    { ...draft, document: { ...draft.document, columns: 9 } },
    ...[0, 11, 5.5, '5', null].map(density => ({ ...draft, returnView: { ...draft.returnView, density } })),
  ]) {
    browser.sessionStorage.setItem('arknights-graph-export:v1:' + id, JSON.stringify(invalid))
    assert.equal(readGraphExportDraft(id), null)
  }
})

test('メインストーリーの3種類の出力を復元し、元の分析ページへ戻る', t => {
  const browser = mockBrowser(t)
  const listView = {
    tab: 'main-story-spawns', aggregationVersion: 'v12', section: 'list', chapterView: 'table',
    chapterSort: { key: 'chapter', direction: 'asc' }, chapter: '0', stageId: '', query: '兵士',
    view: 'units', sort: { key: 'hp', direction: 'desc' }, page: 1,
  } as const
  const chapterSelection = {
    query: '兵士', sortLabel: '章 昇順', scopeLabel: '全章',
    stageCount: 268, partialStageCount: 35, confirmedCount: 241,
    rows: [{ chapter: 0, count: 241, stageCount: 10, partialStageCount: 0 }],
  }
  const drafts: GraphExportDraft[] = [
    { document: { kind: 'main-story-spawn-list', title: '出現一覧', conditions, stageIds: ['main_00-01'],
      currentPageRange: { start: 26, end: 50 }, totalRows: 57 }, returnView: listView },
    ...(['table', 'chart'] as const).map(format => ({
      document: { kind: 'main-story-chapter-spawns' as const, format, title: '章別の出現回数', conditions, selection: chapterSelection },
      returnView: { ...listView, section: 'chapters' as const, chapterView: format },
    })),
  ]
  for (const draft of drafts) {
    openGraphExport(draft)
    const id = new URLSearchParams(browser.location.hash.split('?')[1]).get('draft')!
    assert.deepEqual(readGraphExportDraft(id), draft)
    assert.deepEqual(parseHashRoute(browser.history.replacedUrl), { view: 'main-enemy-spawns', exportReturn: id })
  }
})

test('墨染めの書閣へ戻ると出力元のタブと条件付き出現の開閉を復元できる', t => {
  const browser = mockBrowser(t)
  for (const [mode, includeConditional] of [['terrain', false], ['terrain', true], ['enemies', false], ['enemies', true]] as const) {
    const draft: GraphExportDraft = {
      document: { kind: 'ink-pavilion', title: '墨染めの書閣', conditions: ['指標なし'], mode, dataVersion: 1, includeConditional },
      returnView: { tab: 'ink-pavilion', aggregationVersion: 'v1', mode, includeConditional },
    }
    openGraphExport(draft)
    const id = new URLSearchParams(browser.location.hash.split('?')[1]).get('draft')!
    assert.deepEqual(readGraphExportDraft(id), draft)
    assert.equal(browser.history.replacedUrl, `#/maps/crisis-5/ink-pavilion?exportReturn=${id}`)
    assert.deepEqual(parseHashRoute(browser.history.replacedUrl), { view: 'ink-pavilion', exportReturn: id })
  }
})

test('墨染めの書閣のウェーブ表を出力し、閲覧状態と元のタブを復元する', t => {
  const browser = mockBrowser(t)
  const draft: GraphExportDraft = {
    document: { kind: 'ink-pavilion', mode: 'waves', title: '墨染めの書閣のウェーブ',
      conditions: ['指標なし'], dataVersion: 1, includeConditional: true },
    returnView: { tab: 'ink-pavilion', mode: 'waves', aggregationVersion: 'v1', includeConditional: true,
      routeSelection: 'D', routeView: 'estimate', routeSection: '3', showRoutes: true },
  }
  openGraphExport(draft)
  const id = new URLSearchParams(browser.location.hash.split('?')[1]).get('draft')!
  assert.deepEqual(readGraphExportDraft(id), draft)
  assert.deepEqual(parseHashRoute(browser.history.replacedUrl), { view: 'ink-pavilion', exportReturn: id })

  const { document, returnView } = draft
  for (const invalid of [
    { document: { ...document, appearanceVersion: 'v9' }, returnView },
    { document: { ...document, routeSelection: 'B' }, returnView },
    { document: { ...document, routeSection: '3' }, returnView },
    { document: { ...document, routeSectionVersion: 1 }, returnView },
    { document, returnView: { ...returnView, mode: 'enemies' } },
    { document, returnView: { ...returnView, showRoutes: 'true' } },
    { document, returnView: { ...returnView, routeSection: '4' } },
  ]) {
    browser.sessionStorage.setItem('arknights-graph-export:v1:' + id, JSON.stringify(invalid))
    assert.equal(readGraphExportDraft(id), null)
  }
})

test('墨染めの書閣の地形表示版を出力データに残し、元ページへ戻る条件から除く', t => {
  const browser = mockBrowser(t)
  for (const [mode, appearanceVersion] of [
    ['terrain', 'v2'], ['terrain', 'v5'], ['terrain', 'v6'], ['terrain', 'v7'], ['terrain', 'v8'], ['terrain', 'v9'],
    ['enemies', 'v2'],
  ] as const) {
    const draft: GraphExportDraft = {
      document: { kind: 'ink-pavilion', title: '墨染めの書閣', conditions: ['指標なし'], dataVersion: 1, includeConditional: true,
        ...(mode === 'terrain' ? { mode, appearanceVersion } : { mode }) },
      returnView: { tab: 'ink-pavilion', aggregationVersion: 'v1', mode, includeConditional: true },
    }
    openGraphExport(draft)
    const id = new URLSearchParams(browser.location.hash.split('?')[1]).get('draft')!
    assert.deepEqual(readGraphExportDraft(id), draft)
    const returnHash = `#/maps/crisis-5/ink-pavilion?exportReturn=${id}`
    assert.equal(browser.history.replacedUrl, returnHash)
    assert.equal(graphExportReturnHash(id, 'v1', 'ink-pavilion'), returnHash)
    browser.sessionStorage.setItem('arknights-graph-export:v1:' + id,
      JSON.stringify({ ...draft, returnView: { ...draft.returnView, appearanceVersion } }))
    assert.deepEqual(readGraphExportDraft(id), draft)
  }
})

test('墨染めの書閣の移動経路の出力は選択と表示版を保持する', t => {
  const browser = mockBrowser(t)
  for (const routeSelection of ['all', 'B', 'C', 'D'] as const) {
    const draft: GraphExportDraft = {
      document: { kind: 'ink-pavilion', title: '墨染めの書閣の移動経路', conditions: [], mode: 'routes',
        dataVersion: 1, includeConditional: true, appearanceVersion: 'v9', routeSelection },
      returnView: { tab: 'ink-pavilion', aggregationVersion: 'v1', mode: 'routes', includeConditional: true, routeSelection },
    }
    openGraphExport(draft)
    const id = new URLSearchParams(browser.location.hash.split('?')[1]).get('draft')!
    assert.deepEqual(readGraphExportDraft(id), draft)
    assert.deepEqual(parseHashRoute(browser.history.replacedUrl), { view: 'ink-pavilion', exportReturn: id })
  }
})

test('墨染めの書閣の画像出力は移動経路の表示形式と旧形式を往復する', t => {
  const browser = mockBrowser(t)
  for (const [documentRouteView, returnRouteView] of [
    ['estimate', 'estimate'], ['connections', 'connections'], ['connections', undefined], [undefined, 'connections'],
  ] as const) {
    const draft: GraphExportDraft = {
      document: { kind: 'ink-pavilion', title: '墨染めの書閣の移動経路', conditions: [], mode: 'routes',
        dataVersion: 1, includeConditional: true, appearanceVersion: 'v9', routeSelection: 'D',
        ...(documentRouteView === undefined ? {} : { routeView: documentRouteView }) },
      returnView: { tab: 'ink-pavilion', aggregationVersion: 'v1', mode: 'routes', includeConditional: true, routeSelection: 'D',
        ...(returnRouteView === undefined ? {} : { routeView: returnRouteView }) },
    }
    openGraphExport(draft)
    const id = new URLSearchParams(browser.location.hash.split('?')[1]).get('draft')!
    assert.deepEqual(readGraphExportDraft(id), draft)
  }
})

test('墨染めの書閣の各経路表示の出力は通過数の版を保持し、旧出力の版は補わない', t => {
  const browser = mockBrowser(t)
  for (const [routeView, trafficVersion] of [
    ['estimate', 1], ['estimate', undefined], ['connections', 2], ['connections', undefined],
  ] as const) {
    const draft: GraphExportDraft = {
      document: { kind: 'ink-pavilion', title: '墨染めの書閣の移動経路', conditions: [], mode: 'routes',
        dataVersion: 1, includeConditional: false, appearanceVersion: 'v9', routeSelection: 'all', routeView,
        ...(trafficVersion === undefined ? {} : { trafficVersion }) },
      returnView: { tab: 'ink-pavilion', aggregationVersion: 'v1', mode: 'routes',
        includeConditional: false, routeSelection: 'all', routeView },
    }
    openGraphExport(draft)
    const id = new URLSearchParams(browser.location.hash.split('?')[1]).get('draft')!
    assert.deepEqual(readGraphExportDraft(id), draft)
  }
})

test('墨染めの書閣は区間別経路の区間・集計版と出現口を出力から復元する', t => {
  const browser = mockBrowser(t)
  for (const [routeView, trafficVersion, routeSection, routeSelection] of [
    ['estimate', 1, 'all', 'all'], ['estimate', 1, '1', 'B'],
    ['connections', 2, '2', 'C'], ['estimate', 1, '3', 'D'],
  ] as const) {
    const draft: GraphExportDraft = {
      document: { kind: 'ink-pavilion', title: '墨染めの書閣の移動経路', conditions: [], mode: 'routes',
        dataVersion: 1, includeConditional: false, appearanceVersion: 'v9', routeSelection, routeView,
        trafficVersion, routeSection, routeSectionVersion: 1 },
      returnView: { tab: 'ink-pavilion', aggregationVersion: 'v1', mode: 'routes',
        includeConditional: false, routeSelection, routeView, routeSection },
    }
    openGraphExport(draft)
    const id = new URLSearchParams(browser.location.hash.split('?')[1]).get('draft')!
    assert.deepEqual(readGraphExportDraft(id), draft)
    assert.deepEqual(parseHashRoute(browser.history.replacedUrl), { view: 'ink-pavilion', exportReturn: id })
  }
})

test('墨染めの書閣の地形だけを画像出力しても移動経路の選択を復元できる', t => {
  const browser = mockBrowser(t)
  const draft: GraphExportDraft = {
    document: { kind: 'ink-pavilion', title: '墨染めの書閣', conditions: [], mode: 'terrain',
      dataVersion: 1, includeConditional: false },
    returnView: { tab: 'ink-pavilion', aggregationVersion: 'v1', mode: 'terrain',
      includeConditional: false, routeSelection: 'D', routeView: 'estimate', routeSection: '2' },
  }
  openGraphExport(draft)
  const id = new URLSearchParams(browser.location.hash.split('?')[1]).get('draft')!
  assert.deepEqual(readGraphExportDraft(id), draft)
})

test('墨染めの書閣の出現敵は区分版の有無を保持し、地形の移動経路の表示と選択を復元できる', t => {
  const browser = mockBrowser(t)
  for (const [showRoutes, enemyClassVersion] of [[true, undefined], [false, 1]] as const) {
    const draft: GraphExportDraft = {
      document: { kind: 'ink-pavilion', title: '墨染めの書閣の出現敵', conditions: [], mode: 'enemies',
        dataVersion: 1, includeConditional: true, ...(enemyClassVersion === undefined ? {} : { enemyClassVersion }) },
      returnView: { tab: 'ink-pavilion', aggregationVersion: 'v1', mode: 'enemies',
        includeConditional: true, routeSelection: 'D', routeView: 'estimate', routeSection: '1', showRoutes },
    }
    openGraphExport(draft)
    const id = new URLSearchParams(browser.location.hash.split('?')[1]).get('draft')!
    assert.deepEqual(readGraphExportDraft(id), draft)
    browser.sessionStorage.setItem('arknights-graph-export:v1:' + id,
      JSON.stringify({ ...draft, document: { ...draft.document, enemyClassVersion: 99 } }))
    assert.equal(readGraphExportDraft(id), null)
  }
})

test('墨染めの書閣の出力元に戻ると配置時の経路表示を復元する', t => {
  const browser = mockBrowser(t)
  const draft: GraphExportDraft = {
    document: { kind: 'ink-pavilion', title: '墨染めの書閣の地形', conditions: [], mode: 'terrain',
      dataVersion: 1, includeConditional: false },
    returnView: { tab: 'ink-pavilion', aggregationVersion: 'v1', mode: 'terrain',
      includeConditional: false, showPlacement: false },
  }
  for (const placementRouteOpacity of [undefined, 'all', 'overlap'] as const) {
    const configuredDraft = placementRouteOpacity === undefined ? draft : {
      ...draft, returnView: { ...draft.returnView, placementRouteOpacity },
    }
    openGraphExport(configuredDraft)
    const id = new URLSearchParams(browser.location.hash.split('?')[1]).get('draft')!
    assert.deepEqual(readGraphExportDraft(id), configuredDraft)
  }

  for (const placementRouteOpacity of [null, false, 0, 'none']) {
    browser.sessionStorage.setItem('arknights-graph-export:v1:invalid-placement-route-opacity',
      JSON.stringify({ ...draft, returnView: { ...draft.returnView, placementRouteOpacity } }))
    assert.equal(readGraphExportDraft('invalid-placement-route-opacity'), null)
  }
})

test('墨染めの書閣の攻撃範囲と選択中のオペレーターは出力元だけで復元する', t => {
  const browser = mockBrowser(t)
  const document = { kind: 'ink-pavilion', title: '墨染めの書閣の地形', conditions: [], mode: 'terrain',
    dataVersion: 1, includeConditional: false } as const
  const base = { tab: 'ink-pavilion', aggregationVersion: 'v1', mode: 'terrain',
    includeConditional: false, showPlacement: true } as const
  const key = 'arknights-graph-export:v1:ink-range'
  for (const attackRangeView of ['none', 'selected', 'all']) {
    for (const selectedOperatorId of [null, 'char_103_angel']) {
      const draft = { document, returnView: { ...base, attackRangeView, selectedOperatorId } }
      browser.sessionStorage.setItem(key, JSON.stringify(draft))
      assert.deepEqual(readGraphExportDraft('ink-range'), draft)
    }
  }
  for (const invalid of [{ attackRangeView: 'unknown' }, { attackRangeView: false }, { selectedOperatorId: [] }]) {
    browser.sessionStorage.setItem(key, JSON.stringify({ document, returnView: { ...base, ...invalid } }))
    assert.equal(readGraphExportDraft('ink-range'), null)
  }
})

test('墨染めの書閣の移動経路の出力は選択と表示版を検証する', t => {
  const { sessionStorage } = mockBrowser(t)
  const document = { kind: 'ink-pavilion', title: '墨染めの書閣の移動経路', conditions: [], mode: 'routes',
    dataVersion: 1, includeConditional: true, appearanceVersion: 'v9', routeSelection: 'B' } as const
  const returnView = { tab: 'ink-pavilion', aggregationVersion: 'v1', mode: 'routes', includeConditional: true, routeSelection: 'B' } as const
  for (const invalid of [
    { document: { ...document, enemyClassVersion: 1 }, returnView },
    { document: { ...document, appearanceVersion: undefined }, returnView },
    { document: { ...document, appearanceVersion: 'v10' }, returnView },
    { document: { ...document, routeSelection: undefined }, returnView },
    { document: { ...document, routeSelection: 'A' }, returnView: { ...returnView, routeSelection: 'A' } },
    { document, returnView: { ...returnView, routeSelection: undefined } },
    { document, returnView: { ...returnView, routeSelection: 'C' } },
    { document, returnView: { ...returnView, showRoutes: false } },
    { document: { ...document, routeView: 'curve' }, returnView },
    { document, returnView: { ...returnView, routeView: null } },
    { document, returnView: { ...returnView, routeView: 'estimate' } },
    { document: { ...document, routeView: 'estimate' }, returnView: { ...returnView, routeView: 'connections' } },
    { document: { ...document, trafficVersion: 1 }, returnView },
    { document: { ...document, trafficVersion: 2 }, returnView },
    ...[1, 3, '2', null].map(trafficVersion => ({
      document: { ...document, routeView: 'connections', trafficVersion },
      returnView: { ...returnView, routeView: 'connections' },
    })),
    ...[2, '1', null].map(trafficVersion => ({
      document: { ...document, routeView: 'estimate', trafficVersion },
      returnView: { ...returnView, routeView: 'estimate' },
    })),
  ]) {
    sessionStorage.setItem('arknights-graph-export:v1:invalid-ink-pavilion-routes', JSON.stringify(invalid))
    assert.equal(readGraphExportDraft('invalid-ink-pavilion-routes'), null)
  }
})

test('墨染めの書閣の移動経路の出力で敵区分別経路の版を保持する', t => {
  const { sessionStorage } = mockBrowser(t)
  const key = 'arknights-graph-export:v1:ink-pavilion-route-classes'
  const title = '墨染めの書閣の移動経路'
  const common = { includeConditional: false, routeSelection: 'C', routeSection: '2' } as const
  for (const [routeView, trafficVersion] of [['connections', 2], ['estimate', 1]] as const) {
    const document = { ...common, kind: 'ink-pavilion', title, conditions: [], mode: 'routes',
      dataVersion: 1, appearanceVersion: 'v9', routeView, trafficVersion, routeSectionVersion: 1 } as const
    const returnView = { ...common, tab: 'ink-pavilion', aggregationVersion: 'v1', mode: 'routes', routeView, showPlacement: true } as const
    for (const routeClassVersion of [undefined, INK_PAVILION_ROUTE_CLASS_VERSION, INK_PAVILION_ROUTE_CLASS_DISPLAY_VERSION]) {
      const draft = { document, returnView }
      const versionedDraft = routeClassVersion === undefined ? draft
        : { ...draft, document: { ...document, routeClassVersion } }
      sessionStorage.setItem(key, JSON.stringify(versionedDraft))
      assert.deepEqual(readGraphExportDraft('ink-pavilion-route-classes'), versionedDraft)
    }
    sessionStorage.setItem(key, JSON.stringify({
      document: { ...document, routeSection: 'all', trafficVersion: undefined, routeClassVersion: INK_PAVILION_ROUTE_CLASS_DISPLAY_VERSION },
      returnView: { ...returnView, routeSection: 'all' },
    }))
    assert.equal(readGraphExportDraft('ink-pavilion-route-classes'), null)
    for (const invalidVersion of [null, false, '1', '2', 3]) {
      sessionStorage.setItem(key, JSON.stringify({ document: { ...document, routeClassVersion: invalidVersion }, returnView }))
      assert.equal(readGraphExportDraft('ink-pavilion-route-classes'), null)
    }
  }
})

test('墨染めの書閣の出力は復帰区間と集計版が揃い、区間に存在する経路を受け付ける', t => {
  const { sessionStorage } = mockBrowser(t)
  const document = { kind: 'ink-pavilion', title: '墨染めの書閣の移動経路', conditions: [], mode: 'routes',
    dataVersion: 1, includeConditional: false, appearanceVersion: 'v9', routeSelection: 'C',
    routeView: 'connections', trafficVersion: 2, routeSection: '2', routeSectionVersion: 1 } as const
  const returnView = { tab: 'ink-pavilion', aggregationVersion: 'v1', mode: 'routes', includeConditional: false,
    routeSelection: 'C', routeView: 'connections', routeSection: '2' } as const
  for (const invalid of [
    { document: { ...document, routeSection: '4' }, returnView },
    { document: { ...document, routeSection: undefined }, returnView },
    { document: { ...document, routeSectionVersion: undefined }, returnView },
    { document: { ...document, routeSectionVersion: 2 }, returnView },
    { document: { ...document, trafficVersion: undefined }, returnView },
    { document, returnView: { ...returnView, routeSection: '1' } },
    { document, returnView: { ...returnView, routeSection: undefined } },
    { document, returnView: { ...returnView, showPlacement: 'true' } },
    { document: { ...document, routeSection: '3' }, returnView: { ...returnView, routeSection: '3' } },
  ]) {
    sessionStorage.setItem('arknights-graph-export:v1:invalid-ink-pavilion-section', JSON.stringify(invalid))
    assert.equal(readGraphExportDraft('invalid-ink-pavilion-section'), null)
  }
})

test('墨染めの書閣の出力は対象の版、表示、条件が復帰状態と合うものだけ受け付ける', t => {
  const { sessionStorage } = mockBrowser(t)
  const document = { kind: 'ink-pavilion', title: '墨染めの書閣', conditions: ['指標なし'], mode: 'enemies',
    dataVersion: 1, includeConditional: true } as const
  const returnView = { tab: 'ink-pavilion', aggregationVersion: 'v1', mode: 'enemies', includeConditional: true } as const
  const draft = { document, returnView }
  const terrain = { document: { ...document, mode: 'terrain' }, returnView: { ...returnView, mode: 'terrain' } } as const
  for (const invalid of [
    { ...draft, sourceLab },
    { ...draft, document: { ...document, mode: 'wave' } },
    { ...draft, document: { ...document, routeSelection: 'B' } },
    { ...draft, document: { ...document, routeView: 'estimate' } },
    { ...draft, document: { ...document, trafficVersion: 1 } },
    { ...draft, document: { ...document, routeClassVersion: INK_PAVILION_ROUTE_CLASS_VERSION } },
    { ...draft, document: { ...document, routeClassVersion: INK_PAVILION_ROUTE_CLASS_DISPLAY_VERSION } },
    { ...terrain, document: { ...terrain.document, trafficVersion: 1 } },
    { ...draft, returnView: { ...returnView, routeView: 'curve' } },
    { ...draft, returnView: { ...returnView, routeSelection: 'A' } },
    { ...draft, returnView: { ...returnView, showRoutes: 'true' } },
    { ...terrain, returnView: { ...terrain.returnView, showRoutes: true } },
    { ...draft, document: { ...document, dataVersion: 2 } },
    { ...draft, document: { ...document, includeConditional: 'true' } },
    { ...draft, document: { ...document, conditions: [39] } },
    { ...draft, returnView: { ...returnView, aggregationVersion: 'v2' } },
    { ...draft, returnView: { ...returnView, mode: 'terrain' } },
    { ...draft, returnView: { ...returnView, includeConditional: false } },
    { document: { ...document, appearanceVersion: 'v1' }, returnView: { ...returnView, appearanceVersion: 'v1' } },
    { ...terrain, document: { ...terrain.document, appearanceVersion: 'v10' } },
  ]) {
    sessionStorage.setItem('arknights-graph-export:v1:invalid-ink-pavilion', JSON.stringify(invalid))
    assert.equal(readGraphExportDraft('invalid-ink-pavilion'), null)
  }
})

test('出力元のラボと表・グラフの票、行順、表示単位、タブの復帰条件を往復する', t => {
  const browser = mockBrowser(t)
  const document = { kind: 'vote-table', title: '得票表', conditions } as const
  const drafts: GraphExportDraft[] = [
    { sourceLab, document: { ...document, table: { view: 'overall', votes } }, returnView: { ...common, tab: 'overall' } },
    { sourceLab, document: { ...document, table: { view: 'operator-list', rows: [operator], unit: 'rate' } },
      returnView: { ...common, ...list, tab: 'operators', selectedId: null, profession: 'WARRIOR', rarity: 6 } },
    { sourceLab, document: { ...document, table: { view: 'operator-detail', operator: { ...operator, skills: [skill] }, unit: 'rate' } },
      returnView: { ...common, ...list, tab: 'operators', selectedId: operator.operatorId } },
    { sourceLab, document: { ...document, filenameConditions: ['票数'], table: { view: 'skill-list', unit: 'votes', page: 0, rows: [
      { id: 'surtr-2', operator: { operatorName: 'スルト' }, skill: { skillIndex: 2, skillName: '災厄の巨焔' }, votes },
      { id: skill.key, operator: { operatorName: 'スルト' }, skill: { skillIndex: 1, skillName: skill.skillName }, votes },
    ] } }, returnView: { ...common, ...list, tab: 'skills', unit: 'votes', sort, selectedId: null, profession: 'WARRIOR', rarity: 6 } },
    { sourceLab, document: { kind: 'vote-breakdown', title: '得票内訳', conditions, votes },
      returnView: { ...common, ...list, tab: 'skills', sort, selectedId: skill.key, profession: 'WARRIOR', rarity: 6 } },
  ]
  for (const draft of drafts) {
    openGraphExport(draft)
    const id = new URLSearchParams(browser.location.hash.split('?')[1]).get('draft')!
    assert.equal(browser.history.replacedUrl, graphExportReturnHash(id, common.aggregationVersion))
    assert.deepEqual(JSON.parse(browser.sessionStorage.getItem('arknights-graph-export:v1:' + id)!), draft)
    assert.deepEqual(readGraphExportDraft(id), draft)
  }
})

test('オペレーターの棒グラフと表を同じスキル順・表示単位で保存し、元の詳細へ戻る', t => {
  const browser = mockBrowser(t)
  const skills = [
    { key: 'surtr-2', skillIndex: 2, skillName: '災厄の巨焔', votes: { physicalWins: 0, ties: 0, artsWins: 0, count: 0 } },
    skill,
  ]
  const document = { kind: 'operator-vote-breakdown', title: 'スルトのスキル別の得票', conditions,
    operator: { ...operator, skills } } as const
  const returnView = { ...common, ...list, tab: 'operators', selectedId: operator.operatorId, profession: 'WARRIOR', rarity: 6 } as const

  for (const unit of ['votes', 'rate'] as const) {
    const draft: GraphExportDraft = {
      sourceLab,
      document: { ...document, unit, ...(unit === 'rate' ? { footerConditions: ['出現回数 10'] } : {}) },
      returnView: { ...returnView, unit },
    }
    openGraphExport(draft)
    const id = new URLSearchParams(browser.location.hash.split('?')[1]).get('draft')!
    assert.equal(browser.history.replacedUrl, `#/labs/physical-arts/votes?exportReturn=${id}&aggregationVersion=v11`)
    assert.deepEqual(readGraphExportDraft(id), draft)
  }

  for (const invalidDocument of [
    { ...document, unit: 'unknown' },
    { ...document, unit: 'rate', footerConditions: [10] },
    { ...document, unit: 'rate', operator },
    { ...document, unit: 'rate', operator: { ...operator, skills: [{ ...skill, votes: { ...votes, count: 9 } }] } },
  ]) {
    browser.sessionStorage.setItem('arknights-graph-export:v1:operator-invalid',
      JSON.stringify({ sourceLab, document: invalidDocument, returnView }))
    assert.equal(readGraphExportDraft('operator-invalid'), null)
  }
})

test('得票の出力は対象の敵の区分を復元し、空・重複・不正な区分を拒否する', t => {
  const browser = mockBrowser(t)
  const draft = {
    sourceLab,
    document: { kind: 'vote-table', title: '全体の優勢率', conditions, table: { view: 'overall', votes } },
    returnView: { ...common, tab: 'overall', enemyLevels: ['ELITE', 'BOSS'] },
  } satisfies GraphExportDraft
  openGraphExport(draft)
  const id = new URLSearchParams(browser.location.hash.split('?')[1]).get('draft')!
  assert.deepEqual(readGraphExportDraft(id), draft)
  for (const enemyLevels of [[], ['ELITE', 'ELITE'], ['NORMAL', 'other'], 'BOSS', 'ALL', null]) {
    const invalid = { ...draft, returnView: { ...draft.returnView, enemyLevels } }
    browser.sessionStorage.setItem('arknights-graph-export:v1:' + id, JSON.stringify(invalid))
    assert.equal(readGraphExportDraft(id), null)
  }
})

test('得票一覧の復帰条件は職業とレアリティを個別に指定でき、不正な値は拒否する', t => {
  const { sessionStorage } = mockBrowser(t)
  const table = { kind: 'vote-table', title: '得票表', conditions } as const
  const listView = { ...common, ...list, selectedId: null }
  const cases: GraphExportDraft[] = [
    { sourceLab, document: { ...table, table: { view: 'operator-list', rows: [operator], unit: 'rate' } },
      returnView: { ...listView, tab: 'operators' } },
    { sourceLab, document: { ...table, table: { view: 'skill-list', rows: [{ id: skill.key, operator, skill, votes }], unit: 'rate', page: 0 } },
      returnView: { ...listView, tab: 'skills', sort } },
  ]
  for (const { document, returnView: view } of cases) {
    const key = 'arknights-graph-export:v1:' + view.tab
    for (const filters of [{}, { profession: 'WARRIOR' }, { rarity: 6 }]) {
      const draft = { sourceLab, document, returnView: { ...view, ...filters } }
      sessionStorage.setItem(key, JSON.stringify(draft))
      assert.deepEqual(readGraphExportDraft(view.tab), draft)
    }
    for (const filters of [{ profession: 'UNKNOWN' }, { profession: null }, { rarity: 0 }, { rarity: 7 }, { rarity: 2.5 }, { rarity: '6' }]) {
      sessionStorage.setItem(key, JSON.stringify({ sourceLab, document, returnView: { ...view, ...filters } }))
      assert.equal(readGraphExportDraft(view.tab), null)
    }
  }
})

test('オペレーター別・スキル別の得票は履歴による絞り込みと詳細の選択を別々に復元する', t => {
  const browser = mockBrowser(t)
  const recent = { ...common, ...list, page: 0, operatorId: operator.operatorId }
  const drafts: GraphExportDraft[] = [
    { sourceLab, document: { kind: 'vote-table', title: '得票表', conditions, table: { view: 'operator-list', rows: [operator], unit: 'rate' } },
      returnView: { ...recent, tab: 'operators', selectedId: null } },
    { sourceLab, document: { kind: 'operator-vote-breakdown', title: 'スルトのスキル別の得票', conditions,
      operator: { ...operator, skills: [skill] }, unit: 'rate' },
      returnView: { ...recent, tab: 'operators', selectedId: operator.operatorId } },
    { sourceLab, document: { kind: 'vote-breakdown', title: '得票内訳', conditions, votes },
      returnView: { ...recent, tab: 'skills', sort, selectedId: skill.key } },
  ]
  for (const draft of drafts) {
    openGraphExport(draft)
    const id = new URLSearchParams(browser.location.hash.split('?')[1]).get('draft')!
    assert.deepEqual(readGraphExportDraft(id), draft)
    for (const invalid of [{ operatorId: 1 }, { operatorId: '' }, { operatorId: ' ' }, { operatorId: null }, { query: '' }, { query: ' ' }]) {
      browser.sessionStorage.setItem('arknights-graph-export:v1:' + id,
        JSON.stringify({ ...draft, returnView: { ...draft.returnView, ...invalid } }))
      assert.equal(readGraphExportDraft(id), null)
    }
  }
})

test('タブ情報を持たない従来のv1スキル内訳をスキル選択状態として復元する', t => {
  const { sessionStorage } = mockBrowser(t)
  const document = { kind: 'vote-breakdown', title: '得票内訳', conditions, votes }
  const returnView = { ...common, ...list, sort, selectedId: skill.key }
  sessionStorage.setItem('arknights-graph-export:v1:previous', JSON.stringify({ document, returnView }))
  assert.deepEqual(readGraphExportDraft('previous'), { sourceLab, document, returnView: { ...returnView, tab: 'skills' } })
})

test('出力元が未記録の従来の表は復元し、未対応のラボIDを指定した表は開かない', t => {
  const { sessionStorage } = mockBrowser(t)
  const document = { kind: 'vote-table', title: '表', conditions, table: { view: 'overall', votes } }
  const returnView = { ...common, tab: 'overall' }
  const key = 'arknights-graph-export:v1:table'
  sessionStorage.setItem(key, JSON.stringify({ document, returnView }))
  assert.deepEqual(readGraphExportDraft('table'), { sourceLab, document, returnView })

  for (const invalidSource of [null, '', 'unknown-lab', '../folder']) {
    sessionStorage.setItem(key, JSON.stringify({ sourceLab: invalidSource, document, returnView }))
    assert.equal(readGraphExportDraft('table'), null)
  }
})

test('未対応の表・票数の不整合・復帰に必要な情報を欠くデータを開かない', t => {
  const { sessionStorage } = mockBrowser(t)
  const document = { kind: 'vote-table', title: '表', conditions, table: { view: 'overall', votes } }
  const returnView = { ...common, tab: 'overall' }
  for (const draft of [
    { document: { ...document, table: { view: 'unknown' } }, returnView },
    { document: { ...document, table: { view: 'overall', votes: { ...votes, count: 9 } } }, returnView },
    { document: { ...document, table: { view: 'operator-detail', unit: 'votes', operator } }, returnView },
    { document, returnView: { ...common, tab: 'operators' } },
    { document, returnView: { ...common, ...list, selectedId: null, tab: 'skills' } },
  ]) {
    sessionStorage.setItem('arknights-graph-export:v1:invalid', JSON.stringify(draft))
    assert.equal(readGraphExportDraft('invalid'), null)
  }
})

test('敵別ダメージの画像にスキル段階・敵・集計版を保存して比較ページへ戻る', t => {
  const browser = mockBrowser(t)
  const draft: GraphExportDraft = {
    sourceLab,
    document: {
      kind: 'enemy-damage-comparison', title: 'スルト S3 ラグナロク × 重装兵', conditions: ['比較版 v1', '敵集計版 v12'],
      physical: 2519, arts: 3319, unitLabel: '1体への主攻撃1回',
    },
    returnView: { tab: 'enemy-damage-comparison', aggregationVersion: 'v12', entryId: 'surtr-s3-active', enemyId: 'heavy' },
  }

  openGraphExport(draft)
  const id = new URLSearchParams(browser.location.hash.split('?')[1]).get('draft')!
  assert.equal(browser.history.replacedUrl, `#/labs/physical-arts/enemy-damage?exportReturn=${id}&aggregationVersion=v12`)
  assert.deepEqual(readGraphExportDraft(id), draft)

  const invalidDrafts = [
    { ...draft, document: { ...draft.document, physical: -1 } },
    { ...draft, document: { ...draft.document, unitLabel: '' } },
    { ...draft, returnView: { ...draft.returnView, enemyId: '' } },
    { ...draft, returnView: { ...common, tab: 'overall' } },
    { ...draft, document: { kind: 'vote-breakdown', title: '得票内訳', conditions, votes } },
  ]
  for (const invalid of invalidDrafts) {
    browser.sessionStorage.setItem('arknights-graph-export:v1:' + id, JSON.stringify(invalid))
    assert.equal(readGraphExportDraft(id), null)
  }
})

test('敵のステータス水準を欠損値と集計範囲ごと保存して分析ページへ戻る', t => {
  const browser = mockBrowser(t)
  const distribution = {
    lower: { count: 2.5, share: .25 },
    equal: { count: 5, share: .5 },
    higher: { count: 2.5, share: .25 },
  }
  const document = {
    kind: 'enemy-stat-level', title: '術師の防御力・術耐性の水準', conditions: ['全体'], aggregationVersion: 'v12',
    result: { total: 10, rows: [
      { key: 'defense', label: '防御力', value: null, rating: null, distribution: null },
      { key: 'magicResistance', label: '術耐性', value: 50, rating: 'A', distribution },
    ] },
  } as const
  const returnView = { tab: 'enemy-stat-level', aggregationVersion: 'v12', enemyId: 'caster', scope: 'all' } as const
  const draft: GraphExportDraft = { sourceLab, document, returnView }
  openGraphExport(draft)
  const id = new URLSearchParams(browser.location.hash.split('?')[1]).get('draft')!
  assert.equal(browser.history.replacedUrl, `#/labs/physical-arts/enemy-stat-level?exportReturn=${id}&aggregationVersion=v12`)
  assert.deepEqual(readGraphExportDraft(id), draft)
  for (const chartMode of ['breakdown', 'atOrBelow', 'atOrAbove'] as const) {
    const draftWithMode = { ...draft, document: { ...document, chartMode } }
    openGraphExport(draftWithMode)
    const modeId = new URLSearchParams(browser.location.hash.split('?')[1]).get('draft')!
    assert.deepEqual(readGraphExportDraft(modeId), draftWithMode)
  }

  const [defense, resistance] = document.result.rows
  const invalidDrafts = [
    { ...draft, document: { ...document, chartMode: 'unknown' } },
    { ...draft, returnView: { ...returnView, aggregationVersion: 'v11' } },
    { ...draft, returnView: { ...returnView, scope: 'unknown' } },
    { ...draft, document: { ...document, result: { ...document.result, total: 20 } } },
    { ...draft, document: { ...document, result: { ...document.result, rows: [
      defense, { ...resistance, distribution: { ...distribution, higher: { count: 2.5, share: .5 } } },
    ] } } },
  ]
  for (const invalid of invalidDrafts) {
    browser.sessionStorage.setItem('arknights-graph-export:v1:' + id, JSON.stringify(invalid))
    assert.equal(readGraphExportDraft(id), null)
  }
})
