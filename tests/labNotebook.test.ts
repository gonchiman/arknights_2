import assert from 'node:assert/strict'
import test from 'node:test'
import {
  addNotebookImages, addNotebookUnit, clampImagePercent, editNotebookText, markNotebookText, openLabNotebook,
  removeNotebookUnit, restoreNotebookUnit, swapNotebookUnits,
} from '../src/lib/labNotebook.ts'

const parent = 'physical-arts-lab'
const child = 'normal-elite-lab'
const previousKey = 'arknights-lab-notebook-v1:physical-arts-lab'
const key = 'arknights-lab-notebook-v2:physical-arts-lab'
const empty = { units: [{ text: '' }], active: 0, cursor: 0, imagePercent: 34 }
const all = { id: 1, name: '全敵.png', width: 1920, height: 1080 }
const elite = { id: 2, name: 'エリート＋ボス.png', width: 1280, height: 720 }

function memoryStorage() {
  const records = new Map<string, string>()
  return {
    records,
    getItem: (key: string) => records.get(key) ?? null,
    setItem: (key: string, value: string) => { records.set(key, value) },
  }
}

test('スクリプトは旧ノートを引き継がず、本文・画像・マーカー・ゴミ箱を独立して保存する', () => {
  const storage = memoryStorage()
  storage.setItem(previousKey, JSON.stringify({ text: '旧ノート' }))
  const script = openLabNotebook(parent, storage, 'script')
  assert.deepEqual(script.initial, empty)
  const analysis = { ...empty, units: [{ text: '分析', image: all }] }
  assert.ok(openLabNotebook(parent, storage).save(analysis))
  const line = markNotebookText({ text: '台詞', image: elite }, 0, 2, 'mint')
  const draft = removeNotebookUnit({ ...empty, imagePercent: 52, units: [line, { text: 'カット' }] }, 1)
  assert.ok(script.save(draft))
  assert.deepEqual(openLabNotebook(parent, storage, 'script').initial, draft)
  assert.deepEqual(openLabNotebook(parent, storage).initial, analysis)
})

test('未記入のラボは空のユニット1つで始まり、開いただけでは保存しない', () => {
  const storage = memoryStorage()
  assert.deepEqual(openLabNotebook(parent, storage).initial, empty)
  assert.equal(storage.records.size, 0)
})

test('マーカーを重ねると選択範囲だけが塗り替わり、同色の隣接部分がつながる', () => {
  const base = { text: '物理と術の比較', image: all }
  const first = markNotebookText(base, 0, 6, 'yellow')
  const second = markNotebookText(first, 2, 4, 'pink')
  assert.deepEqual(second.marks, [
    { start: 0, end: 2, color: 'yellow' }, { start: 2, end: 4, color: 'pink' }, { start: 4, end: 6, color: 'yellow' },
  ])
  assert.deepEqual(markNotebookText(second, 1, 5, 'yellow'), first)
  assert.deepEqual(first.marks, [{ start: 0, end: 6, color: 'yellow' }])
  assert.equal(markNotebookText(first, 2, 4, 'yellow'), first)
  const erased = markNotebookText(second, 1, 5, null)
  assert.deepEqual(erased.marks, [{ start: 0, end: 1, color: 'yellow' }, { start: 5, end: 6, color: 'yellow' }])
  assert.equal(markNotebookText(erased, 1, 5, null), erased)
  assert.deepEqual(markNotebookText(erased, 0, 7, null), base)
})

test('同じ文字が続くときは編集後の入力位置からマーカー前後の増減を区別する', () => {
  const unit = markNotebookText({ text: 'ああああ' }, 1, 3, 'mint')
  for (const [cursor, start, end] of [[1, 2, 4], [2, 2, 4], [3, 1, 4], [4, 1, 3], [5, 1, 3]]) {
    assert.deepEqual(editNotebookText(unit, 'あああああ', cursor).marks, [{ start, end, color: 'mint' }])
  }
  assert.deepEqual(editNotebookText(unit, 'あああ', 0).marks, [{ start: 0, end: 2, color: 'mint' }])
  assert.deepEqual(editNotebookText(unit, 'あああ', 3).marks, unit.marks)
})

