import { useMemo, useState } from 'react'
import sdRoster from '../data/operatorSdRoster.json'
import { initialPageDefaults } from '../lib/initialPageDefaults'
import { HOME_LINK, STANDARD_PAGE_TITLES } from '../lib/navigation'
import { getProfessionLabel, PROFESSION_ORDER } from '../lib/operatorFilters'
import { getSdCandidates, getSdPage, SD_PAGE_SIZE, type SdOperator } from '../lib/operatorSd'
import type { SdLibrary } from '../lib/operatorSdFiles'
import { currentSdSegment, getSdMotions, getSdSegment, SD_MODES, type SdMode, type SdMotion } from '../lib/operatorSdMotion'
import { EMPTY_OPERATOR_FILTERS, type FilterState } from '../lib/operatorSearchFilters'
import { Filters, FilterResetButton } from './Filters'
import { OperatorSdImage } from './OperatorSdImage'
import { MotionButtons } from './OperatorSdControls'
import { OperatorSdSpine } from './OperatorSdSpine'
import { OperatorSdVideo } from './OperatorSdVideo'
import { PageBreadcrumbs } from './PageBreadcrumbs'
import { PageDefaultsLink } from './PageDefaultsLink'
import { PageLayout, PageOutputHeader } from './PageLayout'
import { PageViewSwitch, viewLabel } from './PageViewSwitch'
import { VoteListPagination } from './PhysicalArtsVoteTables'
import './OperatorSdPage.css'

const PAGE = 'operator-sd'
const SEARCH = 'オペレーター検索'
const CANDIDATES = '候補'
const DISPLAY = 'SD表示'
const ids = sdRoster.map(op => op.operatorId)
const professions = PROFESSION_ORDER.map(value => ({ value, label: getProfessionLabel(value) }))

function SdPreview({ operator, retry, onRetry, models, onImport }: {
  operator?: SdOperator; retry: number; onRetry: () => void
  models?: SdLibrary[string]; onImport: (library: SdLibrary) => void
}) {
  const [mode, setMode] = useState<SdMode>(models ? 'spine' : 'still')
  const [action, setAction] = useState(0)
  const [cut, setCut] = useState(0)
  const [loop, setLoop] = useState(true)
  const [speed, setSpeed] = useState(1)
  const [phase, setPhase] = useState<string>()
  const [playId, setPlayId] = useState(0)
  const { battle, base } = useMemo(() => getSdMotions(operator?.operatorId ?? ''), [operator])
  const modes = SD_MODES.filter(([key]) => key === 'battle' ? battle.length > 0 : key !== 'base' || !!base)
  const playback = { loop, onLoopChange: setLoop, speed, onSpeedChange: setSpeed }
  const motion: SdMotion | undefined = mode === 'battle' ? battle[action] : mode === 'base' ? base : undefined
  const segment = motion && getSdSegment(motion, cut)
  const caption = operator && <div className="operator-sd-caption" aria-live="polite" aria-atomic="true">
    <strong>{operator.operatorName}</strong>
    <span>{getProfessionLabel(operator.profession)}</span>
    <span>★{operator.rarity}</span>
  </div>

  function choose(nextAction: number, nextCut = 0) {
    setAction(nextAction)
    setCut(nextCut)
    setPhase(undefined)
    setPlayId(id => id + 1)
  }

  return <section className="operator-sd-preview" aria-label={DISPLAY}>
    <PageOutputHeader band="section" segments={operator ? [DISPLAY, viewLabel(SD_MODES, mode)] : [DISPLAY]}
      actions={modes.length > 1 && <PageViewSwitch views={modes} label="SDの表示形式" selected={mode}
        onChange={next => { setMode(next); choose(0) }} />}>
      <h2>{DISPLAY}</h2>
    </PageOutputHeader>
    {operator && (mode === 'spine'
      ? <OperatorSdSpine {...playback} operatorId={operator.operatorId} name={operator.operatorName}
          ids={ids} models={models} onImport={onImport}>{caption}</OperatorSdSpine>
      : motion && segment
      ? <OperatorSdVideo playId={playId} url={motion.url} label={[operator.operatorName, motion.label, cut ? segment.label : ''].join(' ').trim()}
          from={segment.from} to={segment.to} {...playback}
          onTime={motion.segments && !cut ? seconds => setPhase(currentSdSegment(motion, seconds)) : undefined}>
          {phase && <span className="operator-sd-phase">{motion.label} {phase}</span>}
          {caption}
          {mode === 'battle' && (battle.length > 1 || motion.segments) && <div className="operator-sd-motions">
            <MotionButtons label="動作" items={battle.map(m => m.label)} active={action} choose={choose} />
            {motion.segments && <MotionButtons label="区間" items={['通し', ...motion.segments.map(s => s.label)]}
              active={cut} choose={i => choose(action, i)} />}
          </div>}
        </OperatorSdVideo>
      : <figure>
          <OperatorSdImage key={retry} operatorId={operator.operatorId} name={operator.operatorName} onRetry={onRetry} />
          {caption}
        </figure>)}
  </section>
}

export default function OperatorSdPage() {
  const [filters, setFilters] = useState<FilterState>(() => {
    const { query, profession, rarity } = initialPageDefaults[PAGE]
    return { ...EMPTY_OPERATOR_FILTERS, query, profession, rarity }
  })
  const [selectedId, select] = useState(() => initialPageDefaults[PAGE].operatorId)
  const [retries, setRetries] = useState<Record<string, number>>({})
  const [library, setLibrary] = useState<SdLibrary>({})
  const imageKey = (id: string) => id + ':' + (retries[id] ?? 0)
  const candidates = useMemo(() => getSdCandidates(sdRoster, filters), [filters])
  const { selected, visible, page, pageCount, rangeLabel } = getSdPage(candidates, selectedId)
  function addModels(additions: SdLibrary) {
    setLibrary(previous => {
      const next = { ...previous }
      for (const [id, models] of Object.entries(additions)) next[id] = { ...next[id], ...models }
      return next
    })
    if (additions[selected.operatorId]) return
    const match = candidates.find(op => additions[op.operatorId])
    if (!match) setFilters(EMPTY_OPERATOR_FILTERS)
    select(match?.operatorId ?? Object.keys(additions)[0])
  }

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
      <SdPreview key={selected?.operatorId} operator={selected} retry={selected ? retries[selected.operatorId] ?? 0 : 0}
        models={selected && library[selected.operatorId]} onImport={addModels}
        onRetry={() => setRetries(prev => ({ ...prev, [selected.operatorId]: (prev[selected.operatorId] ?? 0) + 1 }))} />
    </div>
  </PageLayout>
}
