import type { ReactNode } from 'react'
import { VOTE_PAGE_SIZE } from '../lib/damageThreeVoteList'
import { formatEnemyLevelSelection } from '../lib/enemyLevelSelection'
import type { GraphExportOperatorVoteDocument, GraphExportTableDocument, VoteReturnView } from '../lib/graphExportDraft'
import type { ChartImageAspectSettings } from './ChartImageSaveDialog'
import { fractionalVoteNote, OperatorVotesTable } from './DamageThreeOperatorVoteTables'
import { VoteTable } from './DamageThreeVoteTable'
import { OperatorListTable, OverallVoteTable } from './PhysicalArtsVoteTables'
import { prepareComparisonTableImage } from './prepareComparisonTableImage'
import './GraphExportVoteTable.css'

interface TableExportRange {
  id: string
  label: string
}

export const VOTE_EXPORT_WIDTH = 1920
export const VOTE_EXPORT_HEIGHT = 1080
export const VOTE_EXPORT_ASPECT = { preset: '16:9', width: '16', height: '9' } as const satisfies ChartImageAspectSettings

export function pageLabel(page: number, count: number) {
  const start = page * VOTE_PAGE_SIZE
  return `${start + 1}–${Math.min(start + VOTE_PAGE_SIZE, count)}行目 / 全${count}行`
}

export function getTableExportRanges({ table }: GraphExportTableDocument): readonly TableExportRange[] {
  if (table.view !== 'operator-list' && table.view !== 'skill-list') return []
  return getTableRowRanges(table.rows.length)
}

export function getTableRowRanges(count: number): readonly TableExportRange[] {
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

export function getOverallVoteImageHeading({ title, conditions }: GraphExportTableDocument, enemyLevels?: VoteReturnView['enemyLevels']) {
  const label = formatEnemyLevelSelection(enemyLevels ?? 'ALL')
  return {
    titleContent: <span className="graph-export-overall-title">{title}
      <span className="graph-export-enemy-badge">{label}</span>
    </span>,
    conditions: conditions.filter(condition => condition !== `敵 ${label}`),
  }
}

export function prepareVoteTableImage(document: GraphExportTableDocument, range: string, enemyLevels?: VoteReturnView['enemyLevels']) {
  const { table, title } = document
  let imageConditions = document.conditions
  const page = Number(range)
  let content: ReactNode
  let scope: string | undefined
  let titleContent: ReactNode
  let continuation: string | undefined
  let voteNote: string | undefined
  let showRangeMarker = false
  let validRange = range === '0'
  switch (table.view) {
    case 'overall': {
      const heading = getOverallVoteImageHeading(document, enemyLevels)
      titleContent = heading.titleContent
      imageConditions = heading.conditions
      content = <OverallVoteTable votes={table.votes} />
      voteNote = fractionalVoteNote([table.votes])
      break
    }
    case 'operator-detail':
      content = <OperatorVotesTable operator={table.operator} unit={table.unit} />
      voteNote = fractionalVoteNote([table.operator.votes, ...table.operator.skills.map(skill => skill.votes)], table.unit)
      break
    default: {
      const count = table.rows.length
      const start = page * VOTE_PAGE_SIZE
      const end = Math.min(start + VOTE_PAGE_SIZE, count)
      validRange = Number.isSafeInteger(page) && page >= 0 && String(page) === range && start < count
      if (validRange) {
        const rows = table.rows.slice(start, end)
        voteNote = fractionalVoteNote(rows.map(row => row.votes), table.unit)
        content = table.view === 'operator-list'
          ? <OperatorListTable rows={table.rows.slice(start, end)} unit={table.unit} />
          : <VoteTable rows={table.rows.slice(start, end)} group="skill" title="スキル別の得票" unit={table.unit} />
        if (table.view === 'skill-list' || count > VOTE_PAGE_SIZE) scope = pageLabel(page, count)
        if (table.view === 'operator-list' && count > VOTE_PAGE_SIZE) {
          showRangeMarker = true
          if (end < count) continuation = `${end + 1}行目以降に続く`
          titleContent = <div className="graph-export-vote-heading">
            <span className="graph-export-vote-heading-title">{title}</span>
            <div className="graph-export-vote-range">
              全{count}行のうち <strong>{start + 1}–{end}行目</strong>
              <div className="graph-export-vote-range-track" aria-hidden="true">
                <span className="graph-export-vote-range-marker"
                  style={{ left: `${start / count * 100}%`, width: `${(end - start) / count * 100}%` }} />
              </div>
            </div>
          </div>
        }
      }
      break
    }
  }
  const conditions = scope ? [scope, ...imageConditions] : imageConditions
  const footerConditions = showRangeMarker ? imageConditions : conditions
  const filenameConditions = document.filenameConditions ?? document.conditions
  const footerContent = (showRangeMarker || voteNote) ? <>
    <div className="graph-export-vote-footer">
      <span className="graph-export-vote-conditions">{footerConditions.join(' · ')}</span>
      {continuation && <span className="graph-export-vote-continuation">{continuation}</span>}
    </div>
    {voteNote && <div>{voteNote}</div>}
  </> : undefined
  const prepared = prepareComparisonTableImage({
    title, table: content, titleContent, footerContent,
    conditions,
    filenameConditions: scope ? [scope, ...filenameConditions] : filenameConditions,
  }, VOTE_EXPORT_ASPECT, VOTE_EXPORT_WIDTH)
  return validRange ? prepared : { ...prepared, aspectError: '指定した出力範囲がありません。' }
}

export function prepareOperatorVoteBreakdownTableImage(
  document: GraphExportOperatorVoteDocument,
  filenameParts: readonly string[],
) {
  return prepareVoteTableImage({
    kind: 'vote-table',
    title: document.title,
    conditions: [...document.conditions, ...(document.footerConditions ?? [])],
    filenameConditions: filenameParts,
    table: { view: 'operator-detail', operator: document.operator, unit: document.unit },
  }, '0')
}