test('本文と画像を保ち、マーカー内部の編集・色をまたぐ置換・全消去に追従する', () => {
  const base = { text: '物理優勢と術優勢', image: all }
  const unit = markNotebookText(markNotebookText(base, 0, 4, 'pink'), 5, 8, 'yellow')
  assert.equal(editNotebookText(unit, base.text, 0), unit)
  assert.deepEqual(editNotebookText(unit, '物理が優勢と術優勢', 3).marks,
    [{ start: 0, end: 5, color: 'pink' }, { start: 6, end: 9, color: 'yellow' }])
  assert.deepEqual(editNotebookText(unit, '物理\n術優勢', 3).marks,
    [{ start: 0, end: 2, color: 'pink' }, { start: 3, end: 6, color: 'yellow' }])
  assert.deepEqual(editNotebookText(unit, '物理で優勢', 3).marks,
    [{ start: 0, end: 2, color: 'pink' }, { start: 3, end: 5, color: 'yellow' }])
  assert.deepEqual(editNotebookText(unit, '物理優勢と同じ', 7).marks, [{ start: 0, end: 4, color: 'pink' }])
  assert.deepEqual(editNotebookText(unit, '', 0), { text: '', image: all })
  assert.deepEqual(editNotebookText({ text: '', placeholder: true }, '新規', 2), { text: '新規' })
})

test('旧ノートにもマーカーを付けられ、画像の差し替え・入れ替え・ゴミ箱・再読込でも残る', () => {
  const storage = memoryStorage()
  storage.setItem(previousKey, JSON.stringify({ text: 'メモ📖' }))
  const note = openLabNotebook(parent, storage)
  const unit = markNotebookText(note.initial.units[0], 2, 4, 'mint')
  const filled = addNotebookImages({ ...note.initial, units: [unit] }, [all])
  const replaced = addNotebookImages(filled, [elite], 0)
  const swapped = swapNotebookUnits(addNotebookUnit(replaced), 0, 1)
  assert.deepEqual(swapped.units[1], { ...unit, image: elite })
  assert.equal(note.save(removeNotebookUnit(swapped, 1)), true)
  const loaded = openLabNotebook(parent, storage).initial
  const restored = restoreNotebookUnit(loaded, loaded.trash![0])
  assert.deepEqual(restored.units, swapped.units)
  assert.equal(note.save(restored), true)
  assert.deepEqual(openLabNotebook(parent, storage).initial, restored)
})

test('不正な範囲・色や絵文字を分断するマーカーだけを除き、本文とゴミ箱を保持する', () => {
  const storage = memoryStorage()
  const marks = [{ start: 1, end: 3, color: 'yellow' }]
  const unit = { text: '前📖後', image: all, marks: [
    null, ...marks, { start: 0, end: 1, color: 'blue' }, { start: 2, end: 4, color: 'pink' },
    { start: -1, end: 1, color: 'pink' }, { start: 3, end: 5, color: 'yellow' }, { start: 1, end: 4, color: 'mint' },
  ] }
  const raw = JSON.stringify({ ...empty, units: [unit, { text: 'あ', marks: {} }], trash: [{ unit, slot: 0, deletedAt: 42 }] })
  storage.setItem(key, raw)
  const loaded = openLabNotebook(parent, storage).initial
  assert.deepEqual(loaded.units, [{ ...unit, marks }, { text: 'あ' }])
  assert.deepEqual(loaded.trash![0].unit, loaded.units[0])
  assert.equal(storage.getItem(key), raw)
  for (const [start, end] of [[1, 1], [2, 3], [0, 2], [-1, 1], [0, 5], [0.5, 1]]) {
    assert.equal(markNotebookText(loaded.units[0], start, end, 'pink'), loaded.units[0])
  }
  assert.deepEqual(editNotebookText(loaded.units[0], '前📘後', 3), { text: '前📘後', image: all })
})

test('別タブでマーカーだけが変更された場合も競合を検知する', () => {
  const storage = memoryStorage()
  const unit = { text: '台本' }
  const base = { ...empty, units: [unit] }
  openLabNotebook(parent, storage).save(base)
  const previous = openLabNotebook(parent, storage)
  const newer = { ...base, units: [markNotebookText(unit, 0, 2, 'pink')] }
  openLabNotebook(parent, storage).save(newer)
  const draft = { ...base, units: [markNotebookText(unit, 0, 2, 'mint')] }
  assert.equal(previous.save(draft), false)
  assert.equal(previous.conflict, true)
  assert.deepEqual(JSON.parse(storage.getItem(key)!), newer)
  storage.setItem(key, JSON.stringify(base))
  assert.equal(previous.save(draft), true)
})

