import { useRef, useState, type ReactNode } from 'react'
import { PHYSICAL_ARTS_VOTES_ITEM } from '../lib/navigation'
import { GoldenglowDetailModal } from './GoldenglowDetailModal'
import { OpenImageOutputButton } from './OutputImageSaveButton'
import './PhysicalArtsVoteDetailDialog.css'

export function PhysicalArtsVoteDetailDialog({ title, tabLabel, children, onExport, onClose, exportLabel, restoreExportFocus }: {
  title: string
  tabLabel: string
  children: ReactNode
  onExport: () => void
  onClose: () => void
  exportLabel: string
  restoreExportFocus: boolean
}) {
  const [failed, setFailed] = useState(false)
  const [focusOutputOnMount] = useState(restoreExportFocus)
  const exportButton = useRef<HTMLButtonElement>(null)

  function openOutput() {
    setFailed(false)
    try {
      onExport()
    } catch {
      setFailed(true)
    }
  }
  return <GoldenglowDetailModal title={title} closeLabel="詳細を閉じる" onClose={onClose}
    className="physical-arts-vote-detail-dialog" parentLocation={[PHYSICAL_ARTS_VOTES_ITEM.label, tabLabel]}
    initialFocusRef={focusOutputOnMount ? exportButton : undefined}
    actions={<OpenImageOutputButton label={exportLabel} onClick={openOutput} ref={exportButton} />}>
    <div className="physical-arts-vote-detail-body">
      {failed && <p role="alert">得票内訳をグラフ出力に引き継げませんでした。ブラウザーの保存設定と空き容量を確認してください。</p>}
      {children}
    </div>
  </GoldenglowDetailModal>
}
