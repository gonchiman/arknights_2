import { createContext, useContext, useEffect, useRef, useState, type ReactElement, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { downloadChartFile, getChartImageSavePicker, selectChartImageDestination } from '../lib/chartImageDestination'
import { createChartImageFilename, withChartImageAspect } from '../lib/chartImageFilename'
import { getChartImageRasterSize } from '../lib/chartImageRasterSize'
import { parseTableImageAspect } from '../lib/tableImageAspect'
import type { MapSummary } from '../types/map'
import { ChartImageHeading } from './ChartImageFrame'
import { ChartImageSaveDialog, type ChartImageAspectSettings } from './ChartImageSaveDialog'
import { OutputImageSaveButton } from './OutputImageSaveButton'
import { TdDeploymentContext, useTdDeployment } from './TdDeploymentContext'
import './TdMapImage.css'

export const TdMapSaveButtonTarget = createContext<HTMLSpanElement | null>(null)

interface MapSnapshot {
  filename: string
  image: ReactElement
}

async function fitMapImage(blob: Blob, aspectRatio?: number): Promise<Blob> {
  if (aspectRatio === undefined) return blob
  const image = await createImageBitmap(blob)
  try {
    const size = getChartImageRasterSize(image, { width: 1920, aspectRatio })
    const canvas = document.createElement('canvas')
    canvas.width = size.width
    canvas.height = size.height
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Unable to create map image canvas')
    const scale = Math.min(size.width / image.width, size.height / image.height)
    const width = image.width * scale
    const height = image.height * scale
    context.fillStyle = '#fff'
    context.fillRect(0, 0, size.width, size.height)
    context.drawImage(image, (size.width - width) / 2, (size.height - height) / 2, width, height)
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(result => result ? resolve(result) : reject(new Error('Unable to encode map PNG')), 'image/png')
    })
  } finally {
    image.close()
  }
}

function MapImageDialog({ snapshot, onClose, parentLocation, allowAspect }: {
  snapshot: MapSnapshot; onClose: () => void; parentLocation?: readonly string[]; allowAspect: boolean
}) {
  const [aspect, setAspect] = useState<ChartImageAspectSettings | undefined>(allowAspect
    ? { preset: '16:9', width: '16', height: '9' } : undefined)
  const [prepared, setPrepared] = useState<{ blob: Blob; url: string; key: string } | null>(null)
  const [error, setError] = useState<string | false>(false)
  const [saving, setSaving] = useState(false)
  const writing = useRef(false)
  const picker = getChartImageSavePicker()
  const parsed = aspect && aspect.preset !== 'auto' ? parseTableImageAspect(aspect.width, aspect.height) : null
  const aspectError = aspect && aspect.preset !== 'auto' && !parsed
    ? '幅と高さは1〜100の整数、縦横比は1:10〜10:1で指定してください。' : undefined
  const aspectRatio = parsed ? parsed.width / parsed.height : undefined
  const previewKey = aspect ? `${aspect.preset}:${aspect.width}:${aspect.height}` : 'natural'
  const preview = !aspectError && prepared?.key === previewKey ? prepared : null

  useEffect(() => {
    if (aspectError) return
    let closed = false
    let previewUrl: string | undefined
    async function prepare() {
      try {
        const { saveComparisonChartImage } = await import('./saveComparisonChartImage')
        if (closed) return
        await saveComparisonChartImage({
          chart: snapshot.image, filename: snapshot.filename, width: 640, output: { width: 1920 },
          writeBlob: async blob => {
            if (closed) return
            const fitted = await fitMapImage(blob, aspectRatio)
            if (closed) return
            previewUrl = URL.createObjectURL(fitted)
            setPrepared({ blob: fitted, url: previewUrl, key: previewKey })
          },
        })
      } catch {
        if (!closed) setError('マップ画像を作成できませんでした。閉じてもう一度お試しください。')
      }
    }
    void prepare()
    return () => {
      closed = true
      if (previewUrl) URL.revokeObjectURL(previewUrl)
    }
  }, [snapshot, aspectError, aspectRatio, previewKey])

  async function save(filename: string, chooseLocation: boolean) {
    if (!preview || writing.current) return
    writing.current = true
    setSaving(true)
    setError(false)
    try {
      const destination = await selectChartImageDestination(filename, chooseLocation ? picker : undefined)
      if (destination.type === 'cancelled') return
      if (destination.type === 'file') await destination.write(preview.blob)
      else downloadChartFile(preview.blob, /\.png$/i.test(filename) ? filename : `${filename}.png`)
      onClose()
    } catch {
      setError('画像を保存できませんでした。保存先を確認して、もう一度お試しください。')
    } finally {
      writing.current = false
      setSaving(false)
    }
  }
  return <ChartImageSaveDialog initialFilename={snapshot.filename} helpMode="none" parentLocation={parentLocation}
    getDefaultFilename={allowAspect ? ratio => withChartImageAspect(snapshot.filename, ratio) : undefined}
    aspect={aspect} aspectError={aspectError} aspectPresets={['16:9', '4:3', '1:1', '2:1', '9:16']}
    onAspectChange={aspect ? next => { setAspect(next); setError(false) } : undefined}
    canChooseLocation={Boolean(picker)} saving={saving} error={error} saveDisabled={!preview}
    progress={!preview && !error && !aspectError ? 'マップ画像を作成中…' : undefined}
    preview={preview && <img className="td-map-image-preview" src={preview.url} alt="保存するマップ画像" />}
    onClose={() => { if (!writing.current) onClose() }} onSave={filename => void save(filename, true)}
    additionalSaveAction={picker ? { label: 'ダウンロード', onSave: filename => void save(filename, false) } : undefined} />
}

export function TdMapImage({ map, filenameParts, caption, imageDetails, onOpen, children, parentLocation, allowAspect = false }: {
  map: MapSummary
  filenameParts: string[]
  caption?: string
  imageDetails?: ReactNode
  onOpen?: () => void
  children: ReactNode
  parentLocation?: readonly string[]
  allowAspect?: boolean
}) {
  const buttonTarget = useContext(TdMapSaveButtonTarget)
  const deployment = useTdDeployment()
  const [snapshot, setSnapshot] = useState<MapSnapshot | null>(null)
  function open() {
    onOpen?.()
    setSnapshot({
      filename: createChartImageFilename(map.code, [map.name, ...filenameParts,
        ...(deployment?.placements.length ? [`味方${deployment.placements.length}人配置`] : [])]),
      image: <figure className="td-map-image">
        <ChartImageHeading title={`${map.code} ${map.name}`} conditions={caption} />
        <TdDeploymentContext.Provider value={deployment && { placements: deployment.placements, editing: false, facing: false, selectedOperator: null, targeting: null }}>
          {children}
        </TdDeploymentContext.Provider>
        {imageDetails}
      </figure>,
    })
  }
  return <>
    {buttonTarget && createPortal(
      <OutputImageSaveButton onClick={open} />,
      buttonTarget,
    )}
    {children}
    {snapshot && <MapImageDialog snapshot={snapshot} onClose={() => setSnapshot(null)} parentLocation={parentLocation} allowAspect={allowAspect} />}
  </>
}