test('空のユニットを続けて追加でき、末尾の入力位置と比率を含めて復元する', () => {
  const storage = memoryStorage()
  const draft = { ...empty, units: [{ text: '本文', image: all }], cursor: 2, imagePercent: 48 }
  const next = addNotebookUnit(addNotebookUnit(draft))
  assert.deepEqual(next, {
    units: [{ text: '本文', image: all }, { text: '' }, { text: '' }],
    active: 2, cursor: 0, imagePercent: 48,
  })
  assert.equal(draft.units.length, 1)
  assert.equal(openLabNotebook(parent, storage).save(next), true)
  const restored = openLabNotebook(parent, storage).initial
  assert.deepEqual(restored, next)
  const filled = addNotebookImages(restored, [elite], 1)
  assert.deepEqual(filled.units, [draft.units[0], { text: '', image: elite }, { text: '' }])
})

test('離れた2つのユニットを画像と本文ごと入れ替え、編集位置と幅も保存する', () => {
  const storage = memoryStorage()
  const units = [{ text: '先頭', image: all }, { text: '中央' }, { text: '末尾', image: elite }]
  const draft = { units, active: 2, cursor: 2, imagePercent: 62 }
  const swapped = swapNotebookUnits(draft, 0, 2)
  assert.deepEqual(swapped, { ...draft, units: [units[2], units[1], units[0]], active: 0 })
  assert.equal(units[0].image, all)
  assert.equal(openLabNotebook(parent, storage).save(swapped), true)
  const loaded = openLabNotebook(parent, storage).initial
  assert.deepEqual(loaded, swapped)
  assert.deepEqual(swapNotebookUnits(loaded, 0, 2), draft)
  assert.equal(swapNotebookUnits({ ...draft, active: 1 }, 0, 2).active, 1)
})

test('同じ位置や範囲外を選んでも変更せず、空のユニットも入れ替えられる', () => {
  const note = addNotebookUnit({ ...empty, units: [{ text: '原稿' }] })
  assert.equal(swapNotebookUnits(note, 0, 0), note)
  assert.equal(swapNotebookUnits(note, -1, 1), note)
  assert.equal(swapNotebookUnits(note, 0, 2), note)
  assert.deepEqual(swapNotebookUnits(note, 1, 0).units, [{ text: '' }, { text: '原稿' }])
})

test('ゴミ箱にあるユニットの元の位置を維持し、入れ替えた順で前後に復元する', () => {
  const units = [{ text: 'A' }, { text: 'B', image: all }, { text: 'C' }, { text: 'D', image: elite }]
  const deleted = removeNotebookUnit(removeNotebookUnit({ ...empty, units }, 1), 1)
  const swapped = swapNotebookUnits(deleted, 0, 1)
  assert.equal(swapped.trash, deleted.trash)
  const [c, b] = swapped.trash!
  const restored = restoreNotebookUnit(restoreNotebookUnit(swapped, b), c)
  assert.deepEqual(restored.units, [units[3], units[1], units[2], units[0]])
})

test('途中のユニットの削除後も前後の画像と本文、編集中の位置を復元する', () => {
  const storage = memoryStorage()
  const draft = {
    units: [{ text: '全体', image: all }, { text: '不要' }, { text: 'エリート', image: elite }],
    active: 2, cursor: 3, imagePercent: 50,
  }
  const next = removeNotebookUnit(draft, 1, 123)
  assert.deepEqual(next, {
    ...draft, units: [draft.units[0], draft.units[2]], active: 1,
    trash: [{ unit: draft.units[1], slot: 1, deletedAt: 123 }],
  })
  assert.equal(draft.units.length, 3)
  assert.equal(openLabNotebook(parent, storage).save(next), true)
  const loaded = openLabNotebook(parent, storage).initial
  assert.deepEqual(loaded, next)
  assert.deepEqual(openLabNotebook(child, storage).initial, empty)
  const entry = loaded.trash![0]
  const restored = restoreNotebookUnit(loaded, entry)
  assert.deepEqual(restored, { ...draft, active: 1, cursor: 0 })
  assert.equal(restoreNotebookUnit(restored, entry), restored)
})

test('編集中のユニットを削除すると次のユニット、末尾なら前のユニットの先頭へ移る', () => {
  const draft = { ...empty, units: [{ text: '先頭' }, { text: '途中', image: all }, { text: '末尾' }], active: 1, cursor: 2 }
  const next = removeNotebookUnit(draft, 1)
  assert.deepEqual(next.units, [draft.units[0], draft.units[2]])
  assert.equal(next.active, 1)
  assert.equal(next.cursor, 0)
  const last = removeNotebookUnit({ ...next, cursor: 1 }, 1)
  assert.deepEqual(last.units, [draft.units[0]])
  assert.equal(last.active, 0)
  assert.equal(last.cursor, 0)
})

