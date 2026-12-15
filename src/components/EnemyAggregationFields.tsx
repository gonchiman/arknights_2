import { useId, type ReactNode } from 'react'
import './EnemyAggregationFields.css'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  summary: [label: string, value: string][]
  children: ReactNode
}

export function EnemyAggregationFields({ open, onOpenChange, summary, children }: Props) {
  const fieldsId = useId()
  return <div className="enemy-aggregation-fields">
    <div id={fieldsId}>
      {open ? children : summary.map(([label, value]) =>
        <span key={label}>{label}<strong>{value}</strong></span>)}
    </div>
    <button type="button" className="button secondary" aria-expanded={open} aria-controls={fieldsId}
      onClick={() => onOpenChange(!open)}>{open ? '閉じる' : '変更'}</button>
  </div>
}
