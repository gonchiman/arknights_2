import { PRIMARY_NAV_GROUPS } from '../lib/navigation'
import { loadOperatorWikiHomeDashboard } from '../lib/operatorWikiHomeDashboard'
import { NavigationDirectory } from './NavigationDirectory'
import { OperatorWikiHomeDashboardWithExports } from './OperatorWikiHomeDashboardExports'
import { PageLayout } from './PageLayout'
import { useWikiSnapshot } from './WikiStatsTable'

export function HomePage() {
  const dashboard = useWikiSnapshot(loadOperatorWikiHomeDashboard)
  return <PageLayout page="home">
    <OperatorWikiHomeDashboardWithExports
      data={dashboard.status === 'ready' ? dashboard.snapshot : null}
      loading={dashboard.status === 'loading'}
      error={dashboard.status === 'error' ? 'Wiki 集計を読み込めませんでした。' : null}
    />
    <NavigationDirectory groups={PRIMARY_NAV_GROUPS} label="ホームのページ一覧" />
  </PageLayout>
}
