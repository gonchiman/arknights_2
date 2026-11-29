import { useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { CHART_IMAGE_MAX_SIDE } from '../lib/chartImageRasterSize'
import { VOTE_PAGE_SIZE } from '../lib/damageThreeVoteList'
import { ComparisonTableImageDialog, type ComparisonTableImageSnapshot } from './ComparisonTableImageDialog'
import { OutputImageSaveButton } from './OutputImageSaveButton'
import './PhysicalArtsVoteImageButton.css'

interface VoteImageSource {
  title: string
  conditions: readonly string[]
  filenameConditions?: readonly string[]
  parentLocation: readonly string[]
  table: ReactNode
  rowCount: number
  tableForPage?: (page: number) => ReactNode
  initialPage?: number
}

const COMPACT_ROW_HEIGHT = 20
const compactTableStyle = { '--vote-image-row-height': `${COMPACT_ROW_HEIGHT}px` } as CSSProperties

function pageLabel(page: number, count: number) {
  const start = page * VOTE_PAGE_SIZE
  return `${start + 1}–${Math.min(start + VOTE_PAGE_SIZE, count)}行目 / 全${count}行`
}

function VoteImageDialog({ source, onClose }: { source: VoteImageSource; onClose: () => void }) {
  const pageCount = Math.ceil(source.rowCount / VOTE_PAGE_SIZE)
  const paginated = pageCount > 1 && source.tableForPage !== undefined
  // The shared table frame validates the full measured layout at 2×. Skip a
  // known-impossible option when the compact rows alone exceed its side limit.
  const allRowsTooTall = source.rowCount * COMPACT_ROW_HEIGHT * 2 > CHART_IMAGE_MAX_SIDE
  const [page, setPage] = useState<number | null>(() => {
    if (source.tableForPage && source.initialPage !== undefined) {
      return Math.max(0, Math.min(source.initialPage, pageCount - 1))
    }
    return paginated && allRowsTooTall ? 0 : null
  })
  const longTable = paginated && page === null

  const snapshot = useMemo<ComparisonTableImageSnapshot>(() => {
    const range = page === null ? `全${source.rowCount}行` : pageLabel(page, source.rowCount)
    const includeRange = paginated || page !== null
    return {
      title: source.title,
      conditions: includeRange ? [range, ...source.conditions] : source.conditions,
      filenameConditions: source.filenameConditions && (includeRange ? [range, ...source.filenameConditions] : source.filenameConditions),
      defaultOutput: { width: 1920, aspect: { preset: longTable ? 'auto' : '16:9', width: '16', height: '9' } },
      table: longTable ? <div className="physical-arts-vote-image-compact" style={compactTableStyle}>{source.table}</div>
        : page !== null && source.tableForPage ? source.tableForPage(page) : source.table,
    }
  }, [source, page, longTable, paginated])

  return <ComparisonTableImageDialog key={longTable ? 'all' : 'standard'} snapshot={snapshot}
    parentLocation={source.parentLocation} helpMode="none" onClose={onClose}
    options={paginated ? saving => <label className="chart-image-save-field">
      <span>出力範囲</span>
      <select value={page ?? 'all'} disabled={saving}
        onChange={event => setPage(event.target.value === 'all' ? null : Number(event.target.value))}>
        <option value="all" disabled={allRowsTooTall}>全{source.rowCount}行{allRowsTooTall ? '（画像サイズの上限超過）' : ''}</option>
        {Array.from({ length: pageCount }, (_, index) =>
          <option key={index} value={index}>{pageLabel(index, source.rowCount)}</option>)}
      </select>
    </label> : undefined} />
}

export function PhysicalArtsVoteImageButton(props: VoteImageSource) {
  const [source, setSource] = useState<VoteImageSource | null>(null)
  return <>
    {props.rowCount > 0 && <OutputImageSaveButton onClick={() => setSource(props)} />}
    {source && <VoteImageDialog source={source} onClose={() => setSource(null)} />}
  </>
}
