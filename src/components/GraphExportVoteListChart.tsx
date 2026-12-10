import type { ReactNode } from 'react'
import type { GraphExportTableDocument } from '../lib/graphExportDraft'
import { wrapText } from '../lib/slideComposer'
import type { DamageCalculatorThreeAttributeChartImageSnapshot } from './DamageCalculatorThreeAttributeChartImageDialog'
import { fractionalVoteNote, VOTE_DISPLAY_UNITS, VOTE_NUMBER } from './DamageThreeOperatorVoteTables'
import { VoteTable } from './DamageThreeVoteTable'
import { VOTE_EXPORT_WIDTH } from './GraphExportVoteTable'
import { getVoteRowsImageHeight, VOTE_PLOT_LEGEND_HEIGHT, VotePlotWithLegend, VoteRowsImagePlot, type VotePlotRow } from './OperatorSkillVoteImagePlot'
import { OperatorListTable, OverallVoteTable } from './PhysicalArtsVoteTables'
import './GraphExportVoteListChart.css'

const TABLE_ROW_HEIGHT = 32

function getListTableHeight(nameCells: readonly string[][], nameColumnWidths: readonly number[]) {
  // Estimate wrapping of the name columns at the minimum export width.
  const measure = { font: '', measureText: (text: string) => ({ width: Array.from(text).length * 15 }) }
  return nameCells.reduce((height, cells) => {
    const lines = Math.max(1, ...cells.map((cell, index) => wrapText(measure, cell, nameColumnWidths[index]).length))
    return height + TABLE_ROW_HEIGHT + 19 * (lines - 1)
  }, TABLE_ROW_HEIGHT)
}

export function createGraphExportVoteListChartImage(document: GraphExportTableDocument, rows: readonly number[] | undefined,
  rangeLabel: string | undefined, composition: 'combined' | 'chart', filenameParts: readonly string[]
): DamageCalculatorThreeAttributeChartImageSnapshot | undefined {
  const { table, title } = document
  const selected = new Set(rows)
  let voteRows: VotePlotRow[]
  let selectedTable: ReactNode
  let tableHeight: number
  let conditions = rangeLabel ? [rangeLabel] : []
  switch (table.view) {
    case 'overall':
      voteRows = [{ key: 'overall', label: '全体', votes: table.votes }]
      selectedTable = <OverallVoteTable votes={table.votes} />
      tableHeight = 5 * TABLE_ROW_HEIGHT + 60
      conditions = composition === 'chart' ? [`有効票 ${VOTE_NUMBER.format(table.votes.count)}票`] : []
      break
    case 'operator-list': {
      const selection = table.rows.filter((_row, index) => selected.has(index))
      voteRows = selection.map(row => ({ key: row.operatorId, label: row.operatorName, votes: row.votes }))
      selectedTable = <OperatorListTable rows={selection} unit={table.unit} />
      tableHeight = getListTableHeight(selection.map(({ operatorName }) => [operatorName]), [320])
      break
    }
    case 'skill-list': {
      const selection = table.rows.filter((_row, index) => selected.has(index))
      voteRows = selection.map(({ id, operator, skill, votes }) =>
        ({ key: id, label: `${operator.operatorName} S${skill.skillIndex} ${skill.skillName}`, votes }))
      selectedTable = <VoteTable rows={selection} group="skill" title={title} unit={table.unit} />
      tableHeight = getListTableHeight(selection.map(({ operator, skill }) => [operator.operatorName, skill.skillName]), [190, 200])
      break
    }
    case 'operator-detail': return undefined
  }
  if (!voteRows.length) return undefined

  const combined = composition === 'combined'
  const layout = combined && table.view !== 'overall' ? 'list-with-table' : 'chart-only'
  const labelWidth = table.view === 'overall' ? 0 : table.view === 'skill-list' ? 260 : undefined
  const tableAndGapHeight = combined ? tableHeight + 13 : 0
  const footerConditions = combined ? document.conditions : document.conditions.filter(condition =>
    !VOTE_DISPLAY_UNITS.some(([, label]) => condition === label))
  const footerNote = combined ? fractionalVoteNote(voteRows.map(row => row.votes), 'unit' in table ? table.unit : undefined) : undefined
  return {
    title, conditions, filenameParts,
    footerNote: [footerConditions.join('・'), footerNote].filter(Boolean).join('\n'),
    outputWidth: VOTE_EXPORT_WIDTH,
    naturalChartHeight: getVoteRowsImageHeight(voteRows, layout, labelWidth) + VOTE_PLOT_LEGEND_HEIGHT + tableAndGapHeight + 8,
    axisTitle: '',
    className: 'graph-export-vote-list-image',
    legend: null,
    chart: ({ width }) => <div className="graph-export-vote-list-content">
      <VotePlotWithLegend width={width} labelWidth={labelWidth}>
        <VoteRowsImagePlot voteRows={voteRows} title={title} width={width} layout={layout} labelWidth={labelWidth} />
      </VotePlotWithLegend>
      {combined && selectedTable}
    </div>,
  }
}