test('最後の1つを削除すると幅を保って空のユニットに戻り、範囲外の削除は無視する', () => {
  const draft = { ...empty, units: [{ text: '下書き', image: all }], cursor: 2, imagePercent: 41 }
  assert.equal(removeNotebookUnit(draft, -1), draft)
  assert.equal(removeNotebookUnit(draft, 1), draft)
  const deleted = removeNotebookUnit(draft, 0)
  assert.deepEqual(deleted.units, [{ text: '', placeholder: true }])
  assert.equal(deleted.imagePercent, 41)
  assert.equal(removeNotebookUnit(deleted, 0), deleted)
  assert.deepEqual(restoreNotebookUnit(deleted, deleted.trash![0]), { ...draft, cursor: 0 })
  const edited = addNotebookImages(deleted, [elite], 0)
  assert.deepEqual(restoreNotebookUnit(edited, edited.trash![0]).units,
    [...draft.units, { text: '', image: elite }])
})

test('連続削除後に末尾を追記し、再読み込み後に任意の順で復元しても並びを保つ', () => {
  const storage = memoryStorage()
  const units = [{ text: 'A' }, { text: 'B', image: all }, { text: 'C', image: elite }, { text: 'D' }]
  let note = removeNotebookUnit({ ...empty, units }, 1, 111)
  note = removeNotebookUnit(note, 1, 111)
  note = removeNotebookUnit(note, 0, 111)
  note = addNotebookUnit(note)
  assert.equal(openLabNotebook(parent, storage).save(note), true)
  note = openLabNotebook(parent, storage).initial
  for (const label of ['B', 'A', 'C']) {
    note = restoreNotebookUnit(note, note.trash!.find(entry => entry.unit.text === label)!)
  }
  assert.deepEqual(note.units, [...units, { text: '' }])
  assert.equal(note.trash, undefined)
})

test('最後の削除で生じた空欄の後に追加したユニットは、削除・復元後もゴミ箱から消えない', () => {
  const storage = memoryStorage()
  const original = { ...empty, units: [{ text: '初稿' }] }
  const deleted = removeNotebookUnit(original, 0)
  const appended = addNotebookImages(deleted, [all, elite], 'append')
  const removed = removeNotebookUnit(removeNotebookUnit(appended, 2), 1)
  const restored = restoreNotebookUnit(removed, removed.trash![2])
  assert.equal(openLabNotebook(parent, storage).save(restored), true)
  const loaded = openLabNotebook(parent, storage).initial
  assert.deepEqual(loaded.units, [...original.units, { text: '' }])
  assert.deepEqual(loaded.trash!.map(entry => entry.unit.image), [all, elite])
})

test('ゴミ箱への移動を保存できない場合も以前の記録を壊さず再試行できる', () => {
  const storage = memoryStorage()
  const draft = { ...empty, units: [{ text: '原稿', image: all }] }
  openLabNotebook(parent, storage).save(draft)
  const blocked = openLabNotebook(parent, { ...storage, setItem() { throw new Error('full') } })
  const next = removeNotebookUnit(blocked.initial, 0)
  assert.equal(blocked.save(next), false)
  assert.deepEqual(JSON.parse(storage.getItem(key)!), draft)
  const retry = openLabNotebook(parent, storage)
  assert.deepEqual(retry.initial, next)
  assert.equal(retry.save(retry.initial), true)
  const loaded = openLabNotebook(parent, storage).initial
  assert.deepEqual(restoreNotebookUnit(loaded, loaded.trash![0]), draft)
})

test('別タブでゴミ箱だけ変更された場合も古いタブの編集で上書きしない', () => {
  const storage = memoryStorage()
  const deleted = removeNotebookUnit({ ...empty, units: [{ text: '残す' }, { text: '削除', image: elite }] }, 1)
  openLabNotebook(parent, storage).save(deleted)
  const older = openLabNotebook(parent, storage)
  const cleared = { ...empty, units: deleted.units }
  openLabNotebook(parent, storage).save(cleared)
  const next = restoreNotebookUnit(older.initial, older.initial.trash![0])
  assert.equal(older.save(next), false)
  assert.equal(older.conflict, true)
  assert.deepEqual(JSON.parse(storage.getItem(key)!), cleared)
  storage.setItem(key, JSON.stringify(deleted))
  assert.equal(older.save(next), true)
})

