import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { link, mkdir, mkdtemp, readFile, readdir, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { readLabNotebook, readLabNotebookImage, writeLabNotebook } from '../scripts/labNotebookFiles.mjs'

const lab = 'normal-elite-lab'
const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aP1sAAAAASUVORK5CYII='
const unit = (text, id) => id ? { text, image: { id, name: '比較.png', width: 1, height: 1 } } : { text }
const note = (...units) => ({ units, active: 0, cursor: 0, imagePercent: 34 })
const upload = (id, data = png) => ({ id, data })

async function setup(t) {
  const root = await mkdtemp(join(tmpdir(), 'lab-notebook-files-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const folder = join(root, 'lab')
  return {
    root, folder, json: join(folder, 'notebook.json'), md: join(folder, 'notebook.md'),
    read: () => readLabNotebook(folder, lab),
    image: file => readLabNotebookImage(folder, lab, file),
    write: (note, images = [], revision = null) => writeLabNotebook(folder, lab, { revision, note, images }),
  }
}

test('reads without creating a folder and writes JSON, readable Markdown and numbered binary images', async t => {
  const { root, json, md, read, write, image } = await setup(t)
  assert.deepEqual(await read(), { revision: null, note: null })
  assert.deepEqual(await readdir(root), [])
  const draft = note(unit('通常敵とエリート', 72), unit('続き'))
  const saved = await write(draft, [upload(72)])
  assert.equal(draft.units[0].image.file, undefined)
  assert.equal(saved.note.units[0].image.id, 72)
  assert.equal(saved.note.units[0].image.file, 'images/001.png')
  const bytes = await readFile(json)
  assert.equal(saved.revision, createHash('sha256').update(bytes).digest('hex'))
  const data = JSON.parse(bytes)
  assert.equal(data.version, 1)
  assert.equal(data.lab, lab)
  assert.deepEqual(data.note, saved.note)
  assert.deepEqual(await read(), saved)
  const markdown = await readFile(md, 'utf8')
  assert.ok(markdown.includes('通常敵とエリート') && markdown.includes('images/001.png') && markdown.includes('続き'))
  assert.deepEqual(await image('images/001.png'), { bytes: Buffer.from(png, 'base64'), type: 'image/png' })
})

test('preserves text markers in notebook.json, including deleted units and edits to markers alone', async t => {
  const { read, write } = await setup(t)
  const draft = note({ text: '物理と術', marks: [{ start: 0, end: 2, color: 'yellow' }] })
  draft.trash = [{ slot: 1, deletedAt: 1, unit: { text: '術優勢', marks: [{ start: 0, end: 1, color: 'pink' }] } }]
  const saved = await write(draft)
  assert.deepEqual((await read()).note, draft)
  draft.units[0].marks[0].color = 'mint'
  const updated = await write(draft, [], saved.revision)
  assert.notEqual(updated.revision, saved.revision)
  assert.deepEqual((await read()).note, draft)
})

test('identifies JPEG, WebP and GIF by signature and shares duplicate references', async t => {
  const { write, image } = await setup(t)
  const signatures = [
    [2, 'ffd8ffe0', 'images/001.jpg', 'image/jpeg'],
    [7, '524946460000000057454250', 'images/002.webp', 'image/webp'],
    [9, '474946383961', 'images/003.gif', 'image/gif'],
  ]
  const draft = note(unit('A', 2), unit('B', 7), unit('C', 9), unit('D', 2))
  const saved = await write(draft, signatures.map(([id, hex]) => upload(id, Buffer.from(hex, 'hex').toString('base64'))))
  for (const [, hex, path, type] of signatures) assert.deepEqual(await image(path), { type, bytes: Buffer.from(hex, 'hex') })
  assert.equal(saved.note.units[3].image.file, 'images/001.jpg')
  assert.deepEqual((await write(saved.note, [], saved.revision)).note, saved.note)
})

test('other browsers may reassign IDs without changing file identity and deleted paths stay unused', async t => {
  const { write, image } = await setup(t)
  const first = await write(note(unit('初回', 7)), [upload(7)])
  const imported = structuredClone(first.note)
  imported.units[0].image.id = 1
  imported.units.push(unit('追加', 7))
  const edited = await write(imported, [upload(7)], first.revision)
  assert.deepEqual(edited.note.units.map(unit => unit.image.file), ['images/001.png', 'images/002.png'])
  const empty = await write(note(unit('空')), [], edited.revision)
  const last = await write(note(unit('新規', 1)), [upload(1)], empty.revision)
  assert.equal(last.note.units[0].image.file, 'images/003.png')
  await assert.rejects(image('images/001.png'), { status: 404 })
})

test('preserves trash images for restoration, omits them in Markdown and only cleans up owned files', async t => {
  const { folder, md, write, image } = await setup(t)
  const images = join(folder, 'images')
  await mkdir(images, { recursive: true })
  await writeFile(join(images, '001.png'), 'unrelated')
  const saved = await write(note(unit('A', 88), unit('削除した文章', 99)), [upload(88), upload(99)])
  const draft = note(saved.note.units[0])
  draft.trash = [{ slot: 1, unit: saved.note.units[1], deletedAt: 1700000000000 }]
  const removed = await write(draft, [], saved.revision)
  assert.doesNotMatch(await readFile(md, 'utf8'), /削除した文章|003\.png/)
  assert.equal((await image('images/003.png')).type, 'image/png')
  const restored = await write(saved.note, [], removed.revision)
  assert.match(await readFile(md, 'utf8'), /003\.png/)
  await writeFile(join(images, '002.png'), 'external replacement')
  await write(note(unit('完了')), [], restored.revision)
  assert.equal(await readFile(join(images, '001.png'), 'utf8'), 'unrelated')
  assert.equal(await readFile(join(images, '002.png'), 'utf8'), 'external replacement')
  await assert.rejects(readFile(join(images, '003.png')), { code: 'ENOENT' })
  await assert.rejects(image('images/001.png'), { status: 404 })
})

test('rejects unknown references and malformed uploads without leaving partial files or changing the note', async t => {
  const { folder, md, read, write, image } = await setup(t)
  const saved = await write(note(unit('保存済み', 5)), [upload(5)])
  const before = await readFile(md)
  const attempt = note(unit('偽の画像', 6))
  attempt.units[0].image.file = 'images/002.png'
  await assert.rejects(write(attempt, [], saved.revision), { status: 400 })
  await assert.rejects(image('../notebook.json'), { status: 400 })
  const draft = note(unit('A', 10), unit('B', 11))
  for (const invalid of [upload(10), upload(11, png + '?'), upload(11, 'YWJj')]) {
    await assert.rejects(write(draft, [upload(10), invalid], saved.revision), { status: 400 })
  }
  assert.deepEqual(await read(), saved)
  assert.deepEqual(await readFile(md), before)
  assert.deepEqual(await readdir(join(folder, 'images')), ['001.png'])
  assert.deepEqual((await readdir(folder)).sort(), ['images', 'notebook.json', 'notebook.md'])
})

test('only one writer can commit against a revision, including first save', async t => {
  const { md, read, write } = await setup(t)
  const results = await Promise.allSettled([write(note(unit('A'))), write(note(unit('B')))])
  const [winner] = results.filter(result => result.status === 'fulfilled')
  assert.equal(results.filter(result => result.reason?.status === 409).length, 1)
  assert.deepEqual(await read(), winner.value)
  assert.ok((await readFile(md, 'utf8')).includes(winner.value.note.units[0].text))
  await assert.rejects(write(note(unit('stale'))), { status: 409 })
  const updated = await write(note(unit('updated')), [], winner.value.revision)
  await assert.rejects(write(note(unit('stale')), [], winner.value.revision), { status: 409 })
  assert.deepEqual(await read(), updated)
})

test('refuses corrupt, mismatched or missing source files without replacing existing data', async t => {
  const { folder, json, md, read, write } = await setup(t)
  await mkdir(folder)
  await writeFile(md, 'keep')
  await assert.rejects(write(note(unit('new'))), { status: 500 })
  for (const contents of ['{', JSON.stringify({ version: 1, lab: 'physical-arts-lab', note: note(unit('wrong')) })]) {
    await writeFile(json, contents)
    await assert.rejects(read(), { status: 500 })
    await assert.rejects(write(note(unit('new'))), { status: 500 })
    assert.equal(await readFile(json, 'utf8'), contents)
  }
  assert.equal(await readFile(md, 'utf8'), 'keep')
})

test('does not follow redirected image directories or hardlinked note files', async t => {
  const { root, folder, json, read, write } = await setup(t)
  const other = join(root, 'other')
  await mkdir(other)
  await mkdir(folder)
  await symlink(other, join(folder, 'images'), process.platform === 'win32' ? 'junction' : 'dir')
  await assert.rejects(write(note(unit('A', 1)), [upload(1)]), { status: 500 })
  assert.deepEqual(await readdir(other), [])
  const external = join(other, 'other.json')
  await writeFile(external, JSON.stringify({ version: 1, lab, note: note(unit('private')) }))
  await link(external, json)
  await assert.rejects(read(), { status: 500 })
})
