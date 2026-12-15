import assert from 'node:assert/strict'
import test from 'node:test'
import { countNoteCharacters, openLabNotebook } from '../src/lib/labNotebook.ts'

const parent = 'physical-arts-lab'
const child = 'normal-elite-lab'

function memoryStorage() {
  const records = new Map<string, string>()
  return {
    records,
    getItem: (key: string) => records.get(key) ?? null,
    setItem: (key: string, value: string) => { records.set(key, value) },
  }
}

test('ラボごとに空欄で始まり、本文とカーソル位置を個別に復元する', () => {
  const storage = memoryStorage()
  const note = openLabNotebook(parent, storage)
  assert.deepEqual(note.initial, { text: '', cursor: 0 })
  assert.equal(storage.records.size, 0)
  assert.equal(note.save('物理と術\n  台本', 3), true)
  const other = openLabNotebook(child, storage)
  assert.deepEqual(other.initial, { text: '', cursor: 0 })
  assert.equal(other.save('通常敵', 1), true)
  assert.deepEqual(openLabNotebook(parent, storage).initial, { text: '物理と術\n  台本', cursor: 3 })
  assert.equal(note.save('', 0), true)
  assert.deepEqual(openLabNotebook(parent, storage).initial, { text: '', cursor: 0 })
  assert.deepEqual(openLabNotebook(child, storage).initial, { text: '通常敵', cursor: 1 })
})

test('文字数は改行を除外し、空白とサロゲートペアの文字を各1文字と数える', () => {
  assert.equal(countNoteCharacters(''), 0)
  assert.equal(countNoteCharacters('術\r\n物理\n 📖\r'), 5)
})

test('読み込めない記録を開いただけでは上書きせず、カーソルは本文内に収める', () => {
  const storage = memoryStorage()
  const key = 'arknights-lab-notebook-v1:physical-arts-lab'
  for (const raw of ['{', 'null', '{"text":15}']) {
    storage.setItem(key, raw)
    assert.deepEqual(openLabNotebook(parent, storage).initial, { text: '', cursor: 0 })
    assert.equal(storage.getItem(key), raw)
  }
  storage.setItem(key, '{"text":"術","cursor":100}')
  assert.deepEqual(openLabNotebook(parent, storage).initial, { text: '術', cursor: 1 })
})

test('保存できない原稿をラボ移動後も保持し、再試行が成功したら未保存を解除する', () => {
  const blocked = {
    getItem() { throw new Error('blocked') },
    setItem() { throw new Error('blocked') },
  }
  const first = openLabNotebook(parent, blocked)
  assert.equal(first.save('下書き', 2), false)
  assert.equal(openLabNotebook(child, blocked).pending, false)
  const storage = memoryStorage()
  const retry = openLabNotebook(parent, storage)
  assert.equal(retry.pending, true)
  assert.deepEqual(retry.initial, { text: '下書き', cursor: 2 })
  assert.equal(retry.save('改稿', 1), true)
  assert.equal(openLabNotebook(parent, storage).pending, false)
  assert.deepEqual(openLabNotebook(parent, storage).initial, { text: '改稿', cursor: 1 })
})

test('別タブが保存した新しい本文をカーソル移動だけでは上書きしない', () => {
  const storage = memoryStorage()
  openLabNotebook(child, storage).save('初稿', 1)
  const previous = openLabNotebook(child, storage)
  openLabNotebook(child, storage).save('修正済み', 4)
  previous.save('初稿', 0)
  assert.deepEqual(openLabNotebook(child, storage).initial, { text: '修正済み', cursor: 4 })
})
