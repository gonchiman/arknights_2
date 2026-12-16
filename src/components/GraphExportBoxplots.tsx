import { useId, useMemo, useState } from 'react'
import type { GraphExportNormalEliteBoxplotDocument } from '../lib/graphExportDraft'
import { normalEliteBoxCounts, normalEliteBoxplotDocuments } from '../lib/normalEliteBoxplot'
import { NORMAL_ELITE_METRICS } from '../lib/normalEliteStats'
import type { DamageCalculatorThreeAttributeChartImageSnapshot } from './DamageCalculatorThreeAttributeChartImageDialog'
import { VOTE_EXPORT_WIDTH } from './GraphExportVoteTable'
import { NormalEliteBoxplot, NormalEliteBoxplotLegend } from './NormalEliteBoxplot'

function boxplotImage(document: GraphExportNormalEliteBoxplotDocument) {
  const { title, series, selection: { metric, range, unit }, conditions, footerConditions = [] } = document
  const { label, axisLabel } = NORMAL_ELITE_METRICS.find(item => item.key === metric)!
  const counts = series.map(row => [row.label, ...normalEliteBoxCounts(row, unit, range)].join('　'))
  const image: DamageCalculatorThreeAttributeChartImageSnapshot = {
    title, conditions, filenameParts: [...conditions, ...footerConditions],
    footerNote: [counts.join('　　　'), footerConditions.join('・')].filter(Boolean).join('\n'),
    className: 'graph-export-normal-elite-image',
    outputWidth: VOTE_EXPORT_WIDTH, naturalChartHeight: 360, axisTitle: axisLabel,
    legend: <NormalEliteBoxplotLegend range={range} imageMode />,
    chart: ({ width, height }) => <NormalEliteBoxplot metric={metric} series={series} range={range}
      width={width} height={height} title={title} imageMode />,
  }
  return { key: metric, label, image }
}

export function useBoxplotExport(document: GraphExportNormalEliteBoxplotDocument | null) {
  const images = useMemo(() => document ? normalEliteBoxplotDocuments(document).map(boxplotImage) : [], [document])
  const originalIndex = images.findIndex(item => item.key === document?.selection.metric)
  // A null page keeps the original single-image selection, including older drafts.
  const [page, setPage] = useState<number | null>(null)
  const original = images[originalIndex]
  const preview = images[page ?? originalIndex]
  return { images, original, originalIndex, preview, page, setPage }
}

interface BoxplotControlsProps {
  plots: ReturnType<typeof useBoxplotExport>
  disabled: boolean
}

export function BoxplotOutputTarget({ plots, disabled, folderAvailable, onChange }: BoxplotControlsProps & {
  folderAvailable: boolean
  onChange: () => void
}) {
  const name = useId()
  const { images, original, originalIndex, page, setPage } = plots
  if (images.length < 2) return null
  function select(next: number | null) {
    setPage(next)
    onChange()
  }
  return <div className="graph-export-boxplot-target" role="radiogroup" aria-label="出力対象">
    <span>出力対象</span>
    <label><input type="radio" name={name} checked={page === null} disabled={disabled}
      onChange={() => select(null)} />{original.label}のみ</label>
    <label><input type="radio" name={name} checked={page !== null} disabled={disabled || !folderAvailable}
      onChange={() => select(originalIndex)} />全{images.length}項目{!folderAvailable && '（フォルダー保存非対応）'}</label>
  </div>
}

export function BoxplotPreviewPicker({ plots, disabled }: BoxplotControlsProps) {
  const { images, page, setPage } = plots
  if (page === null) return null
  return <div className="graph-export-options graph-export-boxplot-preview">
    <button className="button secondary" type="button" aria-label="前の画像" disabled={disabled || page === 0}
      onClick={() => setPage(page - 1)}>‹</button>
    <select aria-label="プレビューするステータス" value={page} disabled={disabled}
      onChange={event => setPage(Number(event.target.value))}>
      {images.map(({ key, label }, index) => <option key={key} value={index}>{label}</option>)}
    </select>
    <span aria-live="polite">{page + 1} / {images.length}</span>
    <button className="button secondary" type="button" aria-label="次の画像" disabled={disabled || page === images.length - 1}
      onClick={() => setPage(page + 1)}>›</button>
  </div>
}
