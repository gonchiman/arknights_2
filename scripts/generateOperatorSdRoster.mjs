// Refresh the searchable SD catalogue without bundling skill, talent or module data.
import { readFile, writeFile } from 'node:fs/promises'
import { DATA_SOURCE_URLS } from '../src/lib/dataSources.ts'
import { buildTdDeploymentRoster } from '../src/lib/tdDeploymentRoster.ts'

async function loadCharacters(path) {
  if (path) return JSON.parse(await readFile(path, 'utf8'))
  const response = await fetch(DATA_SOURCE_URLS.character)
  if (!response.ok) throw new Error(`日本版のオペレーター情報を取得できませんでした（${response.status}）`)
  return response.json()
}

const characters = await loadCharacters(process.argv[2])
const roster = buildTdDeploymentRoster(characters).map(({ id, name, profession, rarity }) => ({
  operatorId: id, operatorName: name, profession, rarity, appellation: characters[id].appellation ?? '',
}))
if (!roster.length) throw new Error('オペレーターが見つかりません。')
const file = new URL('../src/data/operatorSdRoster.json', import.meta.url)
await writeFile(file, '[\n' + roster.map(row => '  ' + JSON.stringify(row)).join(',\n') + '\n]\n')
console.log(`オペレーターSD ${roster.length}名`)
