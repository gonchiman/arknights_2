import { useState } from 'react'
import {
  downloadChartFile, getChartImageSavePicker, selectChartArchiveDestination, selectChartImageDestination,
  type ChartImageFileDestination, type ChartImageSavePicker,
} from '../lib/chartImageDestination'
import {
  getChartDirectorySavePicker, selectChartDirectoryDestination,
  type ChartDirectorySavePicker, type ChartDirectoryWriter,
} from '../lib/chartDirectoryDestination'
import { getChartImageLayout } from '../lib/chartImageLayout'
import { createStoredZipArchive } from '../lib/pngZipArchive'
import type { ChartImageRasterOutput } from '../lib/chartImageRasterSize'
import { ChartImageFrame, type ChartImageFrameProps } from './ChartImageFrame'
import { saveComparisonChartImage } from './saveComparisonChartImage'

export interface ChartImageBatchOutput {
  key: string
  filename: string
  frame: ChartImageFrameProps
  /** Optional exact raster size; existing callers retain automatic scaling. */
  output?: ChartImageRasterOutput
}

interface BatchSaveState {
  saving: boolean
  error: boolean | string
  progress: string
  folderProgress: { completed: number; total: number } | null
}

export interface BatchSaveOptions<Output extends { filename: string } = ChartImageBatchOutput> {
  outputs: readonly Output[]
  archive: boolean
  folderExport: boolean
  invalid: boolean
  onClose: () => void
}

interface FolderExportSession {
  destination: ChartDirectoryWriter
  files: { name: string; blob: Blob }[]
  nextIndex: number
}

const initialState = (): BatchSaveState => ({ saving: false, error: false, progress: '', folderProgress: null })

/** Keep the save transaction independent of rerenders and of the selected preview. */
export function createChartImageBatchSaveController<Output extends { filename: string } = ChartImageBatchOutput>({ generate: defaultGenerate, onState,
  download = downloadChartFile,
}: {
  generate: (output: Output) => Promise<Blob>
  onState: (state: BatchSaveState) => void
  download?: typeof downloadChartFile
}) {
  let state = initialState()
  let busy = false
  let session: FolderExportSession | null = null
  const update = (patch: Partial<BatchSaveState>) => { state = { ...state, ...patch }; onState(state) }
  function reset() {
    session = null
    update({ error: false, progress: '', folderProgress: null })
  }
  async function save(options: BatchSaveOptions<Output> & {
    picker?: ChartImageSavePicker
    directoryPicker?: ChartDirectorySavePicker
    directoryWriter?: ChartDirectoryWriter
    generate?: (output: Output) => Promise<Blob>
  }, filename: string, saveLocation: boolean | ChartImageFileDestination, chooseNewFolder = false) {
    const { outputs, archive, folderExport, invalid, onClose, picker, directoryPicker, generate = defaultGenerate } = options
    if (invalid || !outputs.length || (folderExport && !options.directoryWriter && !directoryPicker) || busy) return
    async function generateFiles() {
      const files: { name: string; blob: Blob }[] = []
      for (const [index, output] of outputs.entries()) {
        update({ progress: `PNG ${index + 1}/${outputs.length}を作成中…` })
        files.push({ name: output.filename, blob: await generate(output) })
      }
      return files
    }
    busy = true
    update({ saving: true, error: false, progress: '' })
    try {
      if (folderExport) {
        let current = chooseNewFolder ? null : session
        if (!current) {
          const destination = options.directoryWriter ?? await selectChartDirectoryDestination(directoryPicker)
          if (destination.type === 'cancelled') return
          // A cancelled reselection must leave the previous unfinished session available.
          reset()
          const files = await generateFiles()
          current = { destination, files, nextIndex: 0 }
          session = current
          update({ folderProgress: { completed: 0, total: files.length } })
        }
        // The calling page may have renewed write permission before a retry.
        const writer = options.directoryWriter ?? current.destination
        while (current.nextIndex < current.files.length) {
          update({ progress: `PNG ${current.nextIndex + 1}/${current.files.length}を保存中…` })
          const file = current.files[current.nextIndex]
          await writer.write(file.name, file.blob)
          current.nextIndex += 1
          update({ folderProgress: { completed: current.nextIndex, total: current.files.length } })
        }
        reset()
      } else {
        const selectDestination = archive ? selectChartArchiveDestination : selectChartImageDestination
        const target = typeof saveLocation === 'boolean' ? (saveLocation ? picker : undefined) : saveLocation
        const destination = await selectDestination(filename, target)
        if (destination.type === 'cancelled') return
        if (archive) {
          const files = await generateFiles()
          update({ progress: 'ZIPを作成中…' })
          const blob = await createStoredZipArchive(files)
          if (destination.type === 'file') await destination.write(blob)
          else download(blob, /\.zip$/i.test(filename) ? filename : `${filename}.zip`)
        } else {
          const blob = await generate({ ...outputs[0], filename })
          if (destination.type === 'file') await destination.write(blob)
          else download(blob, /\.png$/i.test(filename) ? filename : `${filename}.png`)
        }
      }
      onClose()
    } catch {
      update({ error: folderExport
        ? `フォルダへの保存に失敗しました（${session?.nextIndex ?? 0}/${outputs.length}枚保存済み）。`
        : true })
    } finally {
      busy = false
      update({ saving: false, progress: '' })
    }
  }
  return { reset, save }
}

export async function generateChartImageBatchPng(output: ChartImageBatchOutput): Promise<Blob> {
  let result: Blob | null = null
  await saveComparisonChartImage({
    chart: <ChartImageFrame {...output.frame} />, filename: output.filename,
    width: getChartImageLayout(output.frame).width, output: output.output,
    writeBlob: async blob => { result = blob },
  })
  if (!result) throw new Error('グラフのPNG画像を作成できませんでした。')
  return result
}

/** The caller resets only when effective export settings change, never on preview changes. */
export function useImageBatchSave<Output extends { filename: string }>(options: BatchSaveOptions<Output>, generate: (output: Output) => Promise<Blob>) {
  const [state, setState] = useState<BatchSaveState>(initialState)
  const [controller] = useState(() => createChartImageBatchSaveController({ generate, onState: setState }))
  const picker = getChartImageSavePicker()
  const directoryPicker = getChartDirectorySavePicker()
  return {
    ...state, picker, directoryPicker,
    reset: controller.reset,
    saveFolder: (directoryWriter: ChartDirectoryWriter) =>
      controller.save({ ...options, folderExport: true, archive: false, directoryWriter, generate }, '', true),
    save: (filename: string, saveLocation: boolean | ChartImageFileDestination, chooseNewFolder = false) =>
      controller.save({ ...options, picker, directoryPicker, generate }, filename, saveLocation, chooseNewFolder),
  }
}

export function useChartImageBatchSave(options: BatchSaveOptions<ChartImageBatchOutput>) {
  return useImageBatchSave(options, generateChartImageBatchPng)
}
