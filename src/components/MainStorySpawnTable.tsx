import type { CSSProperties, Ref } from 'react'
import type { MainStorySpawnList, MainStorySpawnRow, MainStorySpawnSort, MainStorySpawnSortKey } from '../lib/mainStoryEnemySpawns'
import type { MainStorySpawnImageHighlights } from '../lib/mainStorySpawnImageHighlights'
import { MAIN_STORY_SPAWN_IMAGE_ROW_MIN_HEIGHT } from '../lib/mainStorySpawnImageRange'
import './MainStoryEnemySpawnsPage.css'

const NUMBER_FORMAT = new Intl.NumberFormat('ja-JP', { maximumFractionDigits: 6 })
export const VIEWS = [['units', '1体ずつ'], ['counts', '体数をまとめる']] as const
export const STATS = [['hp', 'HP'], ['attack', '攻撃力'], ['defense', '防御力'], ['resistance', '術耐性']] as const
const COMMON_COLUMNS = [['enemyName', '敵名'], ...STATS, ['stage', 'ステージ']] as const
export const UNIT_COLUMNS = [...COMMON_COLUMNS, ['wave', 'ウェーブ／区間'], ['time', '区間内時刻（秒）'],
  ['entrance', '出現口']] as const
export const COUNT_COLUMNS = [...COMMON_COLUMNS, ['count', '出現体数']] as const
export const DEFAULT_SORT: MainStorySpawnSort = { key: 'stage', direction: 'asc' }
export const STAGE_STATUS = { unconfirmed: '出現未確定', unavailable: '出現データ未取得' } as const

export type View = typeof VIEWS[number][0]

export function formatNumber(value: number | null) {
  return value === null ? '—' : NUMBER_FORMAT.format(value)
}

export function nextSortDirection(key: MainStorySpawnSortKey, sort: MainStorySpawnSort): MainStorySpawnSort['direction'] {
  if (key === sort.key) return sort.direction === 'asc' ? 'desc' : 'asc'
  return key === 'stage' || key === 'enemyName' || key === 'entrance' ? 'asc' : 'desc'
}

function textColumnClass(column: MainStorySpawnSortKey) {
  return column === 'enemyName' || column === 'stage' ? 'main-story-spawns-text-cell' : undefined
}

export function MainStorySpawnTable({ view, rows, statusRows, startRowNumber, rankLabel, sorting,
  selectedRowNumber, selectedRowRef, highlights, forImage = false }: {
  view: View
  rows: readonly MainStorySpawnRow[]
  statusRows: readonly MainStorySpawnList[]
  startRowNumber: number
  rankLabel?: string
  sorting?: { sort: MainStorySpawnSort; onSort: (key: MainStorySpawnSortKey) => void }
  selectedRowNumber?: number
  selectedRowRef?: Ref<HTMLTableRowElement>
  highlights?: MainStorySpawnImageHighlights
  forImage?: boolean
}) {
  const showUnits = view === 'units'
  const columns = showUnits ? UNIT_COLUMNS : COUNT_COLUMNS
  const showRank = rankLabel !== undefined
  const imageNumber = forImage ? true : undefined
  const style = forImage ? { '--main-story-spawns-image-row-height': `${MAIN_STORY_SPAWN_IMAGE_ROW_MIN_HEIGHT}px` } as CSSProperties : undefined
  return <table className={forImage ? 'main-story-spawns-table main-story-spawns-image-table' : 'main-story-spawns-table'}
    data-view={view} aria-label="出現敵一覧" style={style}>
    {forImage && <colgroup><col />{showRank && <col />}{columns.map(([key]) => <col key={key} />)}</colgroup>}
    <thead><tr>
      <th scope="col" className="main-story-spawns-static-heading"
        data-image-highlight-column={highlights?.columns.includes('rowNumber') || undefined}>行番号</th>
      {showRank && <th scope="col" className="main-story-spawns-static-heading"
        data-image-highlight-column={highlights?.columns.includes('rank') || undefined}>{rankLabel}順位</th>}
      {columns.map(([key, label]) => sorting
        ? <MainStorySpawnSortableHeader key={key} column={key} label={label} {...sorting} />
        : <th key={key} scope="col" className={textColumnClass(key)}
          data-image-highlight-column={highlights?.columns.includes(key) || undefined}>{label}</th>)}
    </tr></thead>
    <tbody>
      {rows.map((row, index) => <MainStorySpawnTableRow key={row.key} row={row} rowNumber={startRowNumber + index}
        showUnits={showUnits} showRank={showRank}
        forImage={forImage} highlights={highlights}
        selected={startRowNumber + index === selectedRowNumber} selectedRef={selectedRowRef} />)}
      {statusRows.map(({ stage, status }, index) => {
        if (status === 'confirmed') return null
        const rowNumber = startRowNumber + rows.length + index
        const selected = rowNumber === selectedRowNumber
        return <tr key={stage.id} className="main-story-spawns-status-row" aria-current={selected || undefined}
          data-image-highlight-row={highlights?.rows.includes(rowNumber) || undefined}
          tabIndex={selected ? -1 : undefined} ref={selected ? selectedRowRef : undefined}>
          <td data-table-image-number={imageNumber}
            data-image-highlight-column={highlights?.columns.includes('rowNumber') || undefined}>{formatNumber(rowNumber)}</td>
          {showRank && <td data-image-highlight-column={highlights?.columns.includes('rank') || undefined}>—</td>}
          {forImage && highlights?.columns.length ? columns.map(([key]) => key === 'enemyName'
            ? <th key={key} scope="row" className="main-story-spawns-text-cell"
              data-image-highlight-column={highlights?.columns.includes(key) || undefined}>{STAGE_STATUS[status]}</th>
            : <td key={key} className={textColumnClass(key)}
              data-image-highlight-column={highlights?.columns.includes(key) || undefined}>{key === 'stage' ? stage.code : '—'}</td>)
            : <>
              <th scope="row" colSpan={STATS.length + 1} className="main-story-spawns-text-cell">{STAGE_STATUS[status]}</th>
              <td className="main-story-spawns-text-cell">{stage.code}</td>
              <td colSpan={columns.length - COMMON_COLUMNS.length}>—</td>
            </>}
        </tr>
      })}
      {rows.length === 0 && statusRows.length === 0 && <tr>
        <td className="main-story-spawns-empty" colSpan={1 + columns.length + Number(showRank)}>該当する敵はいません</td>
      </tr>}
    </tbody>
  </table>
}

