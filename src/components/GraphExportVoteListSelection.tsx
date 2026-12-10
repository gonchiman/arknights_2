import { useState } from 'react'
import { VOTE_PAGE_SIZE } from '../lib/damageThreeVoteList'
import { VOTE_LIST_CHART_PAGE_SIZE, voteListPageLabel, type GraphExportVoteList } from '../lib/graphExportVoteListRange'
import './GraphExportVoteListSelection.css'

export function GraphExportVoteListSelection({ table, selectedRows, initialPage = 0, disabled = false, onChange }: {
  table: GraphExportVoteList
  selectedRows: readonly number[]
  initialPage?: number
  disabled?: boolean
  onChange: (rows: number[]) => void
}) {
  const [requestedPage, setPage] = useState(initialPage)
  const rowCount = table.rows.length
  const pageCount = Math.ceil(rowCount / VOTE_PAGE_SIZE)
  const page = Math.max(0, Math.min(requestedPage, pageCount - 1))
  const start = page * VOTE_PAGE_SIZE
  const end = start + VOTE_PAGE_SIZE
  const labels = table.view === 'operator-list'
    ? table.rows.slice(start, end).map(row => row.operatorName)
    : table.rows.slice(start, end).map(row => `${row.operator.operatorName} S${row.skill.skillIndex} ${row.skill.skillName}`)
  const atLimit = selectedRows.length >= VOTE_LIST_CHART_PAGE_SIZE

  function toggle(index: number) {
    if (selectedRows.includes(index)) onChange(selectedRows.filter(row => row !== index))
    else if (!atLimit) onChange([...selectedRows, index])
  }

  return <fieldset className="graph-export-vote-list-selection" disabled={disabled}>
    <legend>出力する行</legend>
    <div className="graph-export-vote-list-selection-toolbar">
      {pageCount > 1 && <label>候補ページ
        <select value={page} onChange={event => setPage(Number(event.target.value))}>
          {Array.from({ length: pageCount }, (_, index) => {
            const first = index * VOTE_PAGE_SIZE
            return <option key={index} value={index}>
              {voteListPageLabel(first, Math.min(first + VOTE_PAGE_SIZE, rowCount), rowCount)}
            </option>
          })}
        </select>
      </label>}
      <span role="status">選択 {selectedRows.length} / {VOTE_LIST_CHART_PAGE_SIZE}行</span>
    </div>
    <div className="graph-export-vote-list-selection-rows">
      {labels.map((label, offset) => {
        const index = start + offset
        const checked = selectedRows.includes(index)
        return <label key={index}>
          <input type="checkbox" checked={checked} disabled={atLimit && !checked} onChange={() => toggle(index)} />
          <span className="graph-export-vote-list-row-number">{index + 1}行目</span>
          <span>{label}</span>
        </label>
      })}
    </div>
  </fieldset>
}