test('ゴミ箱の不正な記録だけを無視して原稿と復元できる記録を残す', () => {
  const storage = memoryStorage()
  const deleted = removeNotebookUnit({ ...empty, units: [{ text: '本文', image: all }] }, 0)
  const entry = deleted.trash![0]
  storage.setItem(key, JSON.stringify({
    ...deleted, trash: [null, { ...entry, slot: -1 }, { ...entry, deletedAt: 'x' }, entry, entry],
  }))
  assert.deepEqual(openLabNotebook(parent, storage).initial, deleted)
})

test('旧版の本文とカーソルを最初のユニットに引き継ぎ、画像を付けても元の記録を残す', () => {
  const storage = memoryStorage()
  const text = '物理と術\n  台本 📖'
  const previous = JSON.stringify({ text, cursor: 3 })
  storage.setItem(previousKey, previous)
  const note = openLabNotebook(parent, storage)
  assert.deepEqual(note.initial, { ...empty, units: [{ text }], cursor: 3 })
  assert.equal(storage.getItem(key), null)
  const next = addNotebookImages(note.initial, [all])
  assert.deepEqual(next, { ...empty, units: [{ text, image: all }], cursor: 3 })
  assert.equal(note.save(next), true)
  assert.deepEqual(openLabNotebook(parent, storage).initial, next)
  assert.equal(storage.getItem(previousKey), previous)
})

test('複数画像を選択順に追加し、本文を保ったまま最後の新規ユニットへ移る', () => {
  const draft = { ...empty, units: [{ text: '初稿' }], cursor: 2, imagePercent: 45 }
  assert.equal(addNotebookImages(draft, []), draft)
  const next = addNotebookImages(draft, [all, elite])
  assert.deepEqual(next, {
    units: [{ text: '初稿', image: all }, { text: '', image: elite }],
    active: 1, cursor: 0, imagePercent: 45,
  })
  assert.deepEqual(draft.units, [{ text: '初稿' }])
  assert.deepEqual(addNotebookImages(addNotebookImages(draft, [all]), [elite]), next)
})

test('画像領域に1枚ドロップすると、そのユニットの画像だけが変わる', () => {
  const draft = {
    units: [{ text: '1枚目' }, { text: '2枚目', image: elite }],
    active: 1, cursor: 2, imagePercent: 46,
  }
  const filled = addNotebookImages(draft, [all], 0)
  assert.deepEqual(filled, { ...draft, units: [{ text: '1枚目', image: all }, draft.units[1]] })
  const replaced = addNotebookImages(filled, [elite], 0)
  assert.deepEqual(replaced, { ...draft, units: [{ text: '1枚目', image: elite }, draft.units[1]] })
  assert.equal(filled.units[0].image, all)
  const storage = memoryStorage()
  assert.equal(openLabNotebook(parent, storage).save(replaced), true)
  assert.deepEqual(openLabNotebook(parent, storage).initial, replaced)
})

test('下部へのドロップは空の画像領域を残し、新しいユニットに追加する', () => {
  const draft = { ...empty, units: [{ text: '下書き' }] }
  const next = addNotebookImages(draft, [all], 'append')
  assert.deepEqual(next.units, [draft.units[0], { image: all, text: '' }])
  assert.equal(next.active, 1)
})

test('複数枚のドロップでは既存の画像と本文を維持し、空のドロップ先のみ1枚目を使う', () => {
  const draft = { ...empty, units: [{ text: '元の本文', image: all }, { text: '続き' }] }
  const added = addNotebookImages(draft, [elite, all], 0)
  assert.deepEqual(added.units, [...draft.units, { image: elite, text: '' }, { image: all, text: '' }])
  const filled = addNotebookImages(draft, [elite, all], 1)
  assert.deepEqual(filled.units, [draft.units[0], { image: elite, text: '続き' }, { image: all, text: '' }])
  assert.equal(filled.active, 2)
})

test('ラボごとに画像と本文、編集中のユニット、カーソル、画像領域の幅を復元する', () => {
  const storage = memoryStorage()
  const script = {
    units: [{ text: '先頭', image: all }, { text: '絞り込んだ結果', image: elite }],
    active: 1, cursor: 5, imagePercent: 55,
  }
  const other = { ...empty, units: [{ text: '通常敵' }], cursor: 1, imagePercent: 37 }
  assert.equal(openLabNotebook(parent, storage).save(script), true)
  assert.deepEqual(openLabNotebook(child, storage).initial, empty)
  assert.equal(openLabNotebook(child, storage).save(other), true)
  assert.deepEqual(openLabNotebook(parent, storage).initial, script)
  assert.equal(openLabNotebook(parent, storage).save(empty), true)
  assert.deepEqual(openLabNotebook(parent, storage).initial, empty)
  assert.deepEqual(openLabNotebook(child, storage).initial, other)
})

