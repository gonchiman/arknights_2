import { useCallback, useId, useMemo, useRef, useState } from 'react'
import { createChartImageFilename, withChartImageAspect } from '../lib/chartImageFilename'
import { validateChartFilename } from '../lib/chartImageFilenameValidation'
import { graphExportReturnHash, readGraphExportDraft, type GraphExportDocument, type VoteReturnView } from '../lib/graphExportDraft'
import { HOME_LINK, PHYSICAL_ARTS_VOTES_ITEM, STANDARD_PAGE_TITLES } from '../lib/navigation'
import { GRAPH_EXPORT_HASH } from '../lib/routes'
import { ComparisonTableImagePreview } from './ComparisonTableImageFrame'
import {
  ChartFrameImagePreview, prepareChartImage, savePreparedChartImage,
  type DamageCalculatorThreeAttributeChartImageSnapshot,
} from './DamageCalculatorThreeAttributeChartImageDialog'
import { GraphExportVoteBreakdown } from './GraphExportVoteBreakdown'
import {
  getTableExportRanges, initialTableExportRange, prepareVoteTableImage,
  VOTE_EXPORT_ASPECT, VOTE_EXPORT_HEIGHT, VOTE_EXPORT_WIDTH,
} from './GraphExportVoteTable'
import { OutputImageSaveButton } from './OutputImageSaveButton'
import { PageBreadcrumbs } from './PageBreadcrumbs'
import { PageLayout, PageOutputHeader } from './PageLayout'
import { generatePreparedTableImagePng, savePreparedTableImage } from './prepareComparisonTableImage'
import { useImageBatchSave } from './useChartImageBatchSave'
import './GraphExportPage.css'

const PAGE = STANDARD_PAGE_TITLES['graph-export']
const SETTINGS = '出力設定'
const PREVIEW = 'プレビュー'
const ASPECT_RATIO = VOTE_EXPORT_WIDTH / VOTE_EXPORT_HEIGHT
const IMAGE_SIZE = `${VOTE_EXPORT_WIDTH.toLocaleString('ja-JP')} × ${VOTE_EXPORT_HEIGHT.toLocaleString('ja-JP')} px（16:9）`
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
    outputWidth: VOTE_EXPORT_WIDTH,
    naturalChartHeight: 240,
    axisTitle: '',
    legend: null,
    chart: () => <GraphExportVoteBreakdown title={document.title} votes={document.votes} />,
  }
}

