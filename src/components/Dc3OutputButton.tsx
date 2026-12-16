import { useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { openGraphExport, type GraphExportTableImageSource } from '../lib/graphExportDraft'
import type { CoverageBarRow } from './CoverageStackedBars'
import { OpenImageOutputButton } from './OutputImageSaveButton'

type Props = {
  title: string
  conditions: readonly string[]
  disabled?: boolean
} & (
  | { target: RefObject<HTMLElement | null>; chart?: never; groupSize?: never }
  | { chart: readonly CoverageBarRow[]; groupSize?: number; target?: never }
)

function cellLabel(cell: HTMLTableCellElement) {
  if (!cell.childElementCount) return cell.textContent.trim()
  const copy = cell.cloneNode(true) as HTMLTableCellElement
  copy.querySelectorAll('[aria-hidden="true"], .visually-hidden, [hidden], [data-dc3-skip]').forEach(node => node.remove())
  copy.querySelectorAll('br').forEach(node => node.replaceWith(' '))
  return copy.textContent.replace(/\s+/g, ' ').trim()
}

// Snapshot the rendered order and precision, including columns beyond the horizontal viewport.
export function dc3TableSnapshot(target: HTMLElement | null): GraphExportTableImageSource {
  const table = target instanceof HTMLTableElement ? target : target?.querySelector('table')
  const header = table?.tHead?.rows[0]
  if (!table || !header) throw new Error('出力する表がありません。')
  const indices = Array.from(header.cells).filter(cell => !cell.hasAttribute('data-dc3-skip'))
    .map(cell => cell.cellIndex)
  const rows = Array.from(table.tBodies).flatMap(body => Array.from(body.rows)
    .filter(row => !row.hidden && !row.hasAttribute('data-dc3-skip'))
    .map(row => indices.map(index => cellLabel(row.cells[index]))))
  if (!rows.length || !indices.length) throw new Error('出力する行がありません。')
  const columns = indices.map((index, pos) => ({
    label: cellLabel(header.cells[index]),
    numeric: rows.every(row => /^(?:[−+-]?[\d,]+(?:\.\d+)?[％%＊]?|—|－)$/.test(row[pos])),
  }))
  return { columns, rows }
}

export function Dc3OutputButton({ title, conditions, target, chart, groupSize, disabled }: Props) {
  const trigger = useRef<HTMLButtonElement>(null)
  const position = useRef<number | null>(null)
  const [error, setError] = useState(false)
  // React Activity reattaches effects when returning from the export page.
  useLayoutEffect(() => {
    if (position.current === null) return
    const frame = requestAnimationFrame(() => {
      trigger.current?.focus({ preventScroll: true })
      window.scrollTo({ top: position.current ?? 0, behavior: 'instant' })
      position.current = null
    })
    return () => cancelAnimationFrame(frame)
  }, [])

  function open() {
    try {
      setError(false)
      position.current = window.scrollY
      openGraphExport({
        document: chart ? {
          kind: 'dc3-coverage', title, conditions, groupSize,
          rows: chart.map(({ label, unit, countUnit, total, buckets }) => ({ label, unit, countUnit, total, buckets })),
        } : { kind: 'dc3-table', title, conditions, table: dc3TableSnapshot(target.current) },
        returnView: { tab: 'dc3', hash: window.location.hash },
      })
    } catch {
      position.current = null
      setError(true)
    }
  }
  if (disabled || chart?.length === 0) return null
  return <>
    {error && <span role="alert">出力データを引き継げませんでした。</span>}
    <OpenImageOutputButton ref={trigger} label={chart ? 'グラフ出力へ' : '表の画像出力へ'} onClick={open} />
  </>
}