function MainStorySpawnSortableHeader({ column, label, sort, onSort }: {
  column: MainStorySpawnSortKey
  label: string
  sort: MainStorySpawnSort
  onSort: (key: MainStorySpawnSortKey) => void
}) {
  const active = column === sort.key
  const directionLabel = nextSortDirection(column, sort) === 'asc' ? '昇順' : '降順'
  return <th scope="col" className={textColumnClass(column) ?? 'numeric-heading'}
    aria-sort={active ? (sort.direction === 'asc' ? 'ascending' : 'descending') : undefined}>
    <button type="button" className="enemy-sort-button" aria-label={`${label}を${directionLabel}に並べ替え`}
      onClick={() => onSort(column)}>
      <span>{label}</span>
      <span className="enemy-sort-indicator" aria-hidden="true">{active ? (sort.direction === 'asc' ? '▲' : '▼') : '↕'}</span>
    </button>
  </th>
}

function MainStorySpawnTableRow({ row, rowNumber, showUnits, showRank, forImage, highlights, selected, selectedRef }: {
  row: MainStorySpawnRow
  rowNumber: number
  showUnits: boolean
  showRank: boolean
  forImage: boolean
  highlights?: MainStorySpawnImageHighlights
  selected: boolean
  selectedRef?: Ref<HTMLTableRowElement>
}) {
  const waveFragment = row.wave === null && row.fragment === null
    ? row.fromBranch ? '分岐' : '—'
    : `${formatNumber(row.wave)}／${formatNumber(row.fragment)}`
  const imageNumber = forImage ? true : undefined
  return <tr aria-current={selected || undefined} tabIndex={selected ? -1 : undefined} ref={selected ? selectedRef : undefined}
    data-image-highlight-row={highlights?.rows.includes(rowNumber) || undefined}>
    <td data-table-image-number={imageNumber}
      data-image-highlight-column={highlights?.columns.includes('rowNumber') || undefined}>{formatNumber(rowNumber)}</td>
    {showRank && <td data-table-image-number={imageNumber} data-image-highlight-column={highlights?.columns.includes('rank') || undefined}>
      {row.rank == null ? '—' : `${formatNumber(row.rank)}位`}
    </td>}
    <th scope="row" className="main-story-spawns-text-cell"
      data-image-highlight-column={highlights?.columns.includes('enemyName') || undefined}>{row.enemyName}</th>
    {STATS.map(([key]) => <td key={key} data-table-image-number={imageNumber}
      data-image-highlight-column={highlights?.columns.includes(key) || undefined}>{formatNumber(row.stats[key])}</td>)}
    <td className="main-story-spawns-text-cell" data-image-highlight-column={highlights?.columns.includes('stage') || undefined}>{row.stage.code}</td>
    {showUnits ? <>
      <td data-image-highlight-column={highlights?.columns.includes('wave') || undefined}>{waveFragment}</td>
      <td data-table-image-number={imageNumber}
        data-image-highlight-column={highlights?.columns.includes('time') || undefined}>{formatNumber(row.time)}</td>
      <td data-image-highlight-column={highlights?.columns.includes('entrance') || undefined}>{row.entrance ?? '—'}</td>
    </> : <td data-table-image-number={imageNumber}
      data-image-highlight-column={highlights?.columns.includes('count') || undefined}>{formatNumber(row.count)}</td>}
  </tr>
}
