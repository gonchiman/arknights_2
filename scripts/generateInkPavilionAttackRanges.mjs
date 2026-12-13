import { createHash } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'

const source = {
  repository: 'ArknightsAssets/ArknightsGamedata',
  locale: 'jp',
  revision: '270115d3ef5dc0e97530bedc168eb3ddb3d14bc6',
  file: {
    path: 'excel/range_table.json',
    sha256: 'a98344d688a8933c4dd7ddaae3cb76c4347295359a18b60b918042cc2542d9d9',
  },
}
const OUTPUT = new URL('../src/data/ink-pavilion/attack-ranges-v1.json', import.meta.url)

export function buildInkPavilionAttackRanges(table) {
  const ranges = Object.fromEntries(Object.entries(table).map(([id, range]) => {
    if (range.id !== id || range.direction !== 1 || !range.grids?.length) throw new Error(`Invalid range: ${id}`)
    const offsets = range.grids.map(({ row, col }) => {
      if (!Number.isInteger(row) || !Number.isInteger(col)) throw new Error(`Invalid offset: ${id}`)
      return [row, col]
    })
    if (new Set(offsets.map(String)).size !== offsets.length) throw new Error(`Duplicate offset: ${id}`)
    return [id, offsets]
  }))
  return {
    schemaVersion: 1,
    version: 1,
    publishedAt: '2026-12-13',
    ruleVersion: 'ink-pavilion-attack-ranges-v1',
    change: { summary: '日本版の範囲IDごとに右向きの相対座標を保存。通常攻撃は最高昇進段階の範囲IDを参照。' },
    source,
    ranges,
  }
}

export async function generateInkPavilionAttackRanges({ write = false, fetchImpl = fetch } = {}) {
  const { repository, locale, revision, file } = source
  const url = `https://raw.githubusercontent.com/${repository}/${revision}/${locale}/gamedata/${file.path}`
  const response = await fetchImpl(url, { signal: AbortSignal.timeout(30000) })
  if (!response.ok) throw new Error(`Public range table: HTTP ${response.status}`)
  const bytes = Buffer.from(await response.arrayBuffer())
  if (createHash('sha256').update(bytes).digest('hex') !== file.sha256) throw new Error('Unexpected range table SHA-256')

  const snapshot = buildInkPavilionAttackRanges(JSON.parse(bytes.toString('utf8')))
  // Keep each footprint on one line for comparisons between versions.
  const output = JSON.stringify(snapshot, null, 2).replace(/\[\s+\[[^{}]+?\]\s+\]/g, cells => cells.replace(/\s+/g, '')) + '\n'
  let previous
  try {
    previous = await readFile(OUTPUT, 'utf8')
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
  if (previous === undefined && write) await writeFile(OUTPUT, output, { flag: 'wx' })
  else if (previous === undefined) throw new Error('Attack ranges missing; run with --write to create v1')
  else if (previous.replace(/\r\n/g, '\n') !== output) throw new Error('Published attack ranges v1 differs; introduce a new version')
  return snapshot
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const snapshot = await generateInkPavilionAttackRanges({ write: process.argv.includes('--write') })
  console.log(`Ink Pavilion attack ranges v${snapshot.version}: ${Object.keys(snapshot.ranges).length} ranges; snapshot verified`)
}
