import assert from 'node:assert/strict'
import test from 'node:test'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { publishDefinition } from '../scripts/archiveSkillStageDefinitions.mjs'
import {
  compareDefinitions, definitionDirectory, latestDefinitionVersion, readDefinition, verifyDefinition,
} from '../scripts/lib/skillStageArchive.mjs'
import { getStageWeightDenominators } from '../src/lib/skillStageWeights.ts'
import { getSkillStageHistory, TOTALS_STAGE_DEFINITION_VERSION } from '../src/lib/skillStageDefinitionVersions.ts'

const folder = definitionDirectory(fileURLToPath(new URL('../', import.meta.url)))
const baseline = readDefinition(folder, 'v1')
const readData = async name => JSON.parse(await readFile(new URL('../src/data/' + name, import.meta.url), 'utf8'))

test('変更履歴は新版順に概要と同じ定義の得票を表示し、未集計の版に別の得票を流用しない', async () => {
  const second = readDefinition(folder, 'v2')
  const { entries } = await readData('skillStageVotes.json')
  const notes = [baseline.summary, second.summary]
  const history = getSkillStageHistory([baseline, { version: 'v10', summary: '新しい定義', definitionSha256: 'new' }, second,
    readDefinition(folder, 'v3'), readDefinition(folder, 'v4'), readDefinition(folder, 'v5'),
    readDefinition(folder, 'v6'), readDefinition(folder, 'v7'), readDefinition(folder, 'v8')], entries.slice(0, 8))
  assert.deepEqual(history.map(({ version, summary }) => ({ version, summary })), [
    { version: 'v10', summary: '新しい定義' },
    { version: 'v8', summary: 'ブレイズS3の打撃を8段階に分け、打撃全体と爆発を各50%で集計' },
    { version: 'v7', summary: 'ファントムS2の強化中の10回を等分し、強化終了後を除外' },
    { version: 'v6', summary: 'ハルカS2を発動回数と治療方法で4段階に分割' },
    { version: 'v5', summary: 'サガS2・ジューS1/S2の残りHP別の段階と非致死上限を除外' },
    { version: 'v4', summary: '45スキルを強化・発動状態と戦闘条件で分割' },
    { version: 'v3', summary: '解放者の発動条件を蓄積率別に整理' },
    { version: 'v2', summary: '操機術師の初撃と上限到達を分割' },
    { version: 'v1', summary: '段階定義の初版' },
  ])
  assert.deepEqual(history.map(row => row.votes), [null, ...entries.slice(0, 8).reverse().map(row => row.votes)])
  assert.equal(getSkillStageHistory([{ ...baseline, definitionSha256: second.definitionSha256 }], entries)[0].votes, null)
  assert.deepEqual([baseline.summary, second.summary], notes)
})

test('段階定義v1は合計ダメージの全段階と一致し、採用した代表値と対象外の理由を再現する', async () => {
  const totals = await readData('physicalArtsEnemyDamageTotalsV1.json')
  assert.equal(TOTALS_STAGE_DEFINITION_VERSION, 'v1')
  assert.equal(baseline.previousVersion, null)
  assert.equal(baseline.definitionSha256, 'ea2a592f0a4e58afd99ea831d49e22e5ee6aca09583417e00b924463145dd1df')
  assert.equal(baseline.gameDataRevision, totals.gameDataRevision)
  assert.equal(baseline.skillDataSha256, totals.skillDataSha256)
  assert.equal(baseline.conditions.comparisonPolicy, totals.comparisonPolicy)
  assert.deepEqual(baseline.counts, { candidates: 1086, operators: 345, skills: 752, stages: 847 })
  const applied = baseline.rows.filter(row => row.comparable)
  const fixed = totals.operators.flatMap(o => o.skills.flatMap(s => s.stages))
  const metadata = rows => new Map(rows.map(row => [row.key, [row.kind, row.isExpectedValue]]))
  assert.deepEqual(metadata(applied), metadata(fixed))
  const skills = Map.groupBy(applied, row => row.operatorId + ':' + row.skillIndex)
  assert.deepEqual([1, 2, 3].map(n => [...skills.values()].filter(group => group.length === n).length), [665, 79, 8])
  const field = (name, index, key) => applied.find(row => row.operatorName === name && row.skillIndex === index)
    .fields.find(item => item.key === key).value
  assert.equal(field('ゴールデングロー', 3, 'guard.droneState'), 'FIRST')
  assert.equal(field('ハルカ', 2, 'guard.harukaActualHealing'), 100)
  assert.equal(field('ロゴス', 2, 'guard.logosLockStacks'), 0)
  assert.ok(baseline.rows.every(row => row.comparable ? row.reason === null : row.reason?.length > 0))
})

