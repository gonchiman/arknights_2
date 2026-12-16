import assert from 'node:assert/strict'
import test from 'node:test'
import { removeNotebookUnit, restoreNotebookUnit } from '../src/lib/labNotebook.ts'
import {
  isDiskNote, isNotebookImageFile, noteImages, renderLabMarkdown,
} from '../src/lib/labNotebookFile.ts'

const image = { id: 78, name: '比較[1].png', width: 960, height: 540, file: 'images/001.png' }
const unit = { text: '本文', image }
const note = { units: [unit], active: 0, cursor: 2, imagePercent: 34 }
const deleted = { unit, slot: 1, deletedAt: 123 }

test('ユニット・選択位置・カーソル・画像の幅は補正せず検証する', () => {
  const units = [{ text: '' }, { text: '記録📖' }]
  assert.ok(isDiskNote({ units, active: 1, cursor: 4, imagePercent: 30 }))
  assert.ok(isDiskNote({ units, active: 0, cursor: 0, imagePercent: 70, trash: [] }))
  for (const data of [
    null, {}, { ...note, units: [] }, { ...note, units: [null] }, { ...note, units: [{ text: 0 }] },
    { ...note, units: [{ ...unit, placeholder: false }] }, { ...note, active: 1 }, { ...note, active: 0.5 },
    { ...note, cursor: -1 }, { ...note, cursor: 3 }, { ...note, cursor: 0.5 }, { ...note, cursor: '2' },
    ...[undefined, 29, 70.5, 71, '34', 34.5].map(imagePercent => ({ ...note, imagePercent })),
  ]) assert.equal(isDiskNote(data), false, JSON.stringify(data))
})

test('最後の削除で残る空欄とゴミ箱の画像を読み戻し、不正な復元先や日時を拒む', () => {
  const empty = removeNotebookUnit(note, 0, 123)
  assert.ok(isDiskNote(empty))
  assert.deepEqual(noteImages(empty), [image])
  assert.ok(isDiskNote(restoreNotebookUnit(empty, empty.trash![0])))
  for (const trash of [
    null, {}, [null], [deleted, deleted], [{ ...deleted, slot: 2 }], [{ ...deleted, slot: -1 }],
    [{ ...deleted, slot: 0.5 }], [{ ...deleted, deletedAt: Number.MAX_SAFE_INTEGER }],
    [{ ...deleted, deletedAt: '123' }], [{ ...deleted, unit: { text: false } }],
  ]) assert.equal(isDiskNote({ ...note, trash }), false, JSON.stringify(trash))
})

test('画像ファイルは専用フォルダーの連番と対応する拡張子だけを受け付ける', () => {
  for (const file of ['images/001.png', 'images/012.jpg', 'images/999.gif', 'images/1000.webp']) {
    assert.ok(isNotebookImageFile(file))
  }
  for (const file of [
    null, 1, ['images/001.png'], '', 'images/1.png', 'images/001.svg', 'images/001.png\n',
    'images/001.png?x', 'images/001.png/../002.png', 'images/../001.png', '..\\images\\001.png',
    '/images/001.png', 'images/%2e%2e/001.png', 'https://example.com/images/001.png', 'images/9999999999999999.png',
  ]) {
    assert.equal(isNotebookImageFile(file), false)
    assert.equal(isDiskNote({ ...note, units: [{ ...unit, image: { ...image, file } }] }, true), false)
  }
})

test('新規アップロードだけはファイル未割当の画像を許す', () => {
  const pending = { ...unit, image: { ...image, file: undefined } }
  for (const draft of [
    { ...note, units: [pending] },
    { ...note, units: [{ text: '本文' }], trash: [{ ...deleted, unit: pending }] },
  ]) {
    assert.equal(isDiskNote(draft), false)
    assert.ok(isDiskNote(draft, true))
  }
  for (const invalid of [
    { id: 0 }, { id: Number.MAX_SAFE_INTEGER + 1 }, { width: 0 }, { height: 1.5 }, { name: null },
  ]) assert.equal(isDiskNote({ ...note, units: [{ ...unit, image: { ...image, ...invalid } }] }, true), false)
})

test('本文とゴミ箱に同じ画像を参照でき、ID・ファイル・画像情報の不一致を拒む', () => {
  const draft = { ...note, trash: [deleted] }
  assert.ok(isDiskNote(draft))
  assert.deepEqual(noteImages(draft), [image, image])
  for (const changed of [
    { id: 99 }, { file: 'images/002.png' }, { file: undefined }, { width: 900 }, { height: 9 }, { name: '別名' },
  ]) {
    const entry = { ...deleted, unit: { ...unit, image: { ...image, ...changed } } }
    assert.equal(isDiskNote({ ...note, trash: [entry] }, true), false)
  }
})

test('Markdownにはラボ名、並び順どおりのユニット、画像の相対リンクと改行を残す', () => {
  const units = [{ text: '調査結果\r\n通常敵\nエリート' }, { text: '' }, unit]
  const trash = [{ ...deleted, unit: { text: '削除', image: { ...image, id: 3, file: 'images/002.jpg' } } }]
  const markdown = renderLabMarkdown('normal-elite-lab', { ...note, units, trash })
  assert.equal(markdown, [
    '# 通常敵・エリート耐久力比較ラボ / ラボノート',
    '## ユニット1', '調査結果  \n通常敵  \nエリート',
    '## ユニット2',
    '## ユニット3', '![比較\\[1\\].png](images/001.png)', '本文',
  ].join('\n\n') + '\n')
})

test('本文と画像名に含まれるHTMLやMarkdownの記法を文字として出力する', () => {
  const name = '図](other)\n# <img>'
  const text = '# 題\n<script> & ![画像](外部)\n1. **結果**'
  const markdown = renderLabMarkdown('mech-accord-lab', { ...note, units: [{ text, image: { ...image, name } }] })
  assert.ok(markdown.includes('![図\\](other) # &lt;img&gt;](images/001.png)'))
  assert.ok(markdown.includes('\\# 題  \n&lt;script&gt; &amp; !\\[画像\\](外部)  \n1\\. \\*\\*結果\\*\\*'))
})
