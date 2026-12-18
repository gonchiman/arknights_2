import { closeSync, openSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { buildBubbleData } from '../src/lib/normalEliteBubbles.ts'
import { NORMAL_ELITE_AGGREGATION_VERSION } from '../src/lib/normalEliteStats.ts'
import { isPageDefaults, isPageDefaultsTarget } from '../src/lib/pageDefaults.ts'
import { localDocumentsPlugin, readUpload, reply, requestOrigin } from './localDocuments.mjs'

const errors = {
  400: '初期値の指定を確認してください。',
  403: '初期値管理へのアクセスは許可されていません。',
  405: '初期値管理の操作を確認してください。',
  409: '別の画面で初期値が変更されました。再読み込みしてください。',
  413: '初期値のデータが大きすぎます。',
  500: '初期値のファイルまたは集計データを確認してください。',
}

// Resolve valid focus points from the same versioned, local archive as the analysis page.
async function loadBubbleData(publicDir) {
  // Keep the archive client and its data out of the Vite configuration bundle.
  const { createEnemyAggregationClient, getEnemyMainStoryScope } =
    await import(new URL('../src/lib/enemyAggregationData.ts', import.meta.url).href)
  const folder = join(publicDir, 'data', 'enemy-aggregation')
  const client = createEnemyAggregationClient({
    fetch: async url => new Response(await readFile(join(folder, basename(url)))),
  })
  const { versions } = await client.loadIndex()
  const version = versions.find(v => v.id === NORMAL_ELITE_AGGREGATION_VERSION)
  if (!version) throw new Error('Missing enemy aggregation version')
  const main = getEnemyMainStoryScope(await client.loadVersion(version))
  const data = main.spawnCountsAvailable && buildBubbleData(main.rows, main.counts)
  if (!data) throw new Error('Missing bubble data')
  return data
}

function readDefaults(path, data) {
  const current = JSON.parse(readFileSync(path, 'utf8'))
  if (!isPageDefaults(current, data)) throw new Error('Invalid page defaults')
  return current
}

// The exclusive temporary file also serializes the compare-and-replace across dev servers.
function saveDefaults(path, data, { page, previous, value }) {
  const temp = path + '.tmp'
  const fd = openSync(temp, 'wx')
  let committed = false
  try {
    try {
      const current = readDefaults(path, data)
      const next = { ...current, [page]: value }
      if (!isPageDefaults(next, data) || !isPageDefaults({ ...current, [page]: previous }, data)) return 400
      if (!isDeepStrictEqual(current[page], previous)) return 409
      writeFileSync(fd, JSON.stringify(next, null, 2) + '\n')
    } finally {
      closeSync(fd)
    }
    renameSync(temp, path)
    committed = true
    return 200
  } finally {
    if (!committed) unlinkSync(temp)
  }
}

export function createPageDefaultsMiddleware({ root, publicDir = join(root, 'public'), base = '/' }) {
  const path = join(root, 'src', 'data', 'pageDefaults.json')
  const route = base.replace(/\/$/, '') + '/__local/page-defaults'
  let dataset
  return async function pageDefaults(req, res, next) {
    if (req.url?.split(/[?#]/, 1)[0] !== route) return next()
    const fail = status => reply(res, status, { error: errors[status] })
    if (!requestOrigin(req)) return fail(403)
    if (req.url !== route) return fail(400)
    if (req.method !== 'GET' && req.method !== 'POST') {
      res.setHeader('Allow', 'GET, POST')
      return fail(405)
    }
    try {
      let update
      if (req.method === 'POST') {
        if (!/^application\/json(?:;\s*charset=utf-8)?$/i.test(req.headers['content-type'])
          || req.headers['content-encoding'] !== undefined || !req.headers['content-length']) return fail(400)
        if (Number(req.headers['content-length']) > 4096) return fail(413)
        const bytes = await readUpload(req)
        try { update = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)) }
        catch { return fail(400) }
        if (!isPageDefaultsTarget(update?.page) || Object.keys(update).length !== 3
          || !Object.hasOwn(update, 'value') || !Object.hasOwn(update, 'previous')) return fail(400)
      }
      dataset ??= loadBubbleData(publicDir).catch(error => { dataset = undefined; throw error })
      const data = await dataset
      if (res.destroyed) return
      if (update) {
        const status = saveDefaults(path, data, update)
        if (status !== 200) return fail(status)
      }
      reply(res, 200, readDefaults(path, data))
    } catch (error) {
      if (!res.destroyed) fail(error.code === 'EEXIST' ? 409 : 500)
    }
  }
}

export function pageDefaultsPlugin() {
  const name = 'local-page-defaults'
  return {
    name,
    apply: 'serve',
    configureServer(server) {
      const { root, publicDir } = server.config
      // Reuse the local route guard before CORS, without installing a preview handler.
      localDocumentsPlugin(name, createPageDefaultsMiddleware, { root, publicDir }).configureServer(server)
    },
  }
}
