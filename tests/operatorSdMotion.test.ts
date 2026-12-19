import assert from 'node:assert/strict'
import test from 'node:test'
import roster from '../src/data/operatorSdRoster.json' with { type: 'json' }
import clips from '../src/data/operatorSdClips.json' with { type: 'json' }
import { getOperatorSdSource } from '../src/lib/operatorSdSource.ts'
import { currentSdSegment, getSdMotions, getSdSegment } from '../src/lib/operatorSdMotion.ts'

test('SDの動画目録は名簿にあるオペレーターの標準コーデだけを参照する', () => {
  const ids = new Set(roster.map(op => op.operatorId))
  const slugs = new Set<string>()
  for (const [id, entry] of Object.entries(clips)) {
    assert.ok(ids.has(id), id)
    assert.match(entry.slug, /^[a-zA-Z0-9-]+$/)
    assert.ok(!slugs.has(entry.slug))
    slugs.add(entry.slug)
    const files = Object.values(entry.battle)
    if ('base' in entry) files.push(entry.base)
    assert.equal(files.length, new Set(files).size, id)
    for (const file of files) assert.match(file, /^[A-Za-z0-9_-]+$/)
    assert.ok(getSdMotions(id).battle.length)
  }
})

test('基地は待機WebMを優先し、静止画が背景付きなら同じ人物の基地動画を使う', () => {
  for (const { operatorId } of roster) {
    const { base, battle } = getSdMotions(operatorId)
    const still = getOperatorSdSource(operatorId)!
    assert.ok(base, operatorId)
    if (still.kind === 'frame') assert.equal(base.url, still.url)
    else assert.equal(base.url.replace(/normal-(?=\d{17}\.mp4$)/, '').replace(/\.mp4$/, '.webp'), still.url)
    assert.ok(battle.every(clip => clip.url !== base.url))
  }
  assert.deepEqual(getSdMotions('char_501_durin').battle, [])
  assert.deepEqual(getSdMotions('../invalid'), { battle: [], base: undefined })
})

test('戦闘の動作名はファイル順で決めず、配置やスキルがない場合も扱う', () => {
  const battle = (name: string) => getSdMotions(roster.find(op => op.operatorName === name)!.operatorId).battle
  assert.deepEqual(battle('スルト').map(m => m.label), ['配置', '待機', '通常攻撃', 'S2', 'S3'])
  assert.deepEqual(battle('ペドロ').map(m => m.label), ['S1', '配置', 'S2'])
  assert.equal(battle('チェン').length, 1)
  assert.match(battle('チェン')[0].url, /normal_1\.mp4$/)
  assert.equal(battle('スポット').length, 1)
  assert.match(battle('スポット')[0].url, /normal_3\.mp4$/)
  const [deploy, idle, attack] = battle('スルト')
  assert.equal(deploy.url, attack.url)
  assert.equal(deploy.to, idle.from)
  assert.equal(idle.to, attack.from)
})

test('区間は時間順で隙間や重複がなく、境界時刻で次に進む。0番は通し再生', () => {
  for (const op of roster) {
    const { battle } = getSdMotions(op.operatorId)
    assert.equal(new Set(battle.map(clip => clip.label)).size, battle.length)
    for (const clip of battle) {
      assert.equal(getSdSegment(clip, 0), clip)
      if (!clip.segments) continue
      let next = 0
      for (const [index, segment] of clip.segments.entries()) {
        assert.equal(segment.from ?? 0, next)
        assert.equal(getSdSegment(clip, index + 1), segment)
        assert.equal(currentSdSegment(clip, next), segment.label)
        assert.ok((segment.to ?? Infinity) > next)
        next = segment.to ?? Infinity
      }
      assert.equal(next, Infinity)
    }
  }
  const s3 = getSdMotions('char_350_surtr').battle.find(m => m.label === 'S3')!
  assert.equal(currentSdSegment(s3, 0.88), '待機')
  assert.equal(currentSdSegment(s3, 1.32), '攻撃2')
})
