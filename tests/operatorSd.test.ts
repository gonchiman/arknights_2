import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { getSdCandidates, getSdPage, SD_PAGE_SIZE, type SdOperator } from '../src/lib/operatorSd.ts'
import { getOperatorSdSource } from '../src/lib/operatorSdSource.ts'
import { EMPTY_OPERATOR_FILTERS } from '../src/lib/operatorSearchFilters.ts'

const roster: SdOperator[] = [
  { operatorId: 'char_501_durin', operatorName: 'ドゥリン', profession: 'CASTER', rarity: 2, appellation: 'Durin' },
  { operatorId: 'char_002_amiya', operatorName: 'アーミヤ', profession: 'CASTER', rarity: 5, appellation: 'Amiya' },
  { operatorId: 'char_285_medic2', operatorName: 'Lancet-2', profession: 'MEDIC', rarity: 1 },
]

test('オペレーターSDはスキルの有無を問わず名前・別名・職業・レアリティで絞れる', () => {
  const search = (query: string, profession = 'ALL', rarity: number | 'ALL' = 'ALL') =>
    getSdCandidates(roster, { query, profession, rarity }).map(op => op.operatorName)
  assert.deepEqual(search('あーみ'), ['アーミヤ'])
  assert.deepEqual(search('ＡｍＩ'), ['アーミヤ'])
  assert.deepEqual(search('lanCeT 2', 'MEDIC', 1), ['Lancet-2'])
  assert.deepEqual(search('', 'CASTER', 2), ['ドゥリン'])
  assert.deepEqual(search('durin', 'MEDIC'), [])
  assert.equal(getSdCandidates(roster, EMPTY_OPERATOR_FILTERS).length, roster.length)
})

test('候補は12人ずつ表示し、選択中の人を含むページを開く', () => {
  const list = Array.from({ length: 13 }, (_, i) => ({ ...roster[0], operatorId: 'op' + i }))
  assert.equal(SD_PAGE_SIZE, 12)
  const first = getSdPage(list, 'absent')
  assert.equal(first.visible.length, 12)
  assert.equal(first.selected, list[0])
  assert.equal(first.rangeLabel, '1–12 / 13名')
  const last = getSdPage(list, 'op12')
  assert.equal(last.page, 1)
  assert.equal(last.pageCount, 2)
  assert.deepEqual(last.visible, [last.selected])
  assert.equal(last.rangeLabel, '13–13 / 13名')
  const none = getSdPage([], 'op12')
  assert.equal(none.selected, undefined)
  assert.equal(none.rangeLabel, '0名')
})

test('SDは標準コーデのファイル名の例外と、追加の配信元に対応する', () => {
  const file = (id: string) => getOperatorSdSource(id)?.url.split('/').at(-1)
  assert.equal(file('char_002_amiya'), 'build_char_002_amiya.webm')
  assert.equal(file('char_440_pinecn'), 'Build_char_440_pinecn.webm')
  assert.equal(file('char_294_ayer'), 'build_Char_294_ayer.webm')
  assert.equal(file('char_201_moeshd'), 'char_201_moeshd.webm')
  assert.match(file('char_4196_reckpr')!, /\.webp$/)
  assert.equal(getOperatorSdSource('char_1051_headb2')?.kind, 'image')
  assert.equal(getOperatorSdSource('../other'), null)
})

test('同梱名簿の全員に個別のSDが割り当てられ、標準の初期選択を検索できる', async () => {
  const operators: SdOperator[] = JSON.parse(await readFile(new URL('../src/data/operatorSdRoster.json', import.meta.url), 'utf8'))
  const urls = operators.map(op => getOperatorSdSource(op.operatorId)?.url)
  assert.ok(urls.every(url => url?.startsWith('https://')))
  assert.equal(new Set(urls).size, operators.length)
  const initial = getSdPage(getSdCandidates(operators, EMPTY_OPERATOR_FILTERS), 'char_002_amiya')
  assert.equal(initial.page, 0)
  assert.equal(initial.selected.operatorName, 'アーミヤ')
  assert.equal(getSdCandidates(operators, { ...EMPTY_OPERATOR_FILTERS, query: 'Surtr' })[0].operatorName, 'スルト')
})
