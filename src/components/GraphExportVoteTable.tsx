import type { ReactNode } from 'react'
import { VOTE_PAGE_SIZE } from '../lib/damageThreeVoteList'
import type { GraphExportTableDocument, VoteReturnView } from '../lib/graphExportDraft'
import type { ChartImageAspectSettings } from './ChartImageSaveDialog'
import { OperatorVotesTable } from './DamageThreeOperatorVoteTables'
import { VoteTable } from './DamageThreeVoteTable'
import { OperatorListTable, OverallVoteTable } from './PhysicalArtsVoteTables'
import { prepareComparisonTableImage } from './prepareComparisonTableImage'

interface TableExportRange {
  id: string
  label: string
}

export const VOTE_EXPORT_WIDTH = 1920
export const VOTE_EXPORT_HEIGHT = 1080
export const VOTE_EXPORT_ASPECT = { preset: '16:9', width: '16', height: '9' } as const satisfies ChartImageAspectSettings

function pageLabel(page: number, count: number) {
  const start = page * VOTE_PAGE_SIZE
  return `${start + 1}–${Math.min(start + VOTE_PAGE_SIZE, count)}行目 / 全${count}行`
}

export function getTableExportRanges({ table }: GraphExportTableDocument): readonly TableExportRange[] {
  if (table.view !== 'operator-list' && table.view !== 'skill-list') return []
  const count = table.rows.length
  if (count <= VOTE_PAGE_SIZE) return []
  return Array.from({ length: Math.ceil(count / VOTE_PAGE_SIZE) }, (_, page) => ({
    id: String(page), label: pageLabel(page, count),
  }))
}

export function initialTableExportRange({ table }: GraphExportTableDocument, returnView?: VoteReturnView): string {
  if (table.view !== 'operator-list' && table.view !== 'skill-list') return '0'
  const page = table.view === 'skill-list' ? table.page : returnView?.tab === 'operators' ? returnView.page : 0
  return String(Math.max(0, Math.min(page, Math.ceil(table.rows.length / VOTE_PAGE_SIZE) - 1)))
}

export function prepareVoteTableImage(document: GraphExportTableDocument, range: string) {
  const { table, title } = document
  const page = Number(range)
  let content: ReactNode
  let scope: string | undefined
  let validRange = range === '0'
  switch (table.view) {
    case 'overall':
      content = <OverallVoteTable votes={table.votes} />
      break
    case 'operator-detail':
      content = <OperatorVotesTable operator={table.operator} unit={table.unit} />
      break
    default: {
      const count = table.rows.length
      const start = page * VOTE_PAGE_SIZE
      const end = start + VOTE_PAGE_SIZE
      validRange = Number.isSafeInteger(page) && page >= 0 && String(page) === range && start < count
      if (validRange) {
        content = table.view === 'operator-list'
          ? <OperatorListTable rows={table.rows.slice(start, end)} unit={table.unit} />
          : <VoteTable rows={table.rows.slice(start, end)} group="skill" title="スキル別の得票" unit={table.unit} />
        if (table.view === 'skill-list' || count > VOTE_PAGE_SIZE) scope = pageLabel(page, count)
      }
      break
    }
  }
  const prepared = prepareComparisonTableImage({
    title, table: content,
    conditions: scope ? [scope, ...document.conditions] : document.conditions,
    filenameConditions: document.filenameConditions && (scope ? [scope, ...document.filenameConditions] : document.filenameConditions),
  }, VOTE_EXPORT_ASPECT, VOTE_EXPORT_WIDTH)
  return validRange ? prepared : { ...prepared, aspectError: '指定した出力範囲がありません。' }
}
