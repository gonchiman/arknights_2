import { useMemo, useState } from 'react'
import sdRoster from '../data/operatorSdRoster.json'
import { initialPageDefaults } from '../lib/initialPageDefaults'
import { HOME_LINK, STANDARD_PAGE_TITLES } from '../lib/navigation'
import { getProfessionLabel, PROFESSION_ORDER } from '../lib/operatorFilters'
import { getSdCandidates, getSdPage, SD_PAGE_SIZE } from '../lib/operatorSd'
import { EMPTY_OPERATOR_FILTERS, type FilterState } from '../lib/operatorSearchFilters'
import { Filters, FilterResetButton } from './Filters'
import { OperatorSdImage } from './OperatorSdImage'
import { PageBreadcrumbs } from './PageBreadcrumbs'
import { PageDefaultsLink } from './PageDefaultsLink'
import { PageLayout, PageOutputHeader } from './PageLayout'
import { VoteListPagination } from './PhysicalArtsVoteTables'
import './OperatorSdPage.css'

const PAGE = 'operator-sd'
const SEARCH = 'オペレーター検索'
const CANDIDATES = '候補'
const DISPLAY = 'SD表示'
const professions = PROFESSION_ORDER.map(value => ({ value, label: getProfessionLabel(value) }))

export default function OperatorSdPage() {
  const [filters, setFilters] = useState<FilterState>(() => {
    const { query, profession, rarity } = initialPageDefaults[PAGE]
    return { ...EMPTY_OPERATOR_FILTERS, query, profession, rarity }
  })
  const [selectedId, select] = useState(() => initialPageDefaults[PAGE].operatorId)
  const [retries, setRetries] = useState<Record<string, number>>({})
  const imageKey = (id: string) => id + ':' + (retries[id] ?? 0)
  const candidates = useMemo(() => getSdCandidates(sdRoster, filters), [filters])
  const { selected, visible, page, pageCount, rangeLabel } = getSdPage(candidates, selectedId)
  function setPage(next: number) {
    const first = candidates[next * SD_PAGE_SIZE]
    if (first) select(first.operatorId)
  }

  return <PageLayout page={PAGE} addressParents={[HOME_LINK.label]} className="operator-sd-page" settings={<>
    <PageOutputHeader band="breadcrumb">
      <PageBreadcrumbs parents={[HOME_LINK]} current={STANDARD_PAGE_TITLES[PAGE]} />
    </PageOutputHeader>
    <section className="operator-sd-search" aria-label={SEARCH}>
      <PageOutputHeader band="section" segments={[SEARCH]} actions={<>
        <FilterResetButton value={filters} onReset={() => setFilters(EMPTY_OPERATOR_FILTERS)} />
        <PageDefaultsLink page={PAGE} />
      </>}><h2>{SEARCH}</h2></PageOutputHeader>
      <Filters value={filters} professionOptions={professions} onChange={setFilters}
        showNameInitial={false} searchFirst searchType="search" searchLabel="オペレーター名" searchPlaceholder="名前・英名で検索" />
    </section>
  </>}>
    <div className="operator-sd-content">
      <section aria-label={CANDIDATES}>
        <PageOutputHeader band="section" segments={[CANDIDATES]} actions={
          <VoteListPagination title={CANDIDATES} browser={{ page, pageCount, setPage, rangeLabel }} compact />
        }><h2>{CANDIDATES}</h2></PageOutputHeader>
        {selected ? <div className="operator-sd-grid">
          {visible.map(operator => <button type="button" key={operator.operatorId}
              aria-label={operator.operatorName} aria-pressed={operator.operatorId === selected.operatorId}
            onClick={() => select(operator.operatorId)}>
              <OperatorSdImage key={imageKey(operator.operatorId)} operatorId={operator.operatorId} />
            <span>{operator.operatorName}</span>
          </button>)}
        </div> : <p className="operator-sd-empty" role="status">該当するオペレーターはいません。</p>}
      </section>
      <section className="operator-sd-preview" aria-label={DISPLAY}>
        <PageOutputHeader band="section" segments={[DISPLAY]}><h2>{DISPLAY}</h2></PageOutputHeader>
        {selected && <figure>
            <OperatorSdImage key={imageKey(selected.operatorId)} operatorId={selected.operatorId} name={selected.operatorName}
              onRetry={() => setRetries(prev => ({ ...prev, [selected.operatorId]: (prev[selected.operatorId] ?? 0) + 1 }))} />
          <figcaption aria-live="polite" aria-atomic="true">
            <strong>{selected.operatorName}</strong>
            <span>{getProfessionLabel(selected.profession)}</span>
            <span>★{selected.rarity}</span>
          </figcaption>
        </figure>}
      </section>
    </div>
  </PageLayout>
}
