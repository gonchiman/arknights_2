import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { isDeepStrictEqual } from 'node:util'
import { resolve } from 'node:path'

export const definitionDirectory = root => resolve(root, 'src/data/skill-stage-definitions')

export function versionNumber(version) {
  if (!/^v[1-9]\d*$/.test(version) || !Number.isSafeInteger(Number(version.slice(1)))) {
    throw new Error('段階定義の版番号は v1 のように指定してください。')
  }
  return Number(version.slice(1))
}

export function latestDefinitionVersion(directory) {
  const versions = readdirSync(directory).filter(file => /^v\d+\.json$/.test(file))
    .map(file => versionNumber(file.slice(0, -5))).sort((a, b) => a - b)
  if (versions.some((n, i) => n !== i + 1)) throw new Error('段階定義の版番号が連続していません。')
  return versions.length ? 'v' + versions.length : null
}

export function definitionPath(directory, version) {
  versionNumber(version)
  return resolve(directory, version + '.json')
}

// The fingerprint identifies the definitions, independently of packaging,
// publication notes, enemy statistics and unrelated calculator changes.
export function definitionHash({ conditions, rows }) {
  return createHash('sha256').update(JSON.stringify({ conditions, rows })).digest('hex')
}

export function stageCounts(rows) {
  const included = rows.filter(row => row.comparable)
  return {
    candidates: rows.length,
    operators: new Set(included.map(row => row.operatorId)).size,
    skills: new Set(included.map(row => JSON.stringify([row.operatorId, row.skillIndex, row.skillId]))).size,
    stages: included.length,
  }
}

export function readDefinition(directory, version) {
  const snapshot = JSON.parse(readFileSync(definitionPath(directory, version), 'utf8'))
  const { rows, counts } = snapshot
  if (snapshot.version !== version || !snapshot.summary?.trim() ||
    !Array.isArray(rows) || !rows.length || new Set(rows.map(row => row.key)).size !== rows.length ||
    !isDeepStrictEqual(counts, stageCounts(rows)) || definitionHash(snapshot) !== snapshot.definitionSha256) {
    throw new Error(`段階定義 ${version} の保存内容が不正です。`)
  }
  return snapshot
}

// Use the same stage key as the DC3 calculations. Ignore row order.
export function compareDefinitions(previous, current) {
  const before = new Map(previous.rows.map(row => [row.key, row]))
  const added = [], changed = []
  for (const row of current.rows) {
    const old = before.get(row.key)
    if (!old) added.push(row)
    else if (!isDeepStrictEqual(old, row)) {
      const fields = [...new Set([...Object.keys(old), ...Object.keys(row)])]
        .filter(key => !isDeepStrictEqual(old[key], row[key]))
      changed.push({ key: row.key, fields, previous: old, current: row })
    }
    before.delete(row.key)
  }
  const conditions = isDeepStrictEqual(previous.conditions, current.conditions)
    ? null : { previous: previous.conditions, current: current.conditions }
  return { conditions, added, changed, removed: [...before.values()] }
}

export function verifyDefinition(snapshot, current) {
  if (definitionHash(current) !== snapshot.definitionSha256) {
    const diff = compareDefinitions(snapshot, current)
    throw new Error(`段階定義 ${snapshot.version} と一致しません（追加${diff.added.length}、変更${diff.changed.length}、削除${diff.removed.length}、条件変更${diff.conditions ? 'あり' : 'なし'}）。npm run archive:skill-stages で新版を保存してください。`)
  }
  return { stageDefinitionVersion: snapshot.version, stageDefinitionSha256: snapshot.definitionSha256 }
}