test('読み込めない旧版・新版や破損した画像情報は、開いただけでは上書きしない', () => {
  for (const [name, values] of [
    [previousKey, ['{', 'null', '{"text":15}']],
    [key, ['{', 'null', '{"units":[]}', '{"units":[null]}', '{"units":[{"text":15}]}',
      ...[{ ...all, id: 0 }, { ...all, name: null }, { ...all, width: -1 }, { ...all, height: 0.5 }]
        .map(image => JSON.stringify({ units: [{ text: '台本', image }] })),
    ]],
  ] as const) {
    const storage = memoryStorage()
    for (const raw of values) {
      storage.setItem(name, raw)
      assert.deepEqual(openLabNotebook(parent, storage).initial, empty)
      assert.equal(storage.getItem(name), raw)
    }
  }
})

test('選択ユニットとカーソルを範囲内に収め、画像領域の幅を30〜70％に制限する', () => {
  const storage = memoryStorage()
  storage.setItem(previousKey, '{"text":"術","cursor":100}')
  assert.equal(openLabNotebook(parent, storage).initial.cursor, 1)
  const units = [{ text: '先頭' }, { text: '術' }]
  storage.setItem(key, JSON.stringify({ units, active: 1, cursor: 90, imagePercent: 76 }))
  assert.deepEqual(openLabNotebook(parent, storage).initial, { units, active: 1, cursor: 1, imagePercent: 70 })
  storage.setItem(key, JSON.stringify({ units, active: 3, cursor: -1, imagePercent: '無効' }))
  assert.deepEqual(openLabNotebook(parent, storage).initial, { ...empty, units })
  assert.equal(clampImagePercent(15), 30)
  assert.equal(clampImagePercent(41.6), 42)
})

test('保存できない原稿をラボ移動後も保持し、再試行が成功したら未保存を解除する', () => {
  const blocked = {
    getItem() { throw new Error('blocked') },
    setItem() { throw new Error('blocked') },
  }
  const draft = { ...empty, units: [{ text: '下書き', image: all }], cursor: 2, imagePercent: 38 }
  assert.equal(openLabNotebook(parent, blocked).save(draft), false)
  assert.equal(openLabNotebook(parent, blocked, 'script').pending, false)
  assert.equal(openLabNotebook(child, blocked).pending, false)
  const storage = memoryStorage()
  const retry = openLabNotebook(parent, storage)
  assert.equal(retry.pending, true)
  assert.deepEqual(retry.initial, draft)
  assert.equal(retry.save(retry.initial), true)
  assert.equal(openLabNotebook(parent, storage).pending, false)
  assert.deepEqual(openLabNotebook(parent, storage).initial, draft)
})

test('別タブが保存した新しい本文や画像をカーソル移動や幅変更だけでは上書きしない', () => {
  const storage = memoryStorage()
  openLabNotebook(child, storage).save({ ...empty, units: [{ text: '初稿' }], cursor: 1 })
  const previous = openLabNotebook(child, storage)
  const newer = { ...empty, units: [{ text: '修正済み', image: elite }], cursor: 4 }
  openLabNotebook(child, storage).save(newer)
  previous.save({ ...previous.initial, cursor: 0 })
  previous.save({ ...previous.initial, imagePercent: 50 })
  assert.deepEqual(openLabNotebook(child, storage).initial, newer)
})

test('別タブが画像を追加した後に古いタブで編集しても上書きせず、移動後も原稿を保持する', () => {
  const storage = memoryStorage()
  const older = openLabNotebook(parent, storage)
  const newer = addNotebookImages(empty, [all, elite])
  openLabNotebook(parent, storage).save(newer)
  const draft = { ...empty, units: [{ text: '別の原稿' }] }
  assert.equal(older.save(draft), false)
  assert.equal(older.conflict, true)
  const retry = openLabNotebook(parent, storage)
  assert.deepEqual(retry.initial, draft)
  assert.equal(retry.save(retry.initial), false)
  assert.deepEqual(JSON.parse(storage.getItem(key)!), newer)
  storage.records.delete(key)
  assert.equal(retry.save(retry.initial), true)
})
