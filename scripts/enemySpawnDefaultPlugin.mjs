import { resolve } from 'node:path'
import { normalizePath } from 'vite'
import { ENEMY_LEVEL_TYPES } from '../src/types/enemy.ts'
import { getEnemySpawnCalculationHash } from './lib/enemySpawnCalculationHash.mjs'
import { definitionDirectory, definitionPath, readDefinition } from './lib/skillStageArchive.mjs'

const finiteOrNull = value => value === null || Number.isFinite(value)
const hasVoteCounts = votes => ['count', 'physicalWins', 'ties', 'artsWins'].every(key => Number.isFinite(votes?.[key]))

function hasEnemyLevelVotes({ skillVotesByEnemyLevel: byLevel, operatorVotes }) {
  if (!ENEMY_LEVEL_TYPES.every(level => byLevel?.[level] && Object.values(byLevel[level]).every(hasVoteCounts))) return false
  return operatorVotes.every(operator => Array.isArray(operator?.skills) && operator.skills.every(skill =>
    ENEMY_LEVEL_TYPES.reduce((count, level) => count + (byLevel[level][skill.key]?.count ?? 0), 0) === skill.votes?.count))
}

function hasOutlierSummary(outliers) {
  if (!finiteOrNull(outliers?.defenseFence) || !finiteOrNull(outliers?.resistanceFence)) return false
  return [outliers.all, outliers.eliteBoss].every(rows => Array.isArray(rows) && rows.length === 5
    && rows.every(row => typeof row?.label === 'string' && Number.isFinite(row.spawnCount)
      && finiteOrNull(row.spawnShare) && hasVoteCounts(row.skill) && hasVoteCounts(row.stage)))
}

function hasAttackQuartiles({ attackQuartileStages: stages, attackQuartiles: summary, stageCount }) {
  return Array.isArray(stages) && stages.length === stageCount
    && stages.every(stage => typeof stage?.key === 'string' && finiteOrNull(stage.finalAttack)
      && Number.isFinite(stage.physicalRate) && stage.physicalRate >= 0 && stage.physicalRate <= 1)
    && Array.isArray(summary?.rows) && summary.rows.length === 4
    && summary.includedStageCount + summary.excludedStageCount === stageCount
    && summary.rows.every(row => typeof row?.label === 'string' && Number.isSafeInteger(row.stageCount)
      && finiteOrNull(row.minAttack) && finiteOrNull(row.maxAttack) && finiteOrNull(row.meanPhysicalRate))
}

/** A saved summary can only be served with the calculator that produced it. */
export function enemySpawnDefaultPlugin() {
  let root, command, artifact
  const dependencies = new Set()
  return {
    name: 'dc3-enemy-default',
    enforce: 'pre',
    configResolved(config) {
      root = config.root
      command = config.command
      artifact = normalizePath(resolve(root, 'src/data/damageThreeEnemySpawnDefault.json'))
    },
    transform(source, id) {
      if (id !== artifact) return
      dependencies.clear()
      const watch = file => {
        dependencies.add(normalizePath(file))
        this.addWatchFile(file)
      }
      const currentHash = getEnemySpawnCalculationHash(root, watch)
      const saved = JSON.parse(source)
      const directory = definitionDirectory(root)
      let matchingDefinition = false
      let definitionError = ''
      try {
        watch(definitionPath(directory, saved.stageDefinitionVersion))
        const snapshot = readDefinition(directory, saved.stageDefinitionVersion)
        matchingDefinition = snapshot.definitionSha256 === saved.stageDefinitionSha256
      } catch (error) {
        definitionError = String(error)
      }
      if (matchingDefinition && currentHash === saved.calculationSha256 && Array.isArray(saved.statistics?.professionRows)
        && Array.isArray(saved.statistics?.rarityRows) && Array.isArray(saved.statistics?.operatorVotes)
        && hasEnemyLevelVotes(saved.statistics)
        && hasOutlierSummary(saved.statistics.outliers) && hasAttackQuartiles(saved.statistics)) return
      const message = (matchingDefinition ? '' : `段階定義の版と内容を確認してください。${definitionError} `)
        + 'DC3の事前集計を npm run generate:dc3-enemy-default で更新してください。'
      if (command === 'build') this.error(message)
      this.warn(message)
      // A development edit can change the calculator before its summary is regenerated.
      return { code: JSON.stringify({ ...saved, skillDataSha256: '' }), map: null }
    },
    handleHotUpdate({ file, modules, server }) {
      if (!dependencies.has(normalizePath(file))) return
      const saved = server.moduleGraph.getModuleById(artifact)
      if (saved) return [...new Set([...modules, saved])]
    },
  }
}
