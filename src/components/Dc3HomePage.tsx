import { DC3_NAV_ITEMS } from '../lib/navigation'
import { Dc3PageLayout } from './Dc3PageLayout'
import { NavigationDirectory } from './NavigationDirectory'

export function Dc3HomePage() {
  return <Dc3PageLayout page="dc3-home">
    <NavigationDirectory groups={[{ label: '', items: DC3_NAV_ITEMS }]} label="DC3のページ一覧" />
  </Dc3PageLayout>
}