test('v2は操機術師8スキルの9段階だけを初撃と上限到達に分ける', () => {
  const current = readDefinition(folder, 'v2')
  assert.equal(current.previousVersion, baseline.version)
  assert.deepEqual(current.counts, { candidates: 1095, operators: 345, skills: 752, stages: 856 })
  assert.deepEqual(current.conditions, { ...baseline.conditions, stageWeight: 'equal-among-comparable-stage-groups-then-variants' })
  const diff = compareDefinitions(baseline, current)
  assert.deepEqual(diff.changed, [])
  assert.deepEqual(diff.removed.map(r => [r.operatorName, r.skillIndex, r.stageId]), [
    ['荒蕪ラップランド', 1, 'active'], ['荒蕪ラップランド', 2, 'active'], ['カシャ', 2, 'active'],
    ['ゴールデングロー', 1, 'active'], ['ゴールデングロー', 2, 'active'], ['ゴールデングロー', 3, 'active'],
    ['イェラ', 2, 'immune'], ['ロックロック', 2, 'normal'], ['ロックロック', 2, 'overdrive'],
  ])
  assert.equal(diff.added.length, 18)
  for (const original of diff.removed) {
    for (const [state, label] of [['FIRST', '初撃'], ['CAPPED', '上限到達']]) {
      const key = original.key + ':' + state.toLowerCase()
      const fields = original.fields.map(f => f.key === 'guard.droneState' ? { ...f, value: state, locked: true } : f)
      assert.deepEqual(diff.added.find(row => row.key === key),
        { ...original, key, fields, stageGroupKey: original.key, label: original.label + '・' + label })
    }
  }
})

test('段階定義v3は解放者の比較可能な11段階だけを置き換え、4つの重複条件を統合する', () => {
  const previous = readDefinition(folder, 'v2')
  const current = readDefinition(folder, 'v3')
  assert.equal(current.previousVersion, previous.version)
  assert.deepEqual(current.counts, { candidates: 1113, operators: 345, skills: 752, stages: 874 })
  const { conditions, changed, removed, added } = compareDefinitions(previous, current)
  assert.deepEqual([conditions, changed.length, removed.length, added.length], [null, 0, 11, 29])
  assert.deepEqual(removed, previous.rows.filter(row =>
    row.comparable && row.fields.some(field => field.key === 'guard.traitChargePercent')))
  const groups = Map.groupBy(added, row => row.stageGroupKey)
  assert.deepEqual(new Set(groups.keys()), new Set(removed.map(row => row.key)))
  assert.equal([...groups.values()].filter(rows => rows.length === 2).length, 4)
  for (const rows of groups.values()) {
    const charges = rows.map(row => row.fields.find(field => field.key === 'guard.traitChargePercent'))
    assert.ok(charges.every(field => field.locked && field.defaultValue === 100))
    assert.equal(new Set(charges.map(field => field.value)).size, rows.length)
    for (const name of ['初回最速', '再発動最速', '最大蓄積']) {
      assert.equal(rows.filter(row => row.label.includes(name)).length, 1)
    }
  }
})

