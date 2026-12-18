import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, readdir, rm, symlink } from 'node:fs/promises'
import { createServer, request } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { createLocalLabNotebookMiddleware, localLabNotebookPlugin } from '../scripts/localLabNotebookPlugin.mjs'

const endpoint = '/arknights_2/__local/lab-notebook'
const scriptEndpoint = '/arknights_2/__local/lab-script'
const notebook = endpoint + '?lab=normal-elite-lab'
const attachment = notebook + '&file=images%2F001.png'
const empty = { note: null, revision: null }
const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aP1sAAAAASUVORK5CYII='
const draft = {
  revision: null,
  note: {
    units: [{ text: '調査メモ', image: { id: 7, name: '見本.png', width: 1, height: 1 } }],
    active: 0, cursor: 0, imagePercent: 34,
  },
  images: [{ id: 7, data: png }],
}

async function setup(t, peer) {
  const sandbox = await mkdtemp(join(tmpdir(), 'arknights-local-lab-notebook-'))
  t.after(() => rm(sandbox, { recursive: true, force: true }))
  const middleware = createLocalLabNotebookMiddleware({ documentsDirectory: sandbox, base: '/arknights_2/' })
  const server = createServer((req, res) => {
    if (peer) Object.defineProperty(req.socket, 'remoteAddress', { value: peer, configurable: true })
    res.setHeader('Access-Control-Allow-Origin', '*')
    void middleware(req, res, () => { res.statusCode = 404; res.end() })
  })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  t.after(() => new Promise(resolve => {
    server.close(resolve)
    server.closeAllConnections()
  }))
  const origin = 'http://127.0.0.1:' + server.address().port
  function send(path, { method = 'GET', headers, bytes } = {}) {
    return new Promise((resolve, reject) => {
      const req = request(origin + path, {
        method, headers: { 'X-Arknights-Local-Write': '1', ...headers },
      }, res => {
        const chunks = []
        res.on('data', chunk => chunks.push(chunk))
        res.on('error', reject)
        res.on('end', () => {
          const data = Buffer.concat(chunks)
          const body = res.headers['content-type']?.startsWith('application/json') ? JSON.parse(data) : data
          resolve({ status: res.statusCode, headers: res.headers, body })
        })
      })
      req.on('error', reject)
      req.end(bytes)
    })
  }
  function save(payload = draft, headers, path = notebook) {
    return send(path, { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json', ...headers },
      bytes: JSON.stringify(payload) })
  }
  return { sandbox, origin, send, save }
}

test('serves only the configured base route, without creating directories on read', async t => {
  const { send, sandbox } = await setup(t)
  assert.equal((await send('/__local/lab-notebook?lab=normal-elite-lab')).status, 404)
  const first = await send(notebook)
  assert.equal(first.status, 200)
  assert.deepEqual(first.body, empty)
  assert.equal(first.headers['cache-control'], 'no-store')
  assert.equal(first.headers['access-control-allow-origin'], undefined)
  assert.equal((await send(attachment)).status, 404)
  assert.deepEqual(await readdir(sandbox), [])
})

test('persists a lab note, serves its images, and rejects stale revisions', async t => {
  const { send, save, sandbox } = await setup(t)
  const saved = await save()
  assert.equal(saved.status, 200)
  assert.ok(saved.body.revision)
  assert.equal(saved.body.note.units[0].image.file, 'images/001.png')
  const directory = join(sandbox, 'Arknights Analyze Tool', 'ラボノート', '通常敵・エリート耐久力比較ラボ')
  assert.match(await readFile(join(directory, 'notebook.md'), 'utf8'), /調査メモ/)
  assert.deepEqual((await send(notebook)).body, saved.body)
  assert.deepEqual((await send(endpoint + '?lab=physical-arts-lab')).body, empty)
  const image = await send(attachment)
  assert.equal(image.headers['content-type'], 'image/png')
  assert.equal(image.headers['x-content-type-options'], 'nosniff')
  assert.equal(image.headers['cache-control'], 'no-store')
  assert.equal(image.headers['access-control-allow-origin'], undefined)
  assert.deepEqual(image.body, Buffer.from(png, 'base64'))
  assert.equal((await send(notebook + '&file=images%2F002.png')).status, 404)
  const revision = saved.body.revision
  saved.body.note.units[0].text = '改訂'
  const updated = await save({ ...saved.body, images: [] })
  assert.equal(updated.status, 200)
  assert.notEqual(updated.body.revision, revision)
  assert.equal((await save()).status, 409)
  assert.deepEqual((await send(notebook)).body, updated.body)
})

