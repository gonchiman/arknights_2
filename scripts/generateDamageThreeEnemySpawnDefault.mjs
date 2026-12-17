import { randomUUID } from 'node:crypto'
import { readFile, rename, rm, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadSkillRecords } from '../src/lib/arknightsData.ts'
import { getPhysicalArtsStageEntries } from '../src/lib/damageCalculatorThreeAttributeComparison.ts'
import { getEnemySpawnSkillDataHash } from '../src/lib/damageThreeEnemySpawnInputs.ts'
import { buildEnemySpawnPopulation, summarizeEnemySpawnAdvantage, summarizeOperatorVotes } from '../src/lib/damageThreeEnemySpawnAdvantage.ts'
import { evaluateSkillRankStageSample } from '../src/lib/damageThreeSkillRankStatistics.ts'
import { createEnemyAggregationClient, getEnemyMainStoryScope } from '../src/lib/enemyAggregationData.ts'
import { LOCAL_GAME_DATA_RUNTIME_FILES } from '../src/lib/localGameDataContract.ts'
import { ENEMY_LEVEL_TYPES } from '../src/types/enemy.ts'
import { readActiveLocalDataSnapshot } from './refreshLocalGameData.mjs'
import { getEnemySpawnCalculationHash } from './lib/enemySpawnCalculationHash.mjs'
import { currentDefinition } from './archiveSkillStageDefinitions.mjs'
import { definitionDirectory, latestDefinitionVersion, readDefinition, verifyDefinition } from './lib/skillStageArchive.mjs'
import { appendStageVotes } from './lib/skillStageVotes.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const output = resolve(root, 'src/data/damageThreeEnemySpawnDefault.json')
const calculationSha256 = getEnemySpawnCalculationHash()

const game = await readActiveLocalDataSnapshot(resolve(process.argv[2] ?? root))
if (!game || !game.files.includes(LOCAL_GAME_DATA_RUNTIME_FILES.character)) {
  throw new Error('日本版のローカルデータを開発サーバーで更新してから再実行してください。')
}
const skills = await loadSkillRecords({
  readTable: async key => JSON.parse(await readFile(resolve(game.directory, LOCAL_GAME_DATA_RUNTIME_FILES[key]), 'utf8')),
})

const definitions = definitionDirectory(root)
const definition = readDefinition(definitions, latestDefinitionVersion(definitions))
const stageReference = verifyDefinition(definition, currentDefinition(skills))
// Read the checked-in archive through the same integrity checks and parser as the page.
const client = createEnemyAggregationClient({
  fetch: async path => new Response(await readFile(resolve(root, 'public', path.slice(1)))),
})
const index = await client.loadIndex()
const version = index.versions.find(v => v.id === index.currentVersionId)
const scope = getEnemyMainStoryScope(await client.loadVersion(version))
if (!scope.spawnCountsAvailable) throw new Error('メインストーリーの出現回数がありません。')
const population = buildEnemySpawnPopulation(scope.rows, scope.counts)
const entries = getPhysicalArtsStageEntries(skills)
console.log(`${version.id}のメインストーリーを集計します（防御力・術耐性 ${population.pairs.length}組）。`)
const stages = []
for (const entry of entries) {
  const stage = evaluateSkillRankStageSample(entry, population.pairs, 'excludeAttributeEffects')
  if (stage) stages.push(stage)
}
const { operators, ...statistics } = summarizeEnemySpawnAdvantage(population.pairs, stages)
// DEF/RES pairs can span several enemy levels. Reuse the evaluated cells, but
// give each level its own spawn weights before distributing each skill's vote.
const pairKey = pair => JSON.stringify([pair.defense, pair.resistance])
const pairIndices = new Map(population.pairs.map((pair, index) => [pairKey(pair), index]))
const skillVotesByEnemyLevel = {}
for (const level of ENEMY_LEVEL_TYPES) {
  const { pairs } = buildEnemySpawnPopulation(scope.rows.filter(enemy => enemy.levelType === level), scope.counts)
  const indices = pairs.map(pair => pairIndices.get(pairKey(pair)))
  const samples = stages.map(stage => ({ ...stage, cells: indices.map(index => stage.cells[index]) }))
  const result = summarizeEnemySpawnAdvantage(pairs, samples)
  skillVotesByEnemyLevel[level] = Object.fromEntries(result.operators.flatMap(op =>
    op.skills.map(skill => [skill.key, skill.votes])))
}
const { rows, skillCount } = statistics
if (!population.spawnCount || !skillCount || !rows[0]?.meanDamage) throw new Error('標準条件の集計結果が空です。')
if (getEnemySpawnCalculationHash() !== calculationSha256) throw new Error('計算コードが変更されました。再実行してください。')
const snapshot = {
  aggregationVersion: version.id,
  aggregationPayloadSha256: version.payloadSha256,
  gameDataRevision: game.revision,
  skillDataSha256: await getEnemySpawnSkillDataHash(skills),
  calculationSha256,
  ...stageReference,
  statistics: { ...statistics, operatorVotes: operators.map(summarizeOperatorVotes), skillVotesByEnemyLevel },
}
async function saveJson(path, data) {
  const temporary = path + '.' + randomUUID() + '.tmp'
  try {
    await writeFile(temporary, JSON.stringify(data, null, 2) + '\n', { flag: 'wx' })
    await rename(temporary, path)
  } finally {
    await rm(temporary, { force: true })
  }
}

await saveJson(output, snapshot)
console.log(`${version.id}・${population.spawnCount.toLocaleString('ja-JP')}回・${skillCount}スキルの事前集計を保存しました。`)

// The default dataset may advance independently of the historical comparison.
const historyPath = resolve(root, 'src/data/skillStageVotes.json')
const history = JSON.parse(await readFile(historyPath, 'utf8'))
let updated
try {
  updated = appendStageVotes(history, snapshot, definition)
} catch (error) {
  console.warn(`段階定義 ${definition.version} の得票履歴には追記しません。${error.message}`)
}
if (updated && updated !== history) await saveJson(historyPath, updated)
