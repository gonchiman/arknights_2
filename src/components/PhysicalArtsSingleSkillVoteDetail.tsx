import { useState } from 'react'
import type { VoteRow } from '../lib/damageThreeVoteList'
import type { GraphExportDocument } from '../lib/graphExportDraft'
import { GraphExportVoteBreakdown } from './GraphExportVoteBreakdown'
import { OpenImageOutputButton } from './OutputImageSaveButton'
import { PageOutputHeader } from './PageLayout'
import './PhysicalArtsSingleSkillVoteDetail.css'

export function PhysicalArtsSingleSkillVoteDetail({ row, conditions, onExport }: {
  row: VoteRow
  conditions: readonly string[]
  onExport: (document: GraphExportDocument) => void
}) {
  const [failed, setFailed] = useState(false)
  if (!row.skill) return null
  const title = `${row.operator.operatorName} S${row.skill.skillIndex} ${row.skill.skillName}`
  const outputTitle = title + 'の得票内訳'
  const segments = ['スキル別の得票', title]

  function openOutput() {
    setFailed(false)
    try {
      onExport({ kind: 'vote-breakdown', title: outputTitle, votes: row.votes, conditions })
    } catch {
      setFailed(true)
    }
  }
  return <section className="physical-arts-single-vote" aria-label={outputTitle}>
    <PageOutputHeader segments={segments} actions={
      <OpenImageOutputButton label="グラフ出力へ" onClick={openOutput} />}>
      <h3>{title}</h3>
    </PageOutputHeader>
    {failed && <p role="alert">得票内訳をグラフ出力に引き継げませんでした。ブラウザーの保存設定と空き容量を確認してください。</p>}
    <GraphExportVoteBreakdown votes={row.votes} title={outputTitle} />
  </section>
}
