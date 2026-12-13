import { createContext, useContext, type ReactNode } from 'react'
import { STANDARD_PAGE_TITLES } from '../lib/navigation'
import { AnalysisTabs, type AnalysisTabsProps } from './AnalysisTabs'
import { ElementLocationCopyButton } from './ElementLocationCopyButton'
import { viewLabel } from './PageViewSwitch'
import './PageLayout.css'

const PageAddressContext = createContext<readonly string[] | null>(null)

export function PageLayout({ page, addressParents = [], settings, children, className }: {
  page: keyof typeof STANDARD_PAGE_TITLES
  addressParents?: readonly string[]
  settings?: ReactNode
  children: ReactNode
  className?: string
}) {
  return <PageAddressContext.Provider value={[...addressParents, STANDARD_PAGE_TITLES[page]]}>
    <section className={className ? `standard-page ${className}` : 'standard-page'}>
      {settings && <div className="standard-page-settings">{settings}</div>}
      {children}
    </section>
  </PageAddressContext.Provider>
}

export function PageOutputHeader({ band, segments = [], actions, children, showAddressCopy = true }: {
  band?: 'breadcrumb' | 'section' | 'tabs'
  segments?: readonly string[]
  actions?: ReactNode
  children?: ReactNode
  showAddressCopy?: boolean
}) {
  const pageAddress = useContext(PageAddressContext)
  if (pageAddress === null) throw new Error('PageOutputHeader requires PageLayout')
  const copyButton = showAddressCopy ? <ElementLocationCopyButton segments={[...pageAddress, ...segments]} /> : null
  return <div className={actions ? 'page-output-header page-output-header-with-actions' : 'page-output-header'} data-band={band}>
    {children && <div className="page-output-heading">{children}</div>}
    {actions ? <div className="page-output-actions">{actions}{copyButton}</div> : copyButton}
  </div>
}

export function PageOutputTabs<T extends string>({ withBand, format, actions, showAddressCopy, ...tabProps }: Omit<AnalysisTabsProps<T>, 'appearance'> & {
  withBand?: boolean
  format?: string | readonly string[] | null
  actions?: ReactNode
  showAddressCopy?: boolean
}) {
  const segments = [viewLabel(tabProps.tabs, tabProps.activeTab)]
  if (format) segments.push(...(typeof format === 'string' ? [format] : format))
  return <PageOutputHeader band={withBand ? 'tabs' : undefined} segments={segments} actions={actions} showAddressCopy={showAddressCopy}>
    <AnalysisTabs {...tabProps} appearance="underline" />
  </PageOutputHeader>
}
