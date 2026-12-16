import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, readdir, rm, symlink } from 'node:fs/promises'
import { createServer, request } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { createLocalGraphExportMiddleware, localGraphExportPlugin } from '../scripts/localGraphExportPlugin.mjs'

const route = '/arknights_2/__local/graph-export'
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aP1sAAAAASUVORK5CYII=', 'base64')
const zip = Buffer.from('504b0506000000000000000000000000000000000000', 'hex')
const appFolder = 'Arknights Analyze Tool'
const inkFolder = '墨染めの書閣'
const labFolder = '物理・術比較ラボ'

async function setup(t, { peer } = {}) {
  const sandbox = await mkdtemp(join(tmpdir(), 'arknights-local-graph-export-'))
  t.after(() => rm(sandbox, { recursive: true, force: true }))
  const middleware = createLocalGraphExportMiddleware({ documentsDirectory: sandbox, base: '/arknights_2/' })
  const server = createServer((req, res) => {
    if (peer) Object.defineProperty(req.socket, 'remoteAddress', { value: peer, configurable: true })
    void middleware(req, res, () => { res.statusCode = 404; res.end() })
  })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  t.after(() => new Promise(resolve => {
    server.close(resolve)
    server.closeAllConnections()
  }))
  const origin = 'http://127.0.0.1:' + server.address().port

  function send(url = route, { headers, method = 'GET', bytes } = {}) {
    return new Promise((resolve, reject) => {
      const req = request(origin + url, {
        method,
        headers: { Origin: origin, 'Sec-Fetch-Site': 'same-origin', 'X-Arknights-Local-Write': '1', ...headers },
      }, res => {
        const chunks = []
        res.on('data', chunk => chunks.push(chunk))
        res.on('error', reject)
        res.on('end', () => {
          const body = Buffer.concat(chunks).toString()
          resolve({ status: res.statusCode, headers: res.headers, body: body ? JSON.parse(body) : null })
        })
      })
      req.on('error', reject)
      req.end(bytes)
    })
  }

  function save(filename, subfolder, { bytes = png, type = 'image/png', headers } = {}) {
    const query = new URLSearchParams({ filename })
    if (subfolder) query.set('subfolder', subfolder)
    return send(route + '?' + query, { method: 'POST', headers: { 'Content-Type': type, ...headers }, bytes })
  }
  return { send, save, origin, sandbox }
}

test('discovering the local graph export does not create a directory', async t => {
  const { send, sandbox } = await setup(t)
  const info = await send()
  assert.equal(info.status, 200)
  assert.deepEqual(info.body, { label: 'ドキュメント / Arknights Analyze Tool' })
  assert.equal(info.headers['cache-control'], 'no-store')
  assert.equal(info.headers['x-content-type-options'], 'nosniff')
  assert.deepEqual(await readdir(sandbox), [])
  assert.equal((await send('/__local/graph-export')).status, 404)
})

test('saves PNG and ZIP into the two dedicated folders or the app root', async t => {
  const { save, sandbox } = await setup(t)
  const files = [
    { filename: '墨染めの書閣_経路＋数直線.png', subfolder: inkFolder, bytes: png, type: 'image/png' },
    { filename: '比較結果.zip', subfolder: labFolder, bytes: zip, type: 'application/zip' },
    { filename: '計算結果.png', subfolder: 'DC3', bytes: png, type: 'image/png' },
    { filename: 'その他.png', bytes: png, type: 'image/png' },
  ]
  for (const { filename, subfolder, bytes, type } of files) {
    const saved = await save(filename, subfolder, { bytes, type })
    assert.equal(saved.status, 200)
    assert.deepEqual(saved.body, { filename })
    assert.deepEqual(await readFile(join(sandbox, appFolder, subfolder ?? '', filename)), bytes)
  }
})

