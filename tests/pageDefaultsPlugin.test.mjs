import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { pageDefaultsPlugin } from '../scripts/pageDefaultsPlugin.mjs'

const initial = {
  bubbles: { groups: ['normal', 'elite'], limit: 'all', focus: { defense: 100, resistance: 10 } },
  conversion: { enemies: ['normal', 'elite'], resistance: 40, mode: 'chart' },
  'operator-sd': { query: '', profession: 'ALL', rarity: 'ALL', operatorId: 'char_002_amiya' },
}
const update = {
  page: 'bubbles', previous: initial.bubbles,
  value: { groups: ['boss'], limit: 'all', focus: { defense: 3000, resistance: 90 } },
}

async function setup(t) {
  const root = await mkdtemp(join(tmpdir(), 'arknights-page-defaults-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  await mkdir(join(root, 'src', 'data'), { recursive: true })
  const file = join(root, 'src', 'data', 'pageDefaults.json')
  await writeFile(file, JSON.stringify(initial))
  const plugin = pageDefaultsPlugin()
  assert.equal(plugin.apply, 'serve')
  assert.equal(plugin.configurePreviewServer, undefined)
  const publicDir = fileURLToPath(new URL('../public/', import.meta.url))
  const stack = []
  plugin.configureServer({
    config: { base: '/arknights_2/', root, publicDir },
    middlewares: { stack, use: handle => stack.push({ handle }) },
  })
  const server = createServer((req, res) => {
    void stack[0].handle(req, res, () => { res.statusCode = 404; res.end() })
  })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  t.after(() => new Promise(resolve => { server.close(resolve); server.closeAllConnections() }))
  const origin = 'http://127.0.0.1:' + server.address().port
  const url = origin + '/arknights_2/__local/page-defaults'
  const headers = { 'X-Arknights-Local-Write': '1' }
  const post = (body, extra) => fetch(url, {
    method: 'POST', headers: { ...headers, Origin: origin, 'Content-Type': 'application/json', ...extra },
    body: JSON.stringify(body),
  })
  return { url, headers, file, post }
}

test('初期値管理は開発用の同一オリジンの固定パスだけを使う', async t => {
  const { url, headers, file, post } = await setup(t)
  assert.equal((await fetch(url.replace('/arknights_2', ''), { headers })).status, 404)
  assert.equal((await fetch(url)).status, 403)
  assert.equal((await fetch(url + '?file=other.json', { headers })).status, 400)
  assert.equal((await post(update, { Origin: 'https://example.org' })).status, 403)
  assert.equal((await post(update, { 'Content-Type': 'text/plain' })).status, 400)
  assert.equal((await post({ ...update, page: '__proto__' })).status, 400)
  assert.equal((await post({ ...update, file: 'other.json' })).status, 400)
  assert.equal((await post('x'.repeat(4096))).status, 413)
  assert.deepEqual(JSON.parse(await readFile(file, 'utf8')), initial)
})

test('表示区分、集計版の座標、表示範囲、術耐性の不正な指定を保存しない', async t => {
  const { file, post } = await setup(t)
  for (const patch of [
    { groups: [] }, { groups: ['normal', 'elite'] }, { limit: 2000 },
    { focus: { defense: 3000, resistance: 91 } },
  ]) assert.equal((await post({ ...update, value: { ...update.value, ...patch } })).status, 400)
  for (const patch of [
    { resistance: 101 }, { resistance: -1 }, { resistance: 1.5 }, { mode: 'other' },
    { enemies: [] }, { enemies: ['normal', 'normal'] }, { enemies: [['normal', 'elite']] },
    { enemies: ['boss'] }, { scope: 'all' },
  ]) assert.equal((await post({
    page: 'conversion', previous: initial.conversion, value: { ...initial.conversion, ...patch },
  })).status, 400)
  assert.deepEqual(JSON.parse(await readFile(file, 'utf8')), initial)
})

test('オペレーターSDでは名前・職業・レアリティ・優先表示の初期値だけを保存する', async t => {
  const { file, post } = await setup(t)
  const page = 'operator-sd'
  const previous = initial[page]
  for (const patch of [
    { query: 5 }, { query: 'a\nb' }, { profession: 'UNKNOWN' }, { profession: ['CASTER'] },
    { rarity: 0 }, { rarity: 7 }, { rarity: 2.1 }, { rarity: '6' },
    { operatorId: '' }, { operatorId: '../char_002_amiya' }, { operatorId: null }, { page: 1 },
  ]) assert.equal((await post({ page, previous, value: { ...previous, ...patch } })).status, 400)
  assert.deepEqual(JSON.parse(await readFile(file, 'utf8')), initial)
  const value = { query: 'する', profession: 'WARRIOR', rarity: 6, operatorId: 'char_350_surtr' }
  const saved = await post({ page, previous, value })
  assert.deepEqual(await saved.json(), { ...initial, [page]: value })
  assert.equal((await post({ page, previous, value })).status, 409)
  assert.deepEqual(JSON.parse(await readFile(file, 'utf8')), { ...initial, [page]: value })
})

test('最新の別ページの変更を保持し、同じページへの古い値による上書きを防ぐ', async t => {
  const { url, headers, file, post } = await setup(t)
  const response = await fetch(url, { headers })
  assert.equal(response.headers.get('cache-control'), 'no-store')
  assert.deepEqual(await response.json(), initial)
  const writes = await Promise.all([post(update), post(update)])
  assert.deepEqual(writes.map(r => r.status).sort(), [200, 409])
  const conversion = { enemies: ['all'], resistance: 0, mode: 'table' }
  const saved = await post({ page: 'conversion', previous: initial.conversion, value: conversion })
  const expected = { ...initial, bubbles: update.value, conversion }
  assert.deepEqual(await saved.json(), expected)
  assert.deepEqual(await (await fetch(url, { headers })).json(), expected)
  assert.equal(await readFile(file, 'utf8'), JSON.stringify(expected, null, 2) + '\n')
})
