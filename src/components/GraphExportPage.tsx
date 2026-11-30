import { useCallback, useId, useMemo, useRef, useState } from 'react'
import { getChartImageSavePicker, type ChartImageSavePicker } from '../lib/chartImageDestination'
import { createChartImageFilename, withChartImageAspect } from '../lib/chartImageFilename'
import { validateChartFilename } from '../lib/chartImageFilenameValidation'
import { graphExportReturnHash, readGraphExportDraft, type GraphExportDocument } from '../lib/graphExportDraft'
import { HOME_LINK, PHYSICAL_ARTS_VOTES_ITEM, STANDARD_PAGE_TITLES } from '../lib/navigation'
import { GRAPH_EXPORT_HASH } from '../lib/routes'
import type { ChartImageAspectSettings } from './ChartImageSaveDialog'
import { ComparisonTableImagePreview } from './ComparisonTableImageFrame'
import {
  ATTRIBUTE_CHART_IMAGE_ASPECT_PRESETS, ChartFrameImagePreview, prepareChartImage, savePreparedChartImage,
  type DamageCalculatorThreeAttributeChartImageSnapshot,
} from './DamageCalculatorThreeAttributeChartImageDialog'
import { GraphExportVoteBreakdown } from './GraphExportVoteBreakdown'
import {
  getTableExportRanges, initialTableExportRange, prepareVoteTableImage, savePreparedTableImage,
} from './GraphExportVoteTable'
import { OutputImageSaveButton } from './OutputImageSaveButton'
import { PageBreadcrumbs } from './PageBreadcrumbs'
import { PageLayout, PageOutputHeader } from './PageLayout'
import './GraphExportPage.css'

const PAGE = STANDARD_PAGE_TITLES['graph-export']
const SETTINGS = '出力設定'
const PREVIEW = 'プレビュー'
const WIDTH = 1920
const DEFAULT_ASPECT: ChartImageAspectSettings = { preset: '16:9', width: '16', height: '9' }
const AUTO_ASPECT: ChartImageAspectSettings = { ...DEFAULT_ASPECT, preset: 'auto' }
const SAMPLE: GraphExportDocument = {
  kind: 'vote-breakdown',
  title: 'スルト S1 レーヴァテインの得票内訳',
  votes: { physicalWins: 7229, ties: 901, artsWins: 3279, count: 11409 },
  conditions: ['集計版 v12', 'メインストーリー', 'スキル単位', '属性限定効果を除外', '全出力型', '出現回数 11,409'],
}

function createGraphExportImage(document: Extract<GraphExportDocument, { kind: 'vote-breakdown' }>): DamageCalculatorThreeAttributeChartImageSnapshot {
  return {
    title: document.title,
    conditions: document.conditions,
    filenameParts: document.conditions,
    outputWidth: WIDTH,
    naturalChartHeight: 240,
    axisTitle: '',
    legend: null,
    chart: () => <GraphExportVoteBreakdown title={document.title} votes={document.votes} />,
  }
}

