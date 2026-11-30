import type { CSSProperties, ReactNode } from 'react'
import { CHART_IMAGE_MAX_SIDE } from '../lib/chartImageRasterSize'
import { VOTE_PAGE_SIZE } from '../lib/damageThreeVoteList'
import type { GraphExportTableDocument } from '../lib/graphExportDraft'
import type { ChartImageAspectSettings } from './ChartImageSaveDialog'
import { OperatorVotesTable } from './DamageThreeOperatorVoteTables'
import { VoteTable } from './DamageThreeVoteTable'
import { OperatorListTable, OverallVoteTable } from './PhysicalArtsVoteTables'
import { prepareComparisonTableImage } from './prepareComparisonTableImage'
import './GraphExportVoteTable.css'

export { savePreparedTableImage } from './prepareComparisonTableImage'

interface TableExportRange {
  id: string
  label: string
  defaultAspect: '16:9' | 'auto'
  disabled?: boolean
}

const COMPACT_ROW_HEIGHT = 20
const compactStyle = { '--vote-image-row-height': `${COMPACT_ROW_HEIGHT}px` } as CSSProperties

function pageLabel(page: number, count: number) {
  const start = page * VOTE_PAGE_SIZE
  return `${start + 1}–${Math.min(start + VOTE_PAGE_SIZE, count)}行目 / 全${count}行`
}

// Headers, footers and wrapped rows are included in the frame's final measurement.
function compactRowsExceedLimit(count: number) {
  return count * COMPACT_ROW_HEIGHT * 2 > CHART_IMAGE_MAX_SIDE
}

export function getTableExportRanges({ table }: GraphExportTableDocument): readonly TableExportRange[] {
  if (table.view !== 'operator-list' && table.view !== 'skill-list') return []
  const count = table.rows.length
  if (count <= VOTE_PAGE_SIZE) return []
  const disabled = compactRowsExceedLimit(count)
  return [
    { id: 'all', label: `全${count}行${disabled ? '（画像サイズの上限超過）' : ''}`, defaultAspect: 'auto', disabled },
    ...Array.from({ length: Math.ceil(count / VOTE_PAGE_SIZE) }, (_, page) => ({
      id: String(page), label: pageLabel(page, count), defaultAspect: '16:9' as const,
    })),
  ]
}

export function initialTableExportRange({ table }: GraphExportTableDocument): string {
  if (table.view === 'skill-list') return String(Math.max(0, Math.min(table.page, Math.ceil(table.rows.length / VOTE_PAGE_SIZE) - 1)))
  if (table.view === 'operator-list' && compactRowsExceedLimit(table.rows.length)) return '0'
  return 'all'
}

export function prepareVoteTableImage(document: GraphExportTableDocument, range: string, aspect: ChartImageAspectSettings, fixedWidth: boolean) {
  const { table, title } = document
  let content: ReactNode
  let scope: string | undefined
  let rangeError: string | undefined
  switch (table.view) {
    case 'overall':
      content = <OverallVoteTable votes={table.votes} />
      break
    case 'operator-detail':
      content = <OperatorVotesTable operator={table.operator} unit={table.unit} />
      break
    default: {
      const count = table.rows.length
      const all = range === 'all'
      const page = all ? 0 : Number(range)
      const start = page * VOTE_PAGE_SIZE
      const end = all ? count : start + VOTE_PAGE_SIZE
      if (!all && (!Number.isSafeInteger(page) || page < 0 || start >= count)) {
        rangeError = '指定した出力範囲がありません。'
      } else if (all && compactRowsExceedLimit(count)) {
        rangeError = '全行の高さが画像サイズの上限を超えています。出力範囲を変更してください。'
      }
      if (!rangeError) {
        content = table.view === 'operator-list'
          ? <OperatorListTable rows={table.rows.slice(start, end)} unit={table.unit} />
          : <VoteTable rows={table.rows.slice(start, end)} group="skill" title="スキル別の得票" unit={table.unit} />
        if (all && count > VOTE_PAGE_SIZE) {
          content = <div className="physical-arts-vote-image-compact" style={compactStyle}>{content}</div>
          scope = `全${count}行`
        } else if (!all) {
          scope = pageLabel(page, count)
        }
      }
      break
    }
  }
  const prepared = prepareComparisonTableImage({
    title, table: content,
    conditions: scope ? [scope, ...document.conditions] : document.conditions,
    filenameConditions: document.filenameConditions && (scope ? [scope, ...document.filenameConditions] : document.filenameConditions),
  }, aspect, fixedWidth ? 1920 : undefined)
  return rangeError ? { ...prepared, aspectError: rangeError } : prepared
}
