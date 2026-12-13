import { PRIMARY_NAV_GROUPS } from '../lib/navigation'
import { loadOperatorWikiHomeDashboard } from '../lib/operatorWikiHomeDashboard'
import { NavigationDirectory } from './NavigationDirectory'
import { OperatorWikiHomeDashboardWithExports } from './OperatorWikiHomeDashboardExports'
import { PageLayout, PageOutputHeader } from './PageLayout'
import { useWikiSnapshot } from './WikiStatsTable'

export function HomePage() {
  const dashboard = useWikiSnapshot(loadOperatorWikiHomeDashboard)
  return <PageLayout page="home" className="home-feature-layout">
    <section className="home-feature-navigation" aria-labelledby="home-feature-navigation-title">
      <PageOutputHeader band="section" segments={['機能一覧']}>
        <h2 id="home-feature-navigation-title">機能一覧</h2>
      </PageOutputHeader>
      <NavigationDirectory groups={PRIMARY_NAV_GROUPS} label="ホームのページ一覧" />
    </section>
    <OperatorWikiHomeDashboardWithExports
      data={dashboard.status === 'ready' ? dashboard.snapshot : null}
      loading={dashboard.status === 'loading'}
      error={dashboard.status === 'error' ? 'Wiki 集計を読み込めませんでした。' : null}
    />
  </PageLayout>
}
