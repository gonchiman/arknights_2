# パンくずと単一の結果の例

登録したルート名を `sample-results`、表示名を「集計結果」とした場合の例。コンポーネントは `src/components/` に置き、結果と画像保存ダイアログを開く関数を渡す。

```tsx
import type { ReactNode } from 'react'
import { OutputImageSaveButton } from './OutputImageSaveButton'
import { PageBreadcrumbs } from './PageBreadcrumbs'
import { PageLayout, PageOutputHeader } from './PageLayout'

export function SampleResultsPage({ result, openImageSave }: { result: ReactNode; openImageSave: () => void }) {
  const resultHeading = '比較結果'
  return <PageLayout page="sample-results" addressParents={['ホーム']}>
    <PageOutputHeader band="breadcrumb">
      <PageBreadcrumbs parents={[{ label: 'ホーム', href: '#/' }]} current="集計結果" />
    </PageOutputHeader>
    <PageOutputHeader band="section" segments={[resultHeading]} actions={<OutputImageSaveButton onClick={openImageSave} />}>
      <h2>{resultHeading}</h2>
    </PageOutputHeader>
    {result}
  </PageLayout>
}
```

パンくず帯のボタンは `〈ホーム / 集計結果〉` を、結果の見出し帯のボタンは `〈ホーム / 集計結果 / 比較結果〉` をコピーする。
