import { useMemo, useState, type ReactNode } from 'react'
import { ComparisonTableImageDialog, type ComparisonTableImageSnapshot } from './ComparisonTableImageDialog'
import { OutputImageSaveButton } from './OutputImageSaveButton'
import { VOTE_PAGE_SIZE } from './PhysicalArtsVoteTables'
import './PhysicalArtsVoteImageButton.css'

interface VoteImageSource {
  title: string
  conditions: readonly string[]
  parentLocation: readonly string[]
  table: ReactNode
  rowCount: number
  tableForPage?: (page: number) => ReactNode
}

function pageLabel(page: number, count: number) {
  const start = page * VOTE_PAGE_SIZE
  return `${start + 1}–${Math.min(start + VOTE_PAGE_SIZE, count)}行目 / 全${count}行`
}

function VoteImageDialog({ source, onClose }: { source: VoteImageSource; onClose: () => void }) {
  const [page, setPage] = useState<number | null>(null)
  const pageCount = Math.ceil(source.rowCount / VOTE_PAGE_SIZE)
  const paginated = pageCount > 1 && source.tableForPage !== undefined
  const longTable = paginated && page === null

  const snapshot = useMemo<ComparisonTableImageSnapshot>(() => {
    const range = page === null ? `全${source.rowCount}行` : pageLabel(page, source.rowCount)
    const conditions = paginated ? [range, ...source.conditions] : source.conditions
    return {
      title: source.title,
      conditions,
      defaultOutput: { width: 1920, aspect: { preset: longTable ? 'auto' : '16:9', width: '16', height: '9' } },
      table: longTable ? <div className="physical-arts-vote-image-compact">{source.table}</div>
        : page !== null && source.tableForPage ? source.tableForPage(page) : source.table,
    }
  }, [source, page, longTable, paginated])

  return <ComparisonTableImageDialog key={longTable ? 'all' : 'standard'} snapshot={snapshot}
    parentLocation={source.parentLocation} helpMode="none" onClose={onClose}
    options={paginated ? saving => <label className="chart-image-save-field">
      <span>出力範囲</span>
      <select value={page ?? 'all'} disabled={saving}
        onChange={event => setPage(event.target.value === 'all' ? null : Number(event.target.value))}>
        <option value="all">全{source.rowCount}行</option>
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