function GraphExportEditor({ document }: { document: GraphExportDocument }) {
  const table = document.kind === 'vote-table' ? document : null
  const ranges = useMemo(() => table ? getTableExportRanges(table) : [], [table])
  const [range, setRange] = useState(() => table ? initialTableExportRange(table) : 'all')
  const [aspect, setAspect] = useState(() => ranges.find(option => option.id === range)?.defaultAspect === 'auto'
    ? AUTO_ASPECT : DEFAULT_ASPECT)
  const [fixedWidth, setFixedWidth] = useState(true)
  const [readyTable, setReadyTable] = useState<{
    prepared: ReturnType<typeof prepareVoteTableImage>
    size: { width: number; height: number }
  } | null>(null)
  const [customFilename, setCustomFilename] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [saveStatus, setSaveStatus] = useState<'saved' | 'download' | 'error' | null>(null)
  const saveInProgress = useRef(false)
  const filenameInput = useRef<HTMLInputElement>(null)
  const filenameId = useId()
  const rangeId = useId()
  const aspectId = useId()
  const chart = useMemo(() => document.kind === 'vote-breakdown' ? createGraphExportImage(document) : null, [document])
  const preparedChart = chart && prepareChartImage(chart, aspect)
  const preparedTable = useMemo(() => table ? prepareVoteTableImage(table, range, aspect, fixedWidth) : null,
    [table, range, aspect, fixedWidth])
  const onTableReady = useCallback((size: { width: number; height: number }) => {
    if (!preparedTable) return
    setReadyTable(previous => previous?.prepared === preparedTable && previous.size.width === size.width
      && previous.size.height === size.height ? previous : { prepared: preparedTable, size })
  }, [preparedTable])
  const onTableError = useCallback(() => setReadyTable(null), [])
  const tableSize = readyTable?.prepared === preparedTable ? readyTable.size : null
  const { aspectRatio, aspectError } = preparedTable ?? preparedChart ?? {}
  const defaultFilename = preparedTable?.filename ?? createChartImageFilename(document.title, document.conditions)
  const filename = customFilename ?? withChartImageAspect(defaultFilename, aspectRatio)
  const filenameError = validateChartFilename(filename, /\.png$/i)
  const saveDisabled = saving || Boolean(aspectError || filenameError) || (preparedTable !== null && tableSize === null)
  const picker = getChartImageSavePicker()
  const location = [PREVIEW, document.title]

  async function saveImage(destinationPicker?: ChartImageSavePicker) {
    if (saveDisabled || saveInProgress.current) return
    saveInProgress.current = true
    setSaving(true)
    setSaveStatus(null)
    try {
      const saved = preparedTable ? await savePreparedTableImage(preparedTable, filename.trim(), destinationPicker)
        : preparedChart && await savePreparedChartImage(preparedChart, filename.trim(), destinationPicker)
      if (saved) {
        setSaveStatus(destinationPicker ? 'saved' : 'download')
      }
    } catch {
      setSaveStatus('error')
    } finally {
      saveInProgress.current = false
      setSaving(false)
    }
  }

  return <>
    <section className="graph-export-settings" aria-label={SETTINGS} onChange={() => setSaveStatus(null)}>
      <PageOutputHeader segments={[SETTINGS]}><h2>{SETTINGS}</h2></PageOutputHeader>
      <div className="graph-export-options">
        {ranges.length > 0 && <label><span id={rangeId}>出力範囲</span>
          <select aria-labelledby={rangeId} value={range} disabled={saving} onChange={event => {
            const next = event.target.value
            const currentAspect = ranges.find(option => option.id === range)?.defaultAspect
            const nextAspect = ranges.find(option => option.id === next)?.defaultAspect
            if (nextAspect !== currentAspect) setAspect(nextAspect === 'auto' ? AUTO_ASPECT : DEFAULT_ASPECT)
            setRange(next)
          }}>
            {ranges.map(option => <option key={option.id} value={option.id} disabled={option.disabled}>{option.label}</option>)}
          </select>
        </label>}
        <label><span id={aspectId}>縦横比</span>
          <select aria-labelledby={aspectId} value={aspect.preset} disabled={saving} onChange={event => {
            const preset = event.target.value
            const [width, height] = preset.split(':')
            setAspect(preset === 'auto' || preset === 'custom' ? { ...aspect, preset } : { preset, width, height })
          }}>
            {ATTRIBUTE_CHART_IMAGE_ASPECT_PRESETS.map(preset => <option key={preset}>{preset}</option>)}
            <option value="auto">自動</option>
            <option value="custom">カスタム</option>
          </select>
        </label>
        {aspect.preset === 'custom' && (['width', 'height'] as const).map(key =>
          <label key={key}>比率の{key === 'width' ? '幅' : '高さ'}
            <input type="number" min={1} max={100} step={1} value={aspect[key]} aria-invalid={!!aspectError} disabled={saving}
              onChange={event => setAspect({ ...aspect, [key]: event.target.value })} />
          </label>)}
        {table && <label><input type="checkbox" checked={fixedWidth} disabled={saving}
          onChange={event => setFixedWidth(event.target.checked)} />出力幅を1,920 pxに固定</label>}
        {!aspectError && <span className="graph-export-size" aria-live="polite">
          {tableSize ? `${tableSize.width.toLocaleString('ja-JP')} × ${tableSize.height.toLocaleString('ja-JP')} px`
            : !table && (aspectRatio ? `1,920 × ${Math.round(WIDTH / aspectRatio).toLocaleString('ja-JP')} px` : '出力幅 1,920 px')}
        </span>}
      </div>
      {aspectError && <p role="alert" className="chart-image-save-error">{aspectError}</p>}
      <div className="graph-export-filename">
        <label htmlFor={filenameId}>ファイル名</label>
        <input ref={filenameInput} id={filenameId} type="text" value={filename} disabled={saving}
          autoComplete="off" spellCheck={false} aria-invalid={!!filenameError}
          aria-describedby={filenameError ? `${filenameId}-error` : undefined}
          onChange={event => setCustomFilename(event.target.value)} />
        {customFilename !== null && <button type="button" className="button secondary" disabled={saving} onClick={() => {
          setCustomFilename(null)
          setSaveStatus(null)
          filenameInput.current?.focus()
        }}>自動名に戻す</button>}
        {filenameError && <p id={`${filenameId}-error`} role="alert" className="chart-image-save-error">{filenameError}</p>}
      </div>
    </section>
    <section className="graph-export-output" aria-label={PREVIEW}>
      <PageOutputHeader segments={location} actions={<>
        <button type="button" className="button secondary graph-export-download" disabled={saveDisabled}
          onClick={() => void saveImage()}>ダウンロード</button>
        {picker && <OutputImageSaveButton disabled={saveDisabled} opensDialog={false} onClick={() => void saveImage(picker)} />}
      </>}>
        <h2>{PREVIEW}</h2>
      </PageOutputHeader>
      <div role="status" className="graph-export-save-status">
        {saving ? '画像を保存中…' : saveStatus === 'saved' ? '画像を保存しました。'
          : saveStatus === 'download' ? 'ダウンロードを開始しました。' : ''}
      </div>
      {saveStatus === 'error' && <p role="alert" className="chart-image-save-error">画像を保存できませんでした。もう一度お試しください。</p>}
      {!aspectError && preparedTable && <ComparisonTableImagePreview key={`${range}:${aspectRatio ?? 'auto'}:${fixedWidth}`}
        {...preparedTable.frameProps} output={preparedTable.output} page onLayoutReady={onTableReady} onLayoutError={onTableError} />}
      {!aspectError && preparedChart && <ChartFrameImagePreview key={aspectRatio ?? 'auto'}
        {...preparedChart.frameProps} output={preparedChart.output} page />}
    </section>
  </>
}

