import { useEffect, useRef, useState } from 'react'
import archive from '../data/physicalArtsRelativeDamageV2.json'
import { openGraphExport, readGraphExportDraft } from '../lib/graphExportDraft'
import { HOME_LINK, PHYSICAL_ARTS_LAB_ITEM, PHYSICAL_ARTS_RELATIVE_DAMAGE_MARGIN_ITEM } from '../lib/navigation'
import {
  getRelativeDamageOutputLabel, isRelativeDamageOutputSelection, RELATIVE_DAMAGE_OUTPUT_OPTIONS, type RelativeDamageOutputSelection,
} from '../lib/physicalArtsRelativeDamageOutput'
import { VOTE_NUMBER } from './DamageThreeOperatorVoteTables'
import { OpenImageOutputButton } from './OutputImageSaveButton'
import { PageBreadcrumbs } from './PageBreadcrumbs'
import { PageLayout, PageOutputHeader } from './PageLayout'
import { RelativeDamageMarginPlot, RelativeDamageMarginTable } from './PhysicalArtsRelativeDamageMarginResult'
import './EnemyAggregationSelector.css'

const PARENTS = [HOME_LINK, PHYSICAL_ARTS_LAB_ITEM]
const ADDRESS_PARENTS = PARENTS.map(parent => parent.label)
const PAGE_TITLE = PHYSICAL_ARTS_RELATIVE_DAMAGE_MARGIN_ITEM.label
const CONDITIONS = '共通条件'
const DISTRIBUTION = 'ダメージ差の分布'
const STATISTICS = '差の統計'
const ARCHIVE_CONDITIONS = [
  'メインストーリー', `敵集計 ${archive.aggregationVersion}`, 'スキル単位', '属性限定効果を除外', `分析版 ${archive.version}`,
]

export default function PhysicalArtsRelativeDamageMarginPage({ exportReturn }: { exportReturn?: string }) {
  const [initial] = useState(() => {
    const state = exportReturn ? readGraphExportDraft(exportReturn)?.returnView : undefined
    return state?.tab === 'relative-damage-margin' && state.aggregationVersion === archive.aggregationVersion ? state : undefined
  })
  const [outputKind, setOutputKind] = useState<RelativeDamageOutputSelection>(initial?.outputKind ?? 'NORMAL')
  const [exportFailed, setExportFailed] = useState(false)
  const exportButton = useRef<HTMLButtonElement>(null)
  const result = archive.results[outputKind]
  const sampleCount = `${VOTE_NUMBER.format(result.skillCount)}スキル`

  useEffect(() => {
    if (!initial) return
    const frame = requestAnimationFrame(() => {
      window.scrollTo({ top: initial.scrollY, behavior: 'instant' })
      exportButton.current?.focus({ preventScroll: true })
    })
    return () => cancelAnimationFrame(frame)
  }, [initial])

  function openOutput() {
    setExportFailed(false)
    try {
      openGraphExport({
        sourceLab: 'physical-arts',
        document: {
          kind: 'relative-damage-margin', title: PAGE_TITLE, outputKind, result,
          conditions: [
            ...ARCHIVE_CONDITIONS, getRelativeDamageOutputLabel(outputKind),
            `出現回数 ${VOTE_NUMBER.format(archive.spawnCount)}`, sampleCount,
          ],
        },
        returnView: { tab: 'relative-damage-margin', aggregationVersion: archive.aggregationVersion, outputKind, scrollY: window.scrollY },
      })
    } catch {
      setExportFailed(true)
    }
  }

  return <PageLayout page="physical-arts-relative-damage-margin" addressParents={ADDRESS_PARENTS}
    settings={<>
      <PageOutputHeader band="breadcrumb"><PageBreadcrumbs parents={PARENTS} current={PAGE_TITLE} /></PageOutputHeader>
      <section className="relative-damage-margin-section" aria-label={CONDITIONS}>
        <PageOutputHeader band="section" segments={[CONDITIONS]}><h2>{CONDITIONS}</h2></PageOutputHeader>
        <div className="relative-damage-margin-conditions">
          <label className="enemy-aggregation-selector">
            <span>出力型</span>
            <select value={outputKind} onChange={event => {
              const next = event.target.value
              if (!isRelativeDamageOutputSelection(next)) return
              setOutputKind(next)
              setExportFailed(false)
            }}>
              {RELATIVE_DAMAGE_OUTPUT_OPTIONS.map(kind => <option key={kind} value={kind}>{getRelativeDamageOutputLabel(kind)}</option>)}
            </select>
          </label>
          <p className="relative-damage-margin-meta">{[...ARCHIVE_CONDITIONS, sampleCount].join(' · ')}</p>
        </div>
      </section>
    </>}>
    <section className="relative-damage-margin-section" aria-label={DISTRIBUTION}>
      <PageOutputHeader band="section" segments={[DISTRIBUTION]} actions={result.totalVotes > 0 &&
        <OpenImageOutputButton label="グラフ出力へ" onClick={openOutput} ref={exportButton} />}>
        <h2>{DISTRIBUTION}</h2>
      </PageOutputHeader>
      <RelativeDamageMarginPlot result={result} outputKind={outputKind} />
      {exportFailed && <p role="alert">集計結果をグラフ出力に引き継げませんでした。</p>}
    </section>
    <section className="relative-damage-margin-section" aria-label={STATISTICS}>
      <PageOutputHeader band="section" segments={[STATISTICS]}><h2>{STATISTICS}</h2></PageOutputHeader>
      <RelativeDamageMarginTable result={result} />
    </section>
  </PageLayout>
}