test('uses exclusive file creation and preserves name suffixes across concurrent saves', async t => {
  const { save, sandbox } = await setup(t)
  const localFolder = join(sandbox, appFolder, inkFolder)
  await mkdir(join(localFolder, '経路 (2).png'), { recursive: true })
  const responses = await Promise.all(Array.from({ length: 4 }, () => save('経路.png', inkFolder)))
  assert.ok(responses.every(response => response.status === 200))
  assert.deepEqual(responses.map(response => response.body.filename).sort(), ['経路 (3).png', '経路 (4).png', '経路 (5).png', '経路.png'])
  for (const response of responses) {
    assert.deepEqual(await readFile(join(localFolder, response.body.filename)), png)
  }

  const tail = '_比率16x9.png'
  const stem = '経'.repeat(Math.floor((240 - Buffer.byteLength(tail)) / 3))
  const name = stem + 'a'.repeat(240 - Buffer.byteLength(stem + tail)) + tail
  assert.equal((await save(name, inkFolder)).body.filename, name)
  const copy = (await save(name, inkFolder)).body.filename
  assert.match(copy, /… \(2\)_比率16x9\.png$/)
  assert.ok(Buffer.byteLength(copy) <= 240)
})

test('rejects malformed names, unexpected locations, size, and payloads before writing', async t => {
  const { send, save, sandbox } = await setup(t)
  const problems = [
    save('../脱出.png', inkFolder), save('C:\\bad.png', inkFolder), save('CON .png', inkFolder),
    save('bad.png:stream', inkFolder), save('script.html', inkFolder), save('ok.png', '../outside'),
    save('ok.png', inkFolder, { bytes: Buffer.from('not a PNG') }),
    save('ok.zip', labFolder, { bytes: png, type: 'application/zip' }),
    save('ok.png', inkFolder, { bytes: png, type: 'application/zip' }),
    send(route + '?filename=ok.png&filename=second.png', { method: 'POST', bytes: png }),
    send(route + '?filename=ok.png&path=unrequested', { method: 'POST', bytes: png }),
  ]
  for (const response of await Promise.all(problems)) {
    assert.equal(response.status, 400)
    assert.equal(typeof response.body.error, 'string')
  }
  const oversized = await save('ok.png', inkFolder, { headers: { 'Content-Length': 300 * 1024 * 1024 } })
  assert.equal(oversized.status, 413)
  assert.deepEqual(await readdir(sandbox), [])
})

test('blocks foreign origins, invalid hosts, absent write markers and preflight', async t => {
  const { send, save, origin, sandbox } = await setup(t)
  const problems = [
    save('ok.png', inkFolder, { headers: { Origin: 'https://example.invalid' } }),
    save('ok.png', inkFolder, { headers: { Host: 'example.invalid' } }),
    save('ok.png', inkFolder, { headers: { Host: '127.0.0.1:1', Origin: 'http://127.0.0.1:1' } }),
    save('ok.png', inkFolder, { headers: { 'Sec-Fetch-Site': 'same-site', Origin: origin } }),
    save('ok.png', inkFolder, { headers: { 'X-Arknights-Local-Write': '0' } }),
    send(route, { method: 'OPTIONS', headers: { Origin: 'https://example.invalid' } }),
  ]
  for (const response of await Promise.all(problems)) {
    assert.equal(response.status, 403)
    assert.equal(response.headers['access-control-allow-origin'], undefined)
  }
  assert.deepEqual(await readdir(sandbox), [])
})

test('requires a loopback peer even when the request identifies a local host', async t => {
  const { save, sandbox } = await setup(t, { peer: '192.0.2.20' })
  assert.equal((await save('ok.png', inkFolder)).status, 403)
  assert.deepEqual(await readdir(sandbox), [])
})

test('rejects a child folder linked outside the registered app directory', async t => {
  const { save, sandbox } = await setup(t)
  const destination = join(sandbox, 'other')
  await mkdir(destination)
  await mkdir(join(sandbox, appFolder))
  await symlink(destination, join(sandbox, appFolder, inkFolder), 'junction')
  assert.equal((await save('ok.png', inkFolder)).status, 500)
  assert.deepEqual(await readdir(destination), [])
})

test('mounts the exact-route guard ahead of Vite middleware in dev and preview', () => {
  const plugin = localGraphExportPlugin()
  for (const hook of [plugin.configureServer, plugin.configurePreviewServer]) {
    const existing = { handle() {} }
    const stack = [existing]
    hook({ config: { base: '/arknights_2/' }, middlewares: {
      stack, use: handle => stack.push({ handle }),
    } })
    assert.equal(stack[0].handle.name, 'localGraphExportMiddleware')
    assert.equal(stack[1], existing)
  }
})