export default function GraphExportPage({ draftId }: { draftId: string | null }) {
  const draft = useMemo(() => draftId !== null ? readGraphExportDraft(draftId) : null, [draftId])
  const tableView = draft?.document.kind === 'vote-table' ? draft.document.table.view : undefined
  const source = tableView === 'overall' ? '全体の優勢率'
    : tableView === 'operator-list' || tableView === 'operator-detail' ? 'オペレーター別の得票' : 'スキル別の得票'
  return <PageLayout className="graph-export-page" page="graph-export"
    settings={<PageBreadcrumbs parents={[HOME_LINK]} current={PAGE} />}>
    {draftId !== null && !draft ? <div className="graph-export-unavailable">
      <p role="alert">分析結果を読み込めませんでした。</p>
      <a href={GRAPH_EXPORT_HASH}>見本データで開く</a>
    </div> : <>
      <div className="graph-export-source">
        {draft && draftId !== null ? <>
          <span>{PHYSICAL_ARTS_VOTES_ITEM.label} / {source}</span>
          <a href={graphExportReturnHash(draftId, draft.returnView.aggregationVersion)}>分析結果に戻る</a>
        </> : <span>見本データ</span>}
      </div>
      <GraphExportEditor key={draftId} document={draft?.document ?? SAMPLE} />
    </>}
  </PageLayout>
}
