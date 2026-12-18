import assert from 'node:assert/strict'
import test from 'node:test'
import type { LabNote } from '../src/lib/labNotebook.ts'
import { isDiskNote, noteImages } from '../src/lib/labNotebookFile.ts'
import {
  NotebookConflict, openNotebookFiles, type NotebookSnapshot, type NotebookWrite,
} from '../src/lib/labNotebookSync.ts'

const lab = 'normal-elite-lab'
const blank: LabNote = { units: [{ text: '' }], active: 0, cursor: 0, imagePercent: 34 }
const image = { id: 1, name: 'グラフ.png', width: 400, height: 200 }
const original = {
  ...blank, units: [{ text: '旧ノート', image }],
  trash: [{ unit: { text: '削除済み', image: { ...image, id: 2 } }, slot: 0, deletedAt: 1 }],
}
const disk = { revision: 'v1', note: { ...blank, units: [{ text: '保存済み', image: { ...image, file: 'images/001.png' } }] } }

function fixture() {
  const values = new Map<string, string>()
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value) },
  }
  const writes: NotebookWrite[] = []
  const released: number[] = []
  let latest: NotebookSnapshot | null = null
  const access = {
    encode: async (id: number) => 'bytes-' + id,
    release: (ids: number[]) => { released.push(...ids) },
    write: async (request: NotebookWrite) => {
      writes.push(request)
      const note = structuredClone(request.note)
      for (const item of noteImages(note)) item.file ??= 'images/10' + item.id + '.png'
      assert.ok(isDiskNote(note))
      latest = { note, revision: 'rev-' + writes.length }
      return latest
    },
  }
  const open = (legacy: LabNote = blank, file = latest) => openNotebookFiles(lab, file, legacy, storage, access)
  return { open, access, writes, released, values, storage }
}

test('ファイルと未保存の下書きは本文・画像・ゴミ箱を保ち、不正なマーカーだけを除く', () => {
  const { open, values } = fixture()
  const mark = { start: 0, end: 2, color: 'mint' as const }
  const unit = { ...disk.note.units[0], marks: [mark, { ...mark, start: 2, end: 99 }] }
  const note = { ...blank, units: [unit], trash: [{ unit, slot: 1, deletedAt: 1 }] }
  const file = { ...disk, note }
  const expected = { ...unit, marks: [mark] }
  const fromFile = open(blank, file).start().initial
  assert.deepEqual(fromFile.units[0], expected)
  assert.deepEqual(fromFile.trash?.[0].unit, expected)
  values.set('arknights-lab-notebook-file-v1:' + lab, JSON.stringify(file))
  assert.deepEqual(open(blank, disk).start().initial, fromFile)
})

test('同じラボのスクリプトを保存してもラボノートの復旧用データを変更しない', async () => {
  const { access, values, storage } = fixture()
  const parent = 'physical-arts-lab'
  const key = 'arknights-lab-notebook-file-v1:' + parent
  const pending = JSON.stringify({ revision: null, note: original })
  values.set(key, pending)
  const script = openNotebookFiles(parent, null, blank, storage, access, 'script').start()
  assert.deepEqual(script.initial, blank)
  await script.save({ ...blank, units: [{ text: '台本' }] })
  assert.equal(values.get(key), pending)
  assert.equal(values.get('arknights-lab-script-file-v1:' + parent), 'saved')
  assert.deepEqual(openNotebookFiles(parent, null, blank, storage, access).start().initial, original)
})

test('初回の空ノートは操作位置が変わってもファイルを作らない', async () => {
  const { open, writes, values } = fixture()
  const session = open().start()
  assert.equal(session.pending, false)
  await session.save({ ...blank, imagePercent: 41 })
  assert.equal(writes.length, 0)
  assert.equal(values.size, 0)
  assert.deepEqual(open(blank, disk).start().initial, disk.note)
})

test('ブラウザー版の本文とゴミ箱の画像を一度だけ引き継ぎ、元データは消さない', async () => {
  const { open, writes, released, values } = fixture()
  const session = open(original).start()
  assert.ok(session.pending)
  await session.save(session.initial)
  assert.equal(writes[0].revision, null)
  assert.deepEqual(writes[0].images, [{ id: 1, data: 'bytes-1' }, { id: 2, data: 'bytes-2' }])
  assert.equal(session.fileFor(image), 'images/101.png')
  assert.deepEqual(released, [])
  assert.equal('file' in original.units[0].image, false)
  assert.deepEqual([...values.keys()], ['arknights-lab-notebook-file-v1:' + lab])
  const restored = open(original).start()
  assert.equal(restored.pending, false)
  assert.equal(restored.initial.trash?.[0].unit.image?.file, 'images/102.png')
  assert.equal(open(original, null).start().pending, false)
})

test('ファイルと既存のブラウザー版が両方あれば、明示的に追加するまで保存しない', async () => {
  const { open, writes } = fixture()
  const opening = open(original, disk)
  assert.ok(opening.conflict)
  assert.throws(() => opening.start(), NotebookConflict)
  assert.equal(writes.length, 0)
  const session = opening.start('append')
  assert.deepEqual(session.initial.units.map(unit => unit.text), ['保存済み', '旧ノート'])
  assert.equal(session.initial.trash?.[0].slot, 1)
  await session.save(session.initial)
  assert.equal(writes[0].revision, 'v1')
  assert.equal(writes[0].note.units[0].image?.file, 'images/001.png')
  assert.ok(isDiskNote(writes[0].note, true))
})

test('別の端末と画像IDが重なっても、送信中の編集を最新の版に続けて保存する', async () => {
  const { open, writes, released } = fixture()
  const session = open(blank, disk).start()
  const edited = { ...disk.note, units: [...disk.note.units, { text: '追加', image }] }
  await Promise.all([session.save(edited), session.save({ ...edited, cursor: 1 }), session.save({ ...edited, cursor: 2 })])
  assert.deepEqual(writes.map(write => write.revision), ['v1', 'rev-1'])
  assert.equal(writes[1].note.cursor, 2)
  assert.equal(writes[1].images.length, 0)
  assert.deepEqual(noteImages(writes[1].note).map(img => img.file), ['images/001.png', 'images/101.png'])
  assert.deepEqual(released, [1])
})

test('保存失敗後は同じ版なら復旧し、違う版なら確認なしに上書きしない', async () => {
  const { open, access, writes } = fixture()
  const success = access.write
  access.write = async () => { throw new Error('接続失敗') }
  const session = open(blank, disk).start()
  const edit = { ...blank, units: [{ text: '保留中' }] }
  await assert.rejects(session.save(edit), /接続失敗/)
  const retry = open(blank, disk).start()
  assert.ok(retry.pending)
  assert.deepEqual(retry.initial, edit)
  const changed = { ...disk, revision: 'v2' }
  assert.throws(() => open(blank, changed).start(), NotebookConflict)
  assert.equal(writes.length, 0)
  access.write = success
  await retry.save(retry.initial)
  assert.equal(open().start().initial.units[0].text, '保留中')
})

test('ページを閉じた直後に保存が完了しても同じノートを再追加しない', async () => {
  const { open, access } = fixture()
  const write = access.write
  access.write = async request => {
    await write(request)
    throw new Error('応答なし')
  }
  const note = { ...blank, units: [{ text: '保存済み' }] }
  await assert.rejects(open().start().save(note))
  const session = open().start()
  assert.deepEqual(session.initial, note)
  assert.equal(session.pending, false)
})
