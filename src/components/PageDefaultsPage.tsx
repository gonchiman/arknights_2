import { useEffect, useMemo, useState } from 'react'
import { initialPageDefaults } from '../lib/initialPageDefaults'
import { localHeaders, localRequest } from '../lib/localDocuments'
import { HOME_LINK, NORMAL_ELITE_BUBBLES_ITEM, NORMAL_ELITE_CONVERSION_ITEM, STANDARD_PAGE_TITLES } from '../lib/navigation'
import { BUBBLE_LIMITS, buildBubbleData, visibleBubbleGroups, type BubbleData } from '../lib/normalEliteBubbles'
import { CONVERSION_LINES, CONVERSION_VIEWS } from '../lib/normalEliteConversion'
import { isPageDefaults, type PageDefaults } from '../lib/pageDefaults'
import { bubblePairLabel } from './NormalEliteBubbleChart'
import { BubbleControls } from './NormalEliteBubblesPage'
import { ConversionLineChoices } from './NormalEliteConversionPage'
import { useNormalEliteScope } from './NormalEliteSettings'
import { PageBreadcrumbs } from './PageBreadcrumbs'
import { PageLayout, PageOutputHeader } from './PageLayout'
import { viewLabel } from './PageViewSwitch'
import './PageDefaultsPage.css'

const PAGE = 'page-defaults'
const TARGETS = { bubbles: NORMAL_ELITE_BUBBLES_ITEM, conversion: NORMAL_ELITE_CONVERSION_ITEM }
type Target = keyof PageDefaults

type Update = { [K in Target]: { page: K; previous: PageDefaults[K]; value: PageDefaults[K] } }[Target]

async function requestDefaults(data: BubbleData, update?: Update, signal?: AbortSignal) {
  const response = await fetch(import.meta.env.BASE_URL + '__local/page-defaults', {
    ...localRequest, signal,
    method: update ? 'POST' : 'GET',
    headers: update ? { ...localHeaders, 'Content-Type': 'application/json' } : localHeaders,
    body: update && JSON.stringify(update),
  })
  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw new Error('初期値管理を利用できません。ローカルの開発サーバーを再起動してください。')
  }
  const result = await response.json()
  if (!response.ok) throw new Error(result?.error || '初期値にアクセスできませんでした。')
  if (!isPageDefaults(result, data)) throw new Error('初期値のファイルを確認してください。')
  // A page can be opened before Vite has sent the JSON update.
  Object.assign(initialPageDefaults, result)
  return result
}

function values(page: Target, { bubbles, conversion }: PageDefaults): [string, string][] {
  if (page === 'bubbles') return [
    ['集計する敵区分', visibleBubbleGroups(bubbles.groups).map(([, name]) => name).join('・')],
    ['防御力の表示範囲', BUBBLE_LIMITS.find(([key]) => key === bubbles.limit)![1]],
    ['注目する組み合わせ', bubbles.focus ? bubblePairLabel(bubbles.focus) : '指定なし'],
  ]
  return [
    ['表示する換算線', CONVERSION_LINES.filter(([key]) => conversion.enemies.includes(key)).map(([, name]) => name).join('・')],
    ['術耐性', Number.isFinite(conversion.resistance) ? String(conversion.resistance) : '未入力'],
    ['表示形式', viewLabel(CONVERSION_VIEWS, conversion.mode)],
  ]
}

function changes(page: Target, saved: PageDefaults, draft: PageDefaults) {
  const before = values(page, saved)
  return values(page, draft).flatMap(([name, after], index) =>
    before[index][1] === after ? [] : [{ name, before: before[index][1], after }])
}

