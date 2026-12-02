import type { ReactNode } from 'react'
import { selectChartImageDestination, type ChartImageSaveTarget } from '../lib/chartImageDestination'
import { createChartImageFilename } from '../lib/chartImageFilename'
import { getChartImageRasterSize } from '../lib/chartImageRasterSize'
import { parseTableImageAspect } from '../lib/tableImageAspect'
import type { ChartImageAspectSettings } from './ChartImageSaveDialog'
import { ComparisonTableImageFrame } from './ComparisonTableImageFrame'
import { saveComparisonChartImage } from './saveComparisonChartImage'

export interface ComparisonTableImageSnapshot {
  title: string
  conditions: readonly string[]
  titleContent?: ReactNode
  footerContent?: ReactNode
  filenameConditions?: readonly string[]
  defaultOutput?: { width: number; aspect: ChartImageAspectSettings }
  table: ReactNode
}

export function prepareComparisonTableImage(snapshot: ComparisonTableImageSnapshot, aspect: ChartImageAspectSettings, outputWidth?: number) {
  const parsed = aspect.preset === 'auto' ? null : parseTableImageAspect(aspect.width, aspect.height)
  const aspectRatio = parsed ? parsed.width / parsed.height : undefined
  const initialWidth = outputWidth === undefined ? 720 : outputWidth / 2
  const output = outputWidth === undefined ? undefined : { width: outputWidth, aspectRatio }
  let aspectError: string | undefined
  if (aspect.preset !== 'auto' && !parsed) {
    aspectError = '幅と高さは1〜100の整数、縦横比は1:10〜10:1で指定してください。'
  } else if (output) {
    try {
      getChartImageRasterSize({ width: initialWidth, height: 1 }, output)
    } catch (cause) {
      aspectError = cause instanceof Error ? cause.message : '指定した画像の大きさで保存できません。'
    }
  }
  const filename = createChartImageFilename(snapshot.title, [
    ...(snapshot.filenameConditions ?? snapshot.conditions), ...(outputWidth === undefined ? [] : [`幅${outputWidth}px`]),
  ])
  const frameProps = { initialWidth, ariaLabel: snapshot.title, title: snapshot.titleContent ?? snapshot.title,
    footer: snapshot.footerContent ?? snapshot.conditions.join(' · '), aspectRatio, children: snapshot.table }
  return { frameProps, output, aspectRatio, aspectError, filename }
}

type PreparedTableImage = ReturnType<typeof prepareComparisonTableImage>

export async function savePreparedTableImage(prepared: PreparedTableImage, filename: string, target?: ChartImageSaveTarget): Promise<boolean> {
  if (prepared.aspectError) throw new Error(prepared.aspectError)
  const destination = await selectChartImageDestination(filename, target)
  if (destination.type === 'cancelled') return false
  await renderPreparedTableImage(prepared, filename, destination.type === 'file' ? destination.write : undefined)
  return true
}

export async function generatePreparedTableImagePng(prepared: PreparedTableImage, filename: string): Promise<Blob> {
  if (prepared.aspectError) throw new Error(prepared.aspectError)
  let png: Blob | undefined
  await renderPreparedTableImage(prepared, filename, async blob => { png = blob })
  if (!png) throw new Error('表のPNG画像を作成できませんでした。')
  return png
}

async function renderPreparedTableImage(prepared: PreparedTableImage, filename: string, writeBlob?: (blob: Blob) => Promise<void>) {
  await document.fonts.ready
  let measured: { width: number; height: number } | undefined
  let layoutError: unknown
  try {
    await saveComparisonChartImage({
      chart: <ComparisonTableImageFrame {...prepared.frameProps} exporting onLayout={size => {
        measured = size
        layoutError = undefined
      }} onLayoutError={cause => {
        measured = undefined
        layoutError = cause
      }} />,
      filename,
      width: prepared.frameProps.initialWidth,
      output: prepared.output,
      writeBlob,
      validateLayout: size => {
        if (measured?.width !== size.width || measured.height !== size.height) {
          throw layoutError ?? new Error('保存する表の大きさを確認できませんでした。')
        }
      },
    })
  } catch (cause) {
    // A rejected layout may hide the frame before the exporter can measure its surface.
    throw layoutError ?? cause
  }
}