test('keeps scripts and lab notes separate even for the same lab and image filename', async t => {
  const { send, save, sandbox } = await setup(t)
  const notePath = endpoint + '?lab=physical-arts-lab'
  const scriptPath = scriptEndpoint + '?lab=physical-arts-lab'
  const file = '&file=images%2F001.png'
  const note = await save(draft, {}, notePath)
  assert.equal(note.status, 200)
  assert.deepEqual((await send(scriptPath)).body, empty)
  assert.equal((await send(scriptPath + file)).status, 404)
  const scriptDraft = structuredClone(draft)
  scriptDraft.note.units[0].text = '読み上げ原稿'
  scriptDraft.images[0].data = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNgYAAAAAMAASsJTYQAAAAASUVORK5CYII='
  const script = await save(scriptDraft, {}, scriptPath)
  assert.equal(script.status, 200)
  assert.deepEqual((await send(scriptPath)).body, script.body)
  assert.deepEqual((await send(scriptPath + file)).body, Buffer.from(scriptDraft.images[0].data, 'base64'))
  const directory = join(sandbox, 'Arknights Analyze Tool', 'スクリプト', '物理・術比較ラボ')
  const markdown = await readFile(join(directory, 'notebook.md'), 'utf8')
  assert.match(markdown, /^# 物理・術比較ラボ \/ スクリプト\n/)
  assert.match(markdown, /読み上げ原稿/)
  assert.equal((await save({ ...note.body, images: [] }, {}, scriptPath)).status, 409)
  delete script.body.note.units[0].image
  assert.equal((await save({ ...script.body, images: [] }, {}, scriptPath)).status, 200)
  assert.equal((await send(scriptPath + file)).status, 404)
  assert.deepEqual((await send(notePath)).body, note.body)
  assert.deepEqual((await send(notePath + file)).body, Buffer.from(png, 'base64'))
})

test('rejects invalid lab IDs, image paths, media types, and malformed requests', async t => {
  const { send, save, origin, sandbox } = await setup(t)
  for (const response of await Promise.all([
    send(endpoint), send(endpoint + '?lab=__proto__'), send(endpoint + '?lab=../other'),
    send(scriptEndpoint + '?lab=normal-elite-lab'), save(draft, {}, scriptEndpoint + '?lab=mech-accord-lab'),
    send(notebook + '&lab=physical-arts-lab'), send(notebook + '&path=x'),
    send(notebook + '&file=notebook.json'), send(notebook + '&file=images%2F..%2F001.png'),
    send(attachment + '&file=images%2F002.png'), save(draft, {}, attachment),
    save(draft, { 'Content-Type': 'text/plain' }), save(draft, { 'Content-Encoding': 'gzip' }),
    send(notebook, { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, bytes: '{' }),
  ])) {
    assert.equal(response.status, 400)
    assert.equal(typeof response.body.error, 'string')
  }
  assert.equal((await save(draft, { 'Content-Length': 300 * 1024 * 1024 })).status, 413)
  assert.deepEqual(await readdir(sandbox), [])
  assert.equal((await save({})).status, 400)
})

test('enforces same-origin reads and writes even if an earlier layer supplied CORS headers', async t => {
  const { send, save, sandbox } = await setup(t)
  for (const response of await Promise.all([
    send(notebook, { headers: { Origin: 'https://example.invalid' } }),
    send(scriptEndpoint + '?lab=physical-arts-lab', { headers: { Origin: 'https://example.invalid' } }),
    send(attachment, { headers: { 'X-Arknights-Local-Write': '0' } }),
    send(notebook, { method: 'OPTIONS', headers: { Origin: 'https://example.invalid' } }),
    send(notebook, { method: 'POST' }),
    save(draft, { Host: 'example.invalid' }), save(draft, { 'Sec-Fetch-Site': 'same-site' }),
  ])) {
    assert.equal(response.status, 403)
    assert.equal(response.headers['access-control-allow-origin'], undefined)
  }
  assert.equal((await send(notebook, { method: 'DELETE' })).status, 405)
  assert.deepEqual(await readdir(sandbox), [])
})

test('requires a loopback peer even for note reads', async t => {
  const { send } = await setup(t, '192.0.2.42')
  assert.equal((await send(notebook)).status, 403)
})

test('refuses a redirected notebook directory on both reads and writes', async t => {
  const { sandbox, send, save } = await setup(t)
  const app = join(sandbox, 'Arknights Analyze Tool')
  const other = join(sandbox, 'other')
  await Promise.all([mkdir(app), mkdir(other)])
  await symlink(other, join(app, 'ラボノート'), 'junction')
  assert.equal((await send(notebook)).status, 500)
  assert.equal((await save()).status, 500)
  assert.deepEqual(await readdir(other), [])
})

test('registers the notebook before Vite CORS and SPA fallback in dev and preview', () => {
  const plugin = localLabNotebookPlugin()
  for (const install of [plugin.configureServer, plugin.configurePreviewServer]) {
    const stack = [{ handle() {} }]
    install({ config: { base: '/arknights_2/' }, middlewares: { stack, use: handle => stack.push({ handle }) } })
    assert.equal(stack[0].handle.name, 'localLabNotebookMiddleware')
  }
})
