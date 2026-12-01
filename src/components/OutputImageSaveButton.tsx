import type { Ref } from 'react'
import './ElementLocationCopyButton.css'

interface OutputImageButtonProps {
  onClick: () => void
  opensDialog?: boolean
  disabled?: boolean
  label: string
  iconPath: string
  ref?: Ref<HTMLButtonElement>
}

function OutputImageButton({ onClick, opensDialog, disabled, label, iconPath, ref }: OutputImageButtonProps) {
  return <button type="button" className="output-icon-button" aria-label={label} ref={ref}
    aria-haspopup={opensDialog ? 'dialog' : undefined} disabled={disabled} onClick={onClick}>
    <span className="output-icon-face" aria-hidden="true">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" focusable="false">
        <path d={iconPath} />
      </svg>
    </span>
  </button>
}

export function OutputImageSaveButton({ onClick, opensDialog = true, disabled, label = '画像を保存' }: Pick<
  OutputImageButtonProps, 'onClick' | 'opensDialog' | 'disabled'
> & { label?: string }) {
  return <OutputImageButton onClick={onClick} opensDialog={opensDialog} disabled={disabled}
    label={label} iconPath="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4" />
}

export function OpenImageOutputButton(props: Pick<OutputImageButtonProps, 'onClick' | 'label' | 'ref'>) {
  return <OutputImageButton {...props} iconPath="M4 12h16m-6-6 6 6-6 6" />
}
