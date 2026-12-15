import { useState } from 'react'
import { openGraphExport } from '../lib/graphExportDraft'
import { LAB_PATHS, PHYSICAL_ARTS_LAB_ITEM, STANDARD_PAGE_TITLES } from '../lib/navigation'
import { getSkillStageHistory, type SkillStageHistoryEntry } from '../lib/skillStageDefinitionVersions'
import { OpenImageOutputButton } from './OutputImageSaveButton'
import { PageBreadcrumbs } from './PageBreadcrumbs'
import { PageLayout, PageOutputHeader } from './PageLayout'
import { SkillStageHistoryTable, STAGE_HISTORY_TITLE } from './SkillStageHistoryTable'

const page = 'skill-stage-definitions'
const parents = LAB_PATHS['physical-arts-lab']
const title = STANDARD_PAGE_TITLES[page]
const summaries = import.meta.glob<SkillStageHistoryEntry>('../data/skill-stage-definitions/v*.json', {
  eager: true, import: 'default', query: '?skill-stage-summary',
})
const rows = getSkillStageHistory(Object.values(summaries))

export function SkillStageDefinitionsPage() {
  const [exportFailed, setExportFailed] = useState(false)
  function openOutput() {
    try {
      openGraphExport({
        sourceLab: 'physical-arts',
        document: {
          kind: 'skill-stage-history', title: `${title}の${STAGE_HISTORY_TITLE}`,
          conditions: [PHYSICAL_ARTS_LAB_ITEM.label], rows,
        },
        returnView: { tab: page },
      })
    } catch {
      setExportFailed(true)
    }
  }

  return <PageLayout page={page} addressParents={parents.map(parent => parent.label)}>
    <PageOutputHeader band="breadcrumb">
      <PageBreadcrumbs parents={parents} current={title} />
    </PageOutputHeader>
    <PageOutputHeader band="section" segments={[STAGE_HISTORY_TITLE]}
      actions={<OpenImageOutputButton label="表の画像出力へ" onClick={openOutput} />}>
      <h2>{STAGE_HISTORY_TITLE}</h2>
    </PageOutputHeader>
    {exportFailed && <p role="alert">変更履歴をグラフ出力に渡せませんでした。</p>}
    <SkillStageHistoryTable rows={rows} />
  </PageLayout>
}
