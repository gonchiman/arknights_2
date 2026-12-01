import { Fragment, type ReactNode } from 'react'
import { ADVANTAGE_OUTCOMES } from '../lib/damageThreeAdvantageChart'
import type { SkillVoteTableRow } from '../lib/graphExportDraft'
import { voteColumnHeaders, type VoteColumn, type VoteListGroup, type VoteRow, type VoteSort } from '../lib/damageThreeVoteList'
import { VOTE_NUMBER, type VoteDisplayUnit } from './DamageThreeOperatorVoteTables'
import { formatAdvantagePercentage } from './DamageThreeSkillRankStatisticsTable'
import { TableSortHeader } from './TableSortHeader'
import './DamageThreeVoteList.css'

type DisplayVoteRow = VoteRow | SkillVoteTableRow

interface Props<Row extends DisplayVoteRow> {
  rows: readonly Row[]
  group: VoteListGroup
  title: string
  unit: VoteDisplayUnit
  sorting?: { sort: VoteSort; onSort: (key: VoteColumn) => void }
  onOpenSkillDetail?: (row: Row) => void
  detail?: {
    selected: string | null
    toggle: (row: Row, trigger: HTMLButtonElement) => void
    detailsId: string
    render: (row: Row) => ReactNode
  }
  emptyMessage?: string
}

export function VoteTable<Row extends DisplayVoteRow>({ rows, group, title, unit, sorting, detail, onOpenSkillDetail, emptyMessage }: Props<Row>) {
  const headers = voteColumnHeaders(group, unit)
  return <table className="damage-two-table dc3-statistics-table dc3-vote-list-table" aria-label={title}>
    <colgroup>{headers.map(([key]) => <col key={key} />)}</colgroup>
    <thead><tr>{headers.map(([key, label]) => sorting
      ? <TableSortHeader key={key} sortKey={key} label={label} ariaLabel={label + 'で並べ替え'} sort={sorting.sort} onSort={sorting.onSort} />
      : <th scope="col" key={key}>{label}</th>)}</tr></thead>
    <tbody>{rows.map(row => {
      const { operator, skill, votes } = row
      const open = detail?.selected === row.id
      const triggerLabel = skill ? 'S' + skill.skillIndex : operator.operatorName
      const accessibleLabel = skill ? `${operator.operatorName} ${triggerLabel} ${skill.skillName}の得票内訳` : operator.operatorName + 'のスキル別の得票'
      let trigger: ReactNode = triggerLabel
      if (detail) {
        trigger = <button type="button" className="text-button dc3-matrix-status-button" aria-label={accessibleLabel}
          aria-expanded={open} aria-controls={open ? detail.detailsId : undefined}
          onClick={event => detail.toggle(row, event.currentTarget)}>{triggerLabel}</button>
      } else if (skill && onOpenSkillDetail) {
        trigger = <button type="button" className="text-button dc3-matrix-status-button" aria-label={accessibleLabel}
          aria-haspopup="dialog" data-skill-id={row.id} onClick={() => onOpenSkillDetail(row)}>{triggerLabel}</button>
      }
      return <Fragment key={row.id}>
        <tr className={open ? 'dc3-vote-list-selected' : undefined}>
          <th scope="row" className="dc3-vote-list-name">{skill ? operator.operatorName : trigger}</th>
          {skill ? <><td className="dc3-vote-list-index">{trigger}</td><td className="dc3-vote-list-name">{skill.skillName}</td></>
            : <td data-table-image-number>{'skills' in operator && operator.skills.length}</td>}
          {ADVANTAGE_OUTCOMES.map(({ key }) => <td key={key} data-table-image-number>{unit === 'votes'
            ? VOTE_NUMBER.format(votes[key]) : formatAdvantagePercentage(votes[key], votes.count)}</td>)}
          <td data-table-image-number>{VOTE_NUMBER.format(votes.count)}</td>
        </tr>
        {detail && open && <tr><td className="dc3-vote-list-expanded" colSpan={headers.length}>
          <div id={detail.detailsId} className="dc3-vote-list-detail">{detail.render(row)}</div>
        </td></tr>}
      </Fragment>
    })}
      {!rows.length && emptyMessage && <tr><td colSpan={headers.length} className="dc3-vote-list-empty" role="status">{emptyMessage}</td></tr>}
    </tbody>
  </table>
}
