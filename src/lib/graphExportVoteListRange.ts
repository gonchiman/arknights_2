import { VOTE_PAGE_SIZE } from './damageThreeVoteList.ts'
import type { GraphExportTableDocument, VoteReturnView } from './graphExportDraft.ts'

export type GraphExportVoteList = Extract<GraphExportTableDocument['table'], { view: 'operator-list' | 'skill-list' }>

export interface GraphExportVoteListRange {
  id: string
  label: string
  rowIndices: readonly number[]
}

export const VOTE_LIST_CHART_PAGE_SIZE = 5

export function voteListPageLabel(start: number, end: number, rowCount: number) {
  const first = start + 1
  const positions = first === end ? String(first) : `${first}–${end}`
  return `${positions}行目 / 全${rowCount}行`
}

export function getVoteListChartRanges(rowCount: number): GraphExportVoteListRange[] {
  return Array.from({ length: Math.ceil(rowCount / VOTE_LIST_CHART_PAGE_SIZE) }, (_, page) => {
    const start = page * VOTE_LIST_CHART_PAGE_SIZE
    const end = Math.min(start + VOTE_LIST_CHART_PAGE_SIZE, rowCount)
    return {
      id: String(page),
      label: voteListPageLabel(start, end, rowCount),
      rowIndices: Array.from({ length: end - start }, (_, index) => start + index),
    }
  })
}

export function initialVoteListSelectionPage(table: GraphExportVoteList, returnView?: VoteReturnView) {
  const page = table.view === 'skill-list' ? table.page : returnView?.tab === 'operators' ? returnView.page : 0
  return Math.max(0, Math.min(page, Math.ceil(table.rows.length / VOTE_PAGE_SIZE) - 1))
}

export function initialVoteListChartRange(table: GraphExportVoteList, returnView?: VoteReturnView) {
  const firstSourceRow = initialVoteListSelectionPage(table, returnView) * VOTE_PAGE_SIZE
  return String(Math.floor(firstSourceRow / VOTE_LIST_CHART_PAGE_SIZE))
}

export function getSelectedVoteListChartRange(rowCount: number, selection: readonly number[]): GraphExportVoteListRange | null {
  const rowIndices = [...new Set(selection)].sort((a, b) => a - b)
  if (rowIndices.length === 0 || rowIndices.length > VOTE_LIST_CHART_PAGE_SIZE ||
    rowIndices.some(index => !Number.isSafeInteger(index) || index < 0 || index >= rowCount)) return null
  const positions = rowIndices.map(index => index + 1).join('、')
  return { id: 'selected', rowIndices, label: `${positions}行目 / 全${rowCount}行` }
}
