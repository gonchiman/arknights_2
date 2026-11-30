import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react'
import { getChartImageSavePicker } from '../lib/chartImageDestination'
import { withChartImageAspect } from '../lib/chartImageFilename'
import { ChartImageSaveDialog, type ChartImageAspectSettings } from './ChartImageSaveDialog'
import { ComparisonTableImagePreview } from './ComparisonTableImageFrame'
import { prepareComparisonTableImage, savePreparedTableImage, type ComparisonTableImageSnapshot } from './prepareComparisonTableImage'

export type { ComparisonTableImageSnapshot } from './prepareComparisonTableImage'
const IMAGE_ASPECT_PRESETS = ['16:9', '4:3', '1:1', '2:1', '9:16'] as const

export function ComparisonTableImageDialog({ snapshot, onClose, options, selectionError, fixedOutputWidth = snapshot.defaultOutput?.width, helpMode = 'popover', parentLocation }: {
  parentLocation?: readonly string[]
  snapshot: ComparisonTableImageSnapshot
  onClose: () => void
  options?: (saving: boolean) => ReactNode
  selectionError?: string
  fixedOutputWidth?: number
  helpMode?: 'inline' | 'popover' | 'none'
}) {
  const [aspect, setAspect] = useState<ChartImageAspectSettings>(snapshot.defaultOutput?.aspect ?? { preset: 'auto', width: '16', height: '9' })
  const [fixOutputWidth, setFixOutputWidth] = useState(snapshot.defaultOutput !== undefined)
  const [readyLayout, setReadyLayout] = useState<{
    snapshot: ComparisonTableImageSnapshot; key: string
  } | null>(null)
  const [saving, setSaving] = useState(false)
  const [saveFailure, setSaveFailure] = useState<{
    snapshot: ComparisonTableImageSnapshot; message: true | string
  } | null>(null)
  const saveInProgress = useRef(false)
  const outputWidth = fixOutputWidth ? fixedOutputWidth : undefined
  const prepared = useMemo(() => prepareComparisonTableImage(snapshot, aspect, outputWidth), [snapshot, aspect, outputWidth])
  const { frameProps, output, aspectRatio, aspectError, filename } = prepared
  const layoutKey = `${outputWidth ?? 'auto'}:${aspectRatio ?? 'auto'}`
  const showPreview = !aspectError && !selectionError
  const layoutReady = showPreview && readyLayout?.snapshot === snapshot && readyLayout.key === layoutKey
  const onLayoutReady = useCallback(() => {
    setReadyLayout(previous => previous?.snapshot === snapshot && previous.key === layoutKey
      ? previous : { snapshot, key: layoutKey })
  }, [snapshot, layoutKey])
  const onLayoutError = useCallback(() => setReadyLayout(null), [])
  const saveError = saveFailure?.snapshot === snapshot ? saveFailure.message : false
  const picker = getChartImageSavePicker()

  async function saveImage(selectedFilename: string, chooseLocation: boolean) {
    if (!layoutReady || saveInProgress.current) return
    saveInProgress.current = true
    setSaving(true)
    setSaveFailure(null)
    try {
      if (await savePreparedTableImage(prepared, selectedFilename, chooseLocation ? picker : undefined)) onClose()
    } catch (cause) {
      setSaveFailure({ snapshot, message: cause instanceof Error ? cause.message : true })
    } finally {
      saveInProgress.current = false
      setSaving(false)
    }
  }

  return <ChartImageSaveDialog
    parentLocation={parentLocation}
    initialFilename={filename}
    getDefaultFilename={ratio => withChartImageAspect(filename, ratio)}
    aspect={aspect}
    aspectPresets={IMAGE_ASPECT_PRESETS}
    aspectError={aspectError}
    onAspectChange={next => { setAspect(next); setSaveFailure(null) }}
    canChooseLocation={Boolean(picker)}
    saving={saving}
    saveDisabled={!layoutReady}
    error={selectionError ?? (saveError === true)}
    options={<>
      {fixedOutputWidth !== undefined && <label>
        <input type="checkbox" checked={fixOutputWidth} disabled={saving} onChange={event => {
          setFixOutputWidth(event.target.checked)
          setSaveFailure(null)
        }} />
        出力幅を{fixedOutputWidth.toLocaleString('ja-JP')} pxに固定
      </label>}
      {options?.(saving)}
      {!selectionError && typeof saveError === 'string' && <p className="chart-image-save-error" role="alert">{saveError}</p>}
    </>}
    helpMode={helpMode}
    onClose={onClose}
    onSave={selectedFilename => { void saveImage(selectedFilename, true) }}
    additionalSaveAction={picker ? {
      label: 'ダウンロード',
      onSave: selectedFilename => { void saveImage(selectedFilename, false) },
    } : undefined}
    preview={showPreview && <ComparisonTableImagePreview key={layoutKey} {...frameProps} output={output}
      onLayoutReady={onLayoutReady} onLayoutError={onLayoutError} />}
  />
}