test('段階定義v4は各主攻撃の既定条件を残し、強化や戦闘条件以外の段階を保持する', () => {
  const previous = readDefinition(folder, 'v3')
  const current = readDefinition(folder, 'v4')
  assert.equal(current.previousVersion, previous.version)
  assert.deepEqual(current.counts, { candidates: 1164, operators: 345, skills: 752, stages: 925 })
  const { conditions, changed, removed, added } = compareDefinitions(previous, current)
  assert.deepEqual([conditions, changed.length, removed.length, added.length], [null, 0, 49, 100])
  const groups = Map.groupBy(added, row => row.stageGroupKey)
  assert.deepEqual(new Set(groups.keys()), new Set(removed.map(row => row.key)))
  for (const row of removed) {
    assert.ok(row.comparable && !row.stageGroupKey)
    const variants = groups.get(row.key)
    assert.equal(variants.length, ['skchr_phatom_2', 'skchr_humus_2'].includes(row.skillId) ? 3 : 2)
    const inputs = r => r.fields.map(f => f.value)
    assert.equal(variants.filter(v => inputs(v).every((value, i) => value === row.fields[i].value)).length, 1)
    for (const variant of variants) {
      assert.ok(variant.comparable && variant.label.startsWith(row.label + '・'))
      assert.deepEqual(variant.when, row.when)
      assert.deepEqual(variant.requirements, row.requirements)
      assert.equal(variant.fields.length, row.fields.length)
      for (const [i, field] of variant.fields.entries()) {
        const original = row.fields[i]
        assert.deepEqual({ ...field, locked: original.locked, value: original.value }, original)
        if (original.locked) assert.deepEqual(field, original)
        if (field.value !== original.value) assert.equal(field.locked, true)
      }
    }
  }
})

test('段階定義v5では3主攻撃の残りHP条件だけを統合し、重傷前とジューのHP割合を維持する', () => {
  const previous = readDefinition(folder, 'v4')
  const current = readDefinition(folder, 'v5')
  assert.equal(current.previousVersion, previous.version)
  assert.deepEqual(current.counts, { candidates: 1161, operators: 345, skills: 752, stages: 922 })
  const { conditions, changed, removed, added } = compareDefinitions(previous, current)
  assert.deepEqual([conditions, changed.length, removed.length, added.length], [null, 0, 6, 3])
  assert.deepEqual(current.rows.filter(row => row.ignoreNonlethalCap), added)
  assert.deepEqual(added.map(row => [row.skillId, row.stageId]), [
    ['skchr_saga_2', 'impact'], ['skchr_ju_1', 'active'], ['skchr_ju_2', 'normal'],
  ])
  for (const row of added) {
    const group = removed.filter(old => old.stageGroupKey === row.key)
    assert.deepEqual(group.map(r => r.fields.find(f => f.key === 'guard.targetCurrentHp').value), [1000, 10000])
    assert.equal(row.stageGroupKey, undefined)
    assert.ok(row.comparable && !row.fields.some(f => f.key === 'guard.targetCurrentHp'))
    assert.ok(!row.requirements?.some(r => r.condition.key === 'guard.targetCurrentHp'))
    const wound = row.fields.find(f => f.key === 'guard.targetCriticallyWounded')
    assert.deepEqual([wound.value, wound.locked], [false, true])
    if (row.operatorId === 'char_4221_ju') assert.equal(row.fields.find(f => f.key === 'guard.targetHpPercent').value, 25)
  }
})

test('段階定義v6はハルカS2の実回復量だけを発動回数と治療方法で分ける', () => {
  const definition = readDefinition(folder, 'v5')
  const current = readDefinition(folder, 'v6')
  assert.equal(current.previousVersion, definition.version)
  assert.deepEqual(current.counts, { candidates: 1164, operators: 345, skills: 752, stages: 925 })
  const { conditions, changed, removed, added } = compareDefinitions(definition, current)
  assert.deepEqual([conditions, changed.length, removed.length, added.length], [null, 0, 1, 4])
  const key = 'char_4202_haruka:skchr_haruka_2:9:measured'
  assert.equal(removed[0].key, key)
  const healing = row => row.fields.find(field => field.key === 'guard.harukaActualHealing')
  assert.equal(healing(removed[0]).value, 100)
  for (const row of added) {
    assert.ok(row.comparable && row.stageGroupKey === key)
    assert.deepEqual([healing(row).defaultValue, healing(row).locked], [100, true])
  }
  assert.deepEqual(Object.fromEntries(added.map(row => [row.key.slice(key.length + 1), healing(row).value])), {
    'first-heal': 401.25, 'first-bubble': 133.75, 'repeat-heal': 561.75, 'repeat-bubble': 187.25,
  })
})