function DefaultsEditor({ data, initialPage }: { data: BubbleData; initialPage: Target }) {
  const [page, setPage] = useState<Target>(initialPage)
  const [saved, setSaved] = useState<PageDefaults | null>(null)
  const [draft, setDraft] = useState<PageDefaults | null>(null)
  const [saving, setSaving] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    setError('')
    requestDefaults(data, undefined, controller.signal).then(result => {
      setSaved(result)
      setDraft(result)
    }).catch(reason => {
      if (!controller.signal.aborted) setError(reason.message || '初期値を読み込めませんでした。')
    })
    return () => controller.abort()
  }, [data, attempt])

  if (!saved || !draft) return error
    ? <div role="alert">{error} <button className="button secondary" onClick={() => setAttempt(attempt + 1)}>再読み込み</button></div>
    : <p role="status">初期値を読み込み中…</p>

  const { conversion, bubbles } = draft
  const diff = changes(page, saved, draft)
  const invalid = page === 'conversion' && (!Number.isInteger(conversion.resistance)
    || conversion.resistance < 0 || conversion.resistance > 100)

  function edit(next: PageDefaults) {
    setDraft(next)
    setDone(false)
    setError('')
  }

  async function save() {
    if (!saved || !draft || saving || !diff.length || invalid) return
    setSaving(true)
    setError('')
    try {
      const result = await requestDefaults(data, page === 'bubbles'
        ? { page, previous: saved.bubbles, value: draft.bubbles }
        : { page, previous: saved.conversion, value: draft.conversion })
      // Keep pending edits and their original comparison values on the other page.
      const other = page === 'bubbles' ? 'conversion' : 'bubbles'
      const dirty = changes(other, saved, draft).length > 0
      setSaved(dirty ? { ...saved, [page]: result[page] } : result)
      setDraft(dirty ? { ...draft, [page]: result[page] } : result)
      setDone(true)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '初期値を保存できませんでした。')
    } finally {
      setSaving(false)
    }
  }

  return <>
    <label className="defaults-target">対象ページ
      <select value={page} disabled={saving} onChange={event => {
        setPage(event.target.value as Target)
        setError('')
        setDone(false)
      }}>
        <optgroup label={STANDARD_PAGE_TITLES['normal-elite-lab']}>
          {(Object.keys(TARGETS) as Target[]).map(key =>
            <option key={key} value={key}>{TARGETS[key].label}{key !== page && changes(key, saved, draft).length > 0 ? '（未保存）' : ''}</option>)}
        </optgroup>
      </select>
    </label>
    <section aria-label="初期値">
      <PageOutputHeader band="section" segments={['初期値']}><h2>初期値</h2></PageOutputHeader>
      <fieldset className="defaults-fields" disabled={saving} aria-label={TARGETS[page].label}>
        {page === 'bubbles' ? <BubbleControls data={data} selection={bubbles} change={next =>
          edit({ ...draft, bubbles: { ...next, groups: visibleBubbleGroups(next.groups).map(([key]) => key) } })} />
          : <>
            <ConversionLineChoices required enemies={conversion.enemies} change={enemies =>
              edit({ ...draft, conversion: { ...conversion, enemies: CONVERSION_LINES.map(([key]) => key).filter(key => enemies.includes(key)) } })} />
            <label>術耐性
              <input type="number" min="0" max="100" step="1" required aria-invalid={invalid}
                value={Number.isFinite(conversion.resistance) ? conversion.resistance : ''}
                onChange={event => edit({ ...draft, conversion: { ...conversion, resistance: event.target.valueAsNumber } })} />
            </label>
            <label>表示形式
              <select value={conversion.mode} onChange={event => {
                const mode = CONVERSION_VIEWS.find(([key]) => key === event.target.value)?.[0]
                if (mode) edit({ ...draft, conversion: { ...conversion, mode } })
              }}>
                {CONVERSION_VIEWS.map(([key, name]) => <option key={key} value={key}>{name}</option>)}
              </select>
            </label>
          </>}
      </fieldset>
      {diff.length > 0 && <dl className="defaults-diff" aria-label="変更内容">
        {diff.map(({ name, before, after }) => <div key={name}>
          <dt>{name}</dt><dd><span>{before}</span> → <strong>{after}</strong></dd>
        </div>)}
      </dl>}
      {invalid && <p role="alert">術耐性は0～100の整数で入力してください。</p>}
      {error && <p role="alert">{error}</p>}
      <div className="defaults-actions">
        <span role="status">{saving ? '保存中…' : done ? '保存済み' : diff.length ? '未保存 ' + diff.length + '項目' : '変更なし'}</span>
        <button type="button" className="button secondary" disabled={saving || !diff.length}
          onClick={() => edit({ ...draft, [page]: saved[page] })}>変更を取り消す</button>
        <button type="button" className="button" disabled={saving || invalid || !diff.length} onClick={save}>初期値を保存</button>
      </div>
    </section>
  </>
}

export default function PageDefaultsPage({ initialPage = 'bubbles' }: { initialPage?: Target }) {
  const { population, status } = useNormalEliteScope('main')
  const data = useMemo(() => population && buildBubbleData(population.rows, population.counts), [population])
  return <PageLayout page={PAGE} addressParents={[HOME_LINK.label]} className="page-defaults">
    <PageOutputHeader band="breadcrumb" actions={<span className="defaults-dev">開発用</span>}>
      <PageBreadcrumbs parents={[HOME_LINK]} current={STANDARD_PAGE_TITLES[PAGE]} />
    </PageOutputHeader>
    {status ?? (data ? <DefaultsEditor data={data} initialPage={initialPage} /> : <p role="alert">出現データを読み込めませんでした。</p>)}
  </PageLayout>
}
