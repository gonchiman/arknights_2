import './PhysicalArtsEnemyDamagePage.css'

interface DamageChoiceOption {
  id: string
  label: string
  disabledReason?: string | null
}

export function DamageChoiceButtons({ title, options, selectedId, onSelect }: {
  title: string
  options: readonly DamageChoiceOption[]
  selectedId?: string | null
  onSelect: (id: string) => void
}) {
  return <div className="physical-arts-damage-choice-row">
    <span className="physical-arts-damage-meta">{title}</span>
    <div className="physical-arts-damage-choices" role="group" aria-label={title}>
      {options.map(option => <div className="physical-arts-damage-choice" key={option.id}>
        <button type="button" className="button secondary" aria-pressed={selectedId === option.id}
          disabled={!!option.disabledReason} onClick={() => onSelect(option.id)}>
          {option.label}
        </button>
        {option.disabledReason && <small className="physical-arts-damage-meta">{option.disabledReason}</small>}
      </div>)}
    </div>
  </div>
}