test('段階定義v7はファントムS2の強化終了後を除き、強化残り2〜9回だけを追加する', () => {
  const definition = readDefinition(folder, 'v6')
  const current = readDefinition(folder, 'v7')
  assert.equal(current.previousVersion, definition.version)
  assert.deepEqual(current.counts, { candidates: 1171, operators: 345, skills: 752, stages: 932 })
  const { conditions, changed, removed, added } = compareDefinitions(definition, current)
  const key = 'char_250_phatom:skchr_phatom_2:9:active'
  assert.deepEqual([conditions, changed, removed.map(row => row.key)], [null, [], [key + ':remaining-0']])
  assert.deepEqual(added.map(row => row.key).sort(), [2, 3, 4, 5, 6, 7, 8, 9].map(n => key + ':remaining-' + n))
  for (const row of added) {
    const stacks = row.fields.find(field => field.key === 'guard.remainingStacks')
    assert.ok(stacks.locked && row.comparable && row.stageGroupKey === key)
    assert.equal(row.key, key + ':remaining-' + stacks.value)
  }
})

test('段階定義v8はブレイズS3の打撃だけを8段階に分け、各打の上昇率を丸めずに固定する', () => {
  const definition = readDefinition(folder, 'v7')
  const current = readDefinition(folder, 'v8')
  assert.equal(current.previousVersion, definition.version)
  assert.deepEqual(current.counts, { candidates: 1178, operators: 345, skills: 752, stages: 939 })
  const { conditions, changed, removed, added } = compareDefinitions(definition, current)
  const key = 'char_017_huang:skchr_huang_3:9:normal'
  assert.deepEqual([conditions, changed, removed.map(row => row.key), added.length], [null, [], [key], 8])
  for (const [index, row] of added.entries()) {
    const bonus = row.fields.find(field => field.key === 'guard.currentAtkBonus')
    assert.equal(row.key, key + ':hit-' + (index + 1))
    assert.ok(row.comparable && row.stageGroupKey === key)
    assert.deepEqual([bonus.locked, bonus.defaultValue, bonus.value], [true, 0.8, 0.8 * (index + 1) / 9])
  }
})

test('段階定義v8の合計ダメージから各スキルの標準条件の得票を再現できる', async () => {
  const definition = readDefinition(folder, 'v8')
  const [totals, votes] = await Promise.all([
    readData('physicalArtsEnemyDamageTotalsV12.json'), readData('damageThreeEnemySpawnDefault.json'),
  ])
  assert.equal(totals.stageDefinitionVersion, definition.version)
  assert.equal(totals.stageDefinitionSha256, definition.definitionSha256)
  assert.equal(totals.stageCount, definition.counts.stages)
  const skills = totals.operators.flatMap(op => op.skills)
  const keys = skills.flatMap(s => s.stages.map(r => r.key)).sort()
  assert.deepEqual(keys, definition.rows.filter(r => r.comparable).map(r => r.key).sort())
  const saved = new Map(votes.statistics.operatorVotes.flatMap(o => o.skills.map(s => [s.key, s.votes])))
  assert.equal(saved.size, skills.length)
  assert.deepEqual(saved.get('["char_017_huang",3,"skchr_huang_3"]'),
    { physicalWins: 7033.0625, ties: 901, artsWins: 3474.9375, count: 11409 })
  for (const { key, stages } of skills) {
    const parts = getStageWeightDenominators(stages)
    for (const outcome of ['physicalWins', 'ties', 'artsWins', 'count']) {
      const sum = stages.reduce((n, stage, i) => n + stage.votes[outcome] / parts[i], 0)
      assert.ok(Math.abs(saved.get(key)[outcome] - sum) < 1e-6, key + ' ' + outcome)
    }
  }
  const gg = votes.statistics.operatorVotes.find(op => op.operatorId === 'char_377_gdglow')
  assert.deepEqual(gg.skills.find(s => s.skillIndex === 3).votes,
    { physicalWins: 3031, ties: 901, artsWins: 7477, count: 11409 })
})

