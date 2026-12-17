import { isDeepStrictEqual } from 'node:util'

// Compare the main-story, all-enemy, all-output skill vote under the same inputs.
// Keep fractional votes from the original calculation. Round only for display.
export function appendStageVotes(history, snapshot, definition) {
  const { aggregationVersion, aggregationPayloadSha256, gameDataRevision, skillDataSha256, statistics } = snapshot
  const { skillCount, rows: [overall] } = statistics
  const { spawnCount, skill: votes } = overall
  const conditions = { aggregationVersion, aggregationPayloadSha256, gameDataRevision, skillDataSha256, skillCount, spawnCount }
  const { version, definitionSha256, calculationSha256 } = definition
  if (definitionSha256 !== snapshot.stageDefinitionSha256 || version !== snapshot.stageDefinitionVersion ||
    calculationSha256 !== snapshot.calculationSha256 || definition.skillDataSha256 !== skillDataSha256 ||
    definition.gameDataRevision !== gameDataRevision || definition.counts.skills !== skillCount ||
    definition.conditions.comparisonPolicy !== 'excludeAttributeEffects') {
    throw new Error('段階定義と得票の計算条件が一致しません。')
  }
  const { entries, ...savedConditions } = history
  if (!isDeepStrictEqual(savedConditions, conditions) || overall.label !== '全体') {
    throw new Error('過去の得票と集計条件が異なります。')
  }
  const { physicalWins, ties, artsWins, count } = votes
  if (count !== skillCount * spawnCount || count <= 0 ||
    ![physicalWins, ties, artsWins].every(n => Number.isFinite(n) && n >= 0) ||
    Math.abs(physicalWins + ties + artsWins - count) > 1e-6) {
    throw new Error('全体のスキル得票数が不正です。')
  }
  const entry = { version, definitionSha256, calculationSha256, votes }
  if (entries.some((row, i) => row.version !== 'v' + (i + 1))) throw new Error('得票履歴の版番号が連続していません。')
  const existing = entries.find(row => row.version === version)
  if (existing) {
    if (!isDeepStrictEqual(existing, entry)) throw new Error('同じ版の得票履歴は上書きできません。')
    return history
  }
  if (version !== 'v' + (entries.length + 1)) throw new Error('得票履歴に前版がありません。')
  return { ...history, entries: [...entries, entry] }
}
