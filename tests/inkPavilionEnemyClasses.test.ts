import assert from 'node:assert/strict'
import test from 'node:test'
import { buildInkPavilionEnemyClasses, generateInkPavilionEnemyClasses } from '../scripts/generateInkPavilionEnemyClasses.mjs'
import classes from '../src/data/ink-pavilion/enemy-classes-v1.json' with { type: 'json' }
import enemies from '../src/data/ink-pavilion/v1.json' with { type: 'json' }
import { INK_PAVILION_ENEMY_CLASS_VERSION, getInkPavilionEnemyClass } from '../src/lib/inkPavilionEnemyClasses.ts'

const handbook = {
  enemyData: {
    enemy_1123_spsbr_2: { enemyLevel: 'NORMAL' },
    enemy_10166_tjgdlb: { enemyLevel: 'ELITE' },
    enemy_10167_tjgsfj_2: { enemyLevel: 'ELITE' },
    enemy_10169_tjgtsz_2: { enemyLevel: 'ELITE' },
    enemy_10168_tjgly: { enemyLevel: 'ELITE' },
    enemy_3012_tjgcb: { enemyLevel: 'NORMAL' },
    enemy_10164_tjgxb: { enemyLevel: 'NORMAL' },
    enemy_10058_cjfrog: { enemyLevel: 'ELITE' },
    other: { enemyLevel: 'BOSS' },
  },
}

test('固定版の敵図鑑で基本出現と条件付き出現の全種を区分する', () => {
  assert.equal(classes.version, INK_PAVILION_ENEMY_CLASS_VERSION)
  assert.equal(classes.enemySnapshotVersion, enemies.version)
  assert.equal(classes.source.revision, enemies.source.revision)
  assert.deepEqual(classes.source.file, enemies.source.files.find(({ path }) => path === 'excel/enemy_handbook_table.json'))
  assert.deepEqual(buildInkPavilionEnemyClasses(handbook), classes)
  for (const { id } of [...enemies.defaultEnemies, ...enemies.conditionalEnemies]) {
    assert.equal(getInkPavilionEnemyClass(id), handbook.enemyData[id as keyof typeof handbook.enemyData].enemyLevel)
  }
  assert.equal(getInkPavilionEnemyClass('other'), 'UNKNOWN')
  assert.equal(getInkPavilionEnemyClass('constructor'), 'UNKNOWN')
})

test('固定版の敵図鑑と一致しない入力を拒否する', async () => {
  assert.throws(() => buildInkPavilionEnemyClasses({ enemyData: {} }), /Unrecognized Ink Pavilion enemy class/)
  await assert.rejects(
    generateInkPavilionEnemyClasses({ fetchImpl: async () => new Response(JSON.stringify(handbook)) }),
    /Unexpected Ink Pavilion enemy handbook SHA-256/,
  )
})