function GraphExportEditor({ document, returnView }: { document: GraphExportDocument; returnView?: VoteReturnView }) {
  const table = document.kind === 'vote-table' ? document : null
  const ranges = useMemo(() => table ? getTableExportRanges(table) : [], [table])
  const [range, setRange] = useState(() => table ? initialTableExportRange(table, returnView) : '0')
  const [previewRange, setPreviewRange] = useState(range)
  const archive = range === 'all'
  const format = archive ? 'zip' : 'png'
  const [readyTable, setReadyTable] = useState<ReturnType<typeof prepareVoteTableImage> | null>(null)
  const [customFilenames, setCustomFilenames] = useState({ png: null as string | null, zip: null as string | null })
  const [savingPng, setSavingPng] = useState(false)
  const [saveStatus, setSaveStatus] = useState<'saved' | 'download' | 'archive' | 'error' | null>(null)
  const saveInProgress = useRef(false)
  const filenameInput = useRef<HTMLInputElement>(null)
  const filenameId = useId()
  const rangeId = useId()
  const previewRangeId = useId()
  const chart = useMemo(() => document.kind === 'vote-breakdown' ? createGraphExportImage(document) : null, [document])
  const preparedChart = useMemo(() => chart && prepareChartImage(chart, VOTE_EXPORT_ASPECT), [chart])
  const preparedTable = useMemo(() => table ? prepareVoteTableImage(table, previewRange) : null, [table, previewRange])
  const onTableReady = useCallback((size: { width: number; height: number }) => {
    setReadyTable(size.width === VOTE_EXPORT_WIDTH && size.height === VOTE_EXPORT_HEIGHT ? preparedTable : null)
  }, [preparedTable])
  const onTableError = useCallback(() => setReadyTable(null), [])
  const outputError = preparedTable?.aspectError ?? preparedChart?.aspectError
  const totalRows = table && 'rows' in table.table ? table.table.rows.length : 0
  const defaultFilename = archive && table ? createChartImageFilename(table.title, [
    `全${totalRows}行`, ...(table.filenameConditions ?? table.conditions), `幅${VOTE_EXPORT_WIDTH}px`,
  ]) : preparedTable?.filename ?? createChartImageFilename(document.title, document.conditions)
  const autoFilename = withChartImageAspect(defaultFilename, ASPECT_RATIO)
  const customFilename = customFilenames[format]
  const filename = customFilename ?? (archive ? autoFilename.replace(/\.png$/i, '.zip') : autoFilename)
  const filenameError = validateChartFilename(filename, archive ? /\.zip$/i : /\.png$/i)
  const invalid = Boolean(outputError || filenameError) || readyTable !== preparedTable
  const archiveOutputs = useMemo(() => archive && table ? ranges.map(({ id }) => {
    const prepared = prepareVoteTableImage(table, id)
    return { prepared, filename: withChartImageAspect(prepared.filename, ASPECT_RATIO) }
  }) : [], [archive, table, ranges])
  const batch = useImageBatchSave({
    outputs: archiveOutputs, archive: true, folderExport: false, invalid, onClose: () => setSaveStatus('archive'),
  }, ({ prepared, filename: outputFilename }) => generatePreparedTableImagePng(prepared, outputFilename))
  const saving = savingPng || batch.saving
  const saveDisabled = saving || invalid
  const pageOptions = ranges.map(option => <option key={option.id} value={option.id}>{option.label}</option>)
  const location = [PREVIEW, document.title]

  function clearSaveStatus() {
    setSaveStatus(null)
    batch.reset()
  }

  async function saveImage(chooseLocation = false) {
    if (saveDisabled || saveInProgress.current) return
    saveInProgress.current = true
    setSaveStatus(null)
    try {
      if (archive) {
        await batch.save(filename.trim(), chooseLocation)
        return
      }
      setSavingPng(true)
      const destinationPicker = chooseLocation ? batch.picker : undefined
      const saved = preparedTable ? await savePreparedTableImage(preparedTable, filename.trim(), destinationPicker)
        : preparedChart && await savePreparedChartImage(preparedChart, filename.trim(), destinationPicker)
      if (saved) {
        setSaveStatus(destinationPicker ? 'saved' : 'download')
      }
    } catch {
      setSaveStatus('error')
    } finally {
      saveInProgress.current = false
      setSavingPng(false)
    }
  }

  return <>
    <section className="graph-export-settings" aria-label={SETTINGS}>
      <PageOutputHeader segments={[SETTINGS]}><h2>{SETTINGS}</h2></PageOutputHeader>
      <div className="graph-export-options">
        {ranges.length > 0 && <label><span id={rangeId}>出力範囲</span>
          <select aria-labelledby={rangeId} value={range} disabled={saving} onChange={event => {
            const next = event.target.value
            setRange(next)
            if (next !== 'all') setPreviewRange(next)
            clearSaveStatus()
          }}>
            {pageOptions}
            <option value="all">全{totalRows}行（{ranges.length}枚・ZIP）</option>
          </select>
        </label>}
        {archive && <label><span id={previewRangeId}>プレビューする範囲</span>
          <select aria-labelledby={previewRangeId} value={previewRange} disabled={saving}
            onChange={event => setPreviewRange(event.target.value)}>{pageOptions}</select>
        </label>}
        <span className="graph-export-size">{IMAGE_SIZE}</span>
      </div>
      {outputError && <p role="alert" className="chart-image-save-error">{outputError}</p>}
      <div className="graph-export-filename">
        <label htmlFor={filenameId}>ファイル名</label>
        <input ref={filenameInput} id={filenameId} type="text" value={filename} disabled={saving}
          autoComplete="off" spellCheck={false} aria-invalid={!!filenameError}
          aria-describedby={filenameError ? `${filenameId}-error` : undefined}
          onChange={event => {
            setCustomFilenames({ ...customFilenames, [format]: event.target.value })
            clearSaveStatus()
          }} />
        {customFilename !== null && <button type="button" className="button secondary" disabled={saving} onClick={() => {
          setCustomFilenames({ ...customFilenames, [format]: null })
          clearSaveStatus()
          filenameInput.current?.focus()
        }}>自動名に戻す</button>}
        {filenameError && <p id={`${filenameId}-error`} role="alert" className="chart-image-save-error">{filenameError}</p>}
      </div>
    </section>
    <section className="graph-export-output" aria-label={PREVIEW}>
      <PageOutputHeader segments={location} actions={<>
        <button type="button" className="button secondary graph-export-download" disabled={saveDisabled}
          onClick={() => void saveImage()}>{archive ? 'ZIPをダウンロード' : 'ダウンロード'}</button>
        {batch.picker && <OutputImageSaveButton disabled={saveDisabled} opensDialog={false}
          label={archive ? 'ZIPを保存' : undefined} onClick={() => void saveImage(true)} />}
      </>}>
        <h2>{PREVIEW}</h2>
      </PageOutputHeader>
      <div role="status" className="graph-export-save-status">
        {batch.saving ? batch.progress || 'ZIPを準備中…' : savingPng ? '画像を保存中…'
          : saveStatus === 'saved' ? '画像を保存しました。' : saveStatus === 'download' ? 'ダウンロードを開始しました。'
          : saveStatus === 'archive' ? 'ZIPを出力しました。' : ''}
      </div>
      {saveStatus === 'error' && <p role="alert" className="chart-image-save-error">画像を保存できませんでした。もう一度お試しください。</p>}
      {batch.error && <p role="alert" className="chart-image-save-error">ZIPを保存できませんでした。もう一度お試しください。</p>}
      {!outputError && preparedTable && <ComparisonTableImagePreview key={previewRange}
        {...preparedTable.frameProps} output={preparedTable.output} page onLayoutReady={onTableReady} onLayoutError={onTableError} />}
      {!outputError && preparedChart && <ChartFrameImagePreview {...preparedChart.frameProps} output={preparedChart.output} page />}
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
      <GraphExportEditor key={draftId} document={draft?.document ?? SAMPLE} returnView={draft?.returnView} />
    </>}
  </PageLayout>
}