test('得票の事前集計は公開中の段階定義と同じ段階キーを使用する', async () => {
  const votes = await readData('damageThreeEnemySpawnDefault.json')
  const snapshot = readDefinition(folder, latestDefinitionVersion(folder))
  assert.equal(votes.stageDefinitionVersion, snapshot.version)
  assert.equal(votes.stageDefinitionSha256, snapshot.definitionSha256)
  const keys = snapshot.rows.filter(row => row.comparable).map(row => row.key)
  assert.deepEqual(votes.statistics.attackQuartileStages.map(row => row.key).sort(), keys.sort())
})

test('段階数が変わらなくても既定値、集計条件、段階の入れ替えを区別する', () => {
  const rows = baseline.rows.filter(row => row.operatorName === 'ゴールデングロー' && row.skillIndex === 3)
  const original = { conditions: baseline.conditions, rows }
  const next = structuredClone(original)
  next.conditions.stageWeight = 'fixed'
  const active = next.rows.find(row => row.comparable)
  active.fields.find(input => input.key === 'guard.droneState').value = 'CAPPED'
  const other = next.rows.find(row => !row.comparable)
  const removed = other.key
  other.key = 'other'
  const diff = compareDefinitions(original, next)
  assert.equal(diff.conditions.previous.stageWeight, 'equal-among-comparable-stages')
  assert.deepEqual(diff.changed.map(row => [row.key, row.fields]), [[active.key, ['fields']]])
  assert.deepEqual(diff.added.map(row => row.key), ['other'])
  assert.deepEqual(diff.removed.map(row => row.key), [removed])
  assert.throws(() => verifyDefinition(baseline, next), /段階定義 v1 と一致しません/)
})

test('既存版、変更のない版、欠番や重複キーを公開せず、新版と旧版を別々に読み戻せる', async t => {
  const path = await mkdtemp(resolve(tmpdir(), 'skill-stages-'))
  t.after(() => rm(path, { recursive: true, force: true }))
  const { conditions, gameDataRevision, codeRevision, calculationSha256, skillDataSha256 } = baseline
  const data = { conditions, gameDataRevision, codeRevision, calculationSha256, skillDataSha256,
    rows: baseline.rows.filter(row => row.comparable).slice(0, 2) }
  const first = await publishDefinition(path, 'v1', '初版', data)
  await assert.rejects(publishDefinition(path, 'v1', '上書き', data), /連番/)
  await assert.rejects(publishDefinition(path, 'v3', '欠番', data), /連番/)
  await assert.rejects(publishDefinition(path, 'v2', '  ', data), /更新概要/)
  await assert.rejects(publishDefinition(path, 'v2', '再生成', { ...data, rows: data.rows.toReversed() }), /前版と/)
  await assert.rejects(publishDefinition(path, 'v2', '重複', { ...data, rows: [data.rows[0], data.rows[0]] }), /重複/)
  data.rows[0].label = '変更後'
  const second = await publishDefinition(path, 'v2', '最初の段階名を変更。', data)
  assert.equal(latestDefinitionVersion(path), 'v2')
  assert.equal(second.previousVersion, first.version)
  assert.deepEqual(readDefinition(path, 'v1'), first)
  assert.deepEqual(verifyDefinition(second, data), { stageDefinitionVersion: 'v2', stageDefinitionSha256: second.definitionSha256 })
})
