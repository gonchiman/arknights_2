import { useEffect, useState, type ReactNode } from 'react'
import type { GraphExportMainStorySpawnListDocument, MainStorySpawnReturnView } from '../lib/graphExportDraft'
import {
  getMainStorySpawnRankMetric, getMainStorySpawnRows, getMainStorySpawnStatuses, getMainStorySpawnStatusRowsInRange,
  loadMainStorySpawnListsByStageId, type MainStorySpawnList,
} from '../lib/mainStoryEnemySpawns'
import { formatMainStorySpawnImageHighlightRows, type MainStorySpawnImageColumnKey } from '../lib/mainStorySpawnImageHighlights'
import { EnemyDataContent } from './EnemyPageShared'
import type { MainStorySpawnImageSelection } from './MainStorySpawnOutputSettings'
import { COUNT_COLUMNS, formatNumber, MainStorySpawnTable, STATS, UNIT_COLUMNS } from './MainStorySpawnTable'

function createSelection(document: GraphExportMainStorySpawnListDocument, { view, query, sort }: MainStorySpawnReturnView,
  lists: readonly MainStorySpawnList[]): MainStorySpawnImageSelection {
  const { title, conditions, currentPageRange, totalRows } = document
  const statuses = getMainStorySpawnStatuses(lists, sort)
  const rankMetric = getMainStorySpawnRankMetric(sort)
  const rankLabel = STATS.find(([key]) => key === rankMetric)?.[1]
  const columns: readonly (readonly [MainStorySpawnImageColumnKey, string])[] = [
    ['rowNumber', '行番号'], ...(rankLabel ? [['rank', `${rankLabel}順位`] as const] : []),
    ...(view === 'units' ? UNIT_COLUMNS : COUNT_COLUMNS),
  ]
  return {
    currentPageRange, totalRows, columns,
    createSnapshot({ start, end }, highlights) {
      const offset = start - 1
      const limit = end - start + 1
      const result = getMainStorySpawnRows(lists, query, view, offset, limit, sort)
      const statusRows = getMainStorySpawnStatusRowsInRange(statuses, offset, limit, result.rowCount)
      const rangeLabel = start === end ? formatNumber(start) : `${formatNumber(start)}〜${formatNumber(end)}`
      const highlightedColumns = columns.filter(([key]) => highlights.columns.includes(key)).map(([, label]) => label)
      const highlightConditions = [
        ...(highlights.rows.length ? [`強調行 ${formatMainStorySpawnImageHighlightRows(highlights.rows)}`] : []),
        ...(highlightedColumns.length ? [`強調列 ${highlightedColumns.join('・')}`] : []),
      ]
      const baseConditions = [...conditions, `${rangeLabel}行目`]
      return {
        title,
        conditions: [...baseConditions, ...highlightConditions],
        filenameConditions: [...highlightConditions, ...baseConditions],
        table: <MainStorySpawnTable view={view} rows={result.rows} statusRows={statusRows}
          startRowNumber={start} rankLabel={rankLabel} highlights={highlights} forImage />,
      }
    },
  }
}

export function MainStorySpawnExportData({ document, returnView, children }: {
  document: GraphExportMainStorySpawnListDocument
  returnView: MainStorySpawnReturnView
  children: (selection: MainStorySpawnImageSelection) => ReactNode
}) {
  const [attempt, setAttempt] = useState(0)
  const [loaded, setLoaded] = useState<{ selection: MainStorySpawnImageSelection } | { error: string }>()
  useEffect(() => {
    let active = true
    // The export draft references the same versioned archive and ordered stage IDs as the source table.
    void loadMainStorySpawnListsByStageId(document.stageIds).then(lists => {
      const { rowCount } = getMainStorySpawnRows(lists, returnView.query, returnView.view, 0, 0, returnView.sort)
      if (rowCount + getMainStorySpawnStatuses(lists, returnView.sort).length !== document.totalRows) {
        throw new Error('出力元と出現一覧の行数が一致しません。')
      }
      if (active) setLoaded({ selection: createSelection(document, returnView, lists) })
    }).catch(cause => {
      if (active) setLoaded({ error: cause instanceof Error ? cause.message : '出現データを読み込めませんでした。' })
    })
    return () => { active = false }
  }, [attempt, document, returnView])
  return <EnemyDataContent loading={loaded === undefined} error={loaded && 'error' in loaded ? loaded.error : null}
    onRetry={() => { setLoaded(undefined); setAttempt(previous => previous + 1) }}>
    {loaded && 'selection' in loaded && children(loaded.selection)}
  </EnemyDataContent>
}
