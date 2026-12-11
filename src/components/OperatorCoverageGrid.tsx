import type { CSSProperties } from 'react'
import { OPERATOR_COVERAGE_LABELS, type OperatorCoverageStatus } from '../lib/physicalArtsOperatorCoverage'
import './OperatorCoverageGrid.css'

export type OperatorCoverageCounts = Readonly<Record<OperatorCoverageStatus, number>>

export interface OperatorCoverageTile {
  operatorId: string
  operatorName: string
  status: OperatorCoverageStatus
}

export function OperatorCoverageGrid({ tiles, columns, selectedId, onSelect }: {
  tiles: readonly OperatorCoverageTile[]
  columns: number
  selectedId?: string
  onSelect?: (operatorId: string) => void
}) {
  return <ul className="operator-coverage-grid" role="list" aria-label="オペレーター一覧"
    style={{ '--operator-coverage-columns': columns } as CSSProperties}>
    {tiles.map(({ operatorId, operatorName, status }) => <li key={operatorId}>
      {onSelect ? <button className="operator-coverage-tile" type="button" data-coverage={status}
        aria-label={operatorName + '、' + OPERATOR_COVERAGE_LABELS[status]}
        aria-pressed={selectedId === operatorId} onClick={() => onSelect(operatorId)}>
        {operatorName}
      </button> : <span className="operator-coverage-tile" data-coverage={status}>{operatorName}</span>}
    </li>)}
  </ul>
}

export function OperatorCoverageLegend({ counts }: { counts: OperatorCoverageCounts }) {
  return <ul className="operator-coverage-legend" role="list" aria-label="集計対象の凡例">
    {(['full', 'partial', 'outside'] as const).map(status => <li key={status}>
      <span className="operator-coverage-key" data-coverage={status} aria-hidden="true" />
      <span>{OPERATOR_COVERAGE_LABELS[status]} {counts[status].toLocaleString('ja-JP')}人</span>
    </li>)}
  </ul>
}
