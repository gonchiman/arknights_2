import type { ReactNode } from 'react'
import type { NavigationGroup, NavigationItem } from '../lib/navigation'
import './HomePage.css'

type NavigationDirectoryProps = {
  groups: readonly NavigationGroup[]
  label: string
  archive?: boolean
  linkIcon?: ReactNode
  groupHeading?: 'h2' | 'h3'
}

function PageLinks({ items, linkIcon }: { items: readonly NavigationItem[]; linkIcon?: ReactNode }) {
  return <ul>
    {items.map(item => <li key={item.id}>
      <a href={item.href}>{linkIcon}{item.label}</a>
      {!!item.children?.length && <PageLinks items={item.children} />}
    </li>)}
  </ul>
}

export function NavigationDirectory({ groups, label, archive, linkIcon, groupHeading: Heading = 'h2' }: NavigationDirectoryProps) {
  return <nav aria-label={label} className={archive ? 'page-directory page-directory-archive' : 'page-directory'}>
    {groups.map(group => <div key={group.label}
      className={group.label ? 'page-directory-group' : 'page-directory-group page-directory-secondary'}>
      {group.label && <Heading>{group.label}</Heading>}
      <PageLinks items={group.items} linkIcon={linkIcon} />
    </div>)}
  </nav>
}
