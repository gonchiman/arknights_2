import type { DeletedNotebookUnit } from '../lib/labNotebook'
import { UnitImage } from './LabNotebookUnit'
import { NotebookMarkedText } from './LabNotebookMarkers'
import { SkillDpsCombinationDialog } from './SkillDpsCombinationDialog'

const deletedTime = new Intl.DateTimeFormat('ja-JP', { dateStyle: 'short', timeStyle: 'medium' })

export function LabNotebookTrash({ entries, onRestore, onEmpty, onClose }: {
  entries: DeletedNotebookUnit[]
  onRestore: (entry: DeletedNotebookUnit) => void
  onEmpty: () => void
  onClose: () => void
}) {
  return <SkillDpsCombinationDialog title="ゴミ箱" segments={['ゴミ箱']} className="lab-notebook-trash"
    bodyLabel="削除したユニット" onClose={onClose}>
    {entries.length === 0 ? <p>ゴミ箱は空です</p> : <>
      <ul>
        {entries.map(entry => {
          const { unit, slot, deletedAt } = entry
          return <li key={slot}>
            {unit.image && <div className="lab-trash-thumbnail"><UnitImage image={unit.image} /></div>}
            <div className="lab-trash-content" id={`lab-trash-content-${slot}`}>
              <time dateTime={new Date(deletedAt).toISOString()}>{deletedTime.format(deletedAt)} 削除</time>
              {unit.image && <div>{unit.image.name}</div>}
              {unit.text ? <p><NotebookMarkedText unit={unit} /></p> : !unit.image && <p>空のユニット</p>}
            </div>
            <button type="button" className="button secondary" aria-describedby={`lab-trash-content-${slot}`}
              onClick={() => onRestore(entry)}>復元</button>
          </li>
        })}
      </ul>
      <button type="button" className="lab-trash-empty" onClick={onEmpty}>ゴミ箱を空にする</button>
    </>}
  </SkillDpsCombinationDialog>
}
