import { useId, useMemo, useState } from 'react'
import type { GraphExportConversionDocument, GraphExportDocument } from '../lib/graphExportDraft'
import { normalEliteBoxplotDocuments } from '../lib/normalEliteBoxplot'
import { conversionDocuments } from '../lib/normalEliteConversion'
import { boxplotImage } from './GraphExportBoxplots'
import { conversionChartImage, prepareConversionTableImage } from './GraphExportConversion'
import type { ConversionVisibility } from './NormalEliteConversionChart'

type FolderImage = { key: string; label: string } & (
  | { image: ReturnType<typeof conversionChartImage>; prepared?: never }
  | { prepared: ReturnType<typeof prepareConversionTableImage>; image?: never }
)

function conversionOutput(item: GraphExportConversionDocument, visibility?: ConversionVisibility): FolderImage {
  const { enemy, mode } = item.selection
  const key = Array.isArray(enemy) ? enemy.join('-') : enemy
  const label = item.conditions[2]
  return mode === 'chart'
    ? { key, label, image: conversionChartImage(item, visibility) }
    : { key, label, prepared: prepareConversionTableImage(item) }
}

export function folderImages(document: GraphExportDocument, visibility?: ConversionVisibility): FolderImage[] {
  if (document.kind === 'normal-elite-boxplot') return normalEliteBoxplotDocuments(document).map(boxplotImage)
  if (document.kind !== 'normal-elite-conversion') return []
  return conversionDocuments(document).map(item => conversionOutput(item, visibility))
}

export function useFolderExport(document: GraphExportDocument, visibility: ConversionVisibility) {
  const images = useMemo(() => folderImages(document, visibility), [document, visibility])
  const conversion = document.kind === 'normal-elite-conversion'
  const overlay = useMemo(() => conversion && Array.isArray(document.selection.enemy)
    ? conversionOutput(document, visibility) : null, [conversion, document, visibility])
  const originalKey = conversion ? document.selection.enemy
    : document.kind === 'normal-elite-boxplot' ? document.selection.metric : null
  const originalIndex = overlay ? 0 : images.findIndex(item => item.key === originalKey)
  // The preview can change during batch selection without changing the original single output.
  const [page, setPage] = useState<number | null>(null)
  const original = overlay ?? images[originalIndex]
  const preview = page === null ? original : images[page]
  return { images, original, originalIndex, preview, page, setPage, conversion, overlay }
}

interface FolderControlsProps {
  series: ReturnType<typeof useFolderExport>
  disabled: boolean
}

export function FolderOutputTarget({ series, disabled, folderAvailable, onChange }: FolderControlsProps & {
  folderAvailable: boolean
  onChange: () => void
}) {
  const name = useId()
  const { images, original, originalIndex, page, setPage } = series
  if (images.length < 2) return null
  function select(next: number | null) {
    setPage(next)
    onChange()
  }
  return <div className="graph-export-choices" role="radiogroup" aria-label="出力対象">
    <span>出力対象</span>
    <label><input type="radio" name={name} checked={page === null} disabled={disabled}
      onChange={() => select(null)} />{series.overlay ? '選択した条件を1枚にまとめる' : original.label + 'のみ'}</label>
    <label><input type="radio" name={name} checked={page !== null} disabled={disabled || !folderAvailable}
      onChange={() => select(originalIndex)} />全{images.length}{series.conversion ? '条件' : '項目'}{series.overlay && 'を個別に保存'}{!folderAvailable && '（フォルダー保存非対応）'}</label>
  </div>
}

export function FolderPreviewPicker({ series, disabled }: FolderControlsProps) {
  const { images, page, setPage } = series
  if (page === null) return null
  return <div className="graph-export-options graph-export-batch-preview">
    <button className="button secondary" type="button" aria-label="前の画像" disabled={disabled || page === 0}
      onClick={() => setPage(page - 1)}>‹</button>
    <select aria-label={series.conversion ? 'プレビューする敵の条件' : 'プレビューするステータス'} value={page} disabled={disabled}
      onChange={event => setPage(Number(event.target.value))}>
      {images.map(({ key, label }, index) => <option key={key} value={index}>{label}</option>)}
    </select>
    <span aria-live="polite">{page + 1} / {images.length}</span>
    <button className="button secondary" type="button" aria-label="次の画像" disabled={disabled || page === images.length - 1}
      onClick={() => setPage(page + 1)}>›</button>
  </div>
}
