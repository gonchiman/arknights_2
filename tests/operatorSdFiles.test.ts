import assert from 'node:assert/strict'
import test from 'node:test'
import { indexSdFiles } from '../src/lib/operatorSdFiles.ts'

const amiya = 'char_002_amiya'
const surtr = 'char_350_surtr'
const ids = [amiya, surtr]

function file(path: string) {
  const file = new File([], path.split('/').pop()!)
  if (path.includes('/')) Object.defineProperty(file, 'webkitRelativePath', { value: path })
  return file
}
function model(path: string) {
  return ['.skel', '.atlas', '.png'].map(ext => file(path + ext))
}

test('正面・背面・基地の同名ファイルをフォルダ別に読み込み、別のオペレーターにも対応する', () => {
  const front = model('spine/' + surtr + '/front/' + surtr)
  const back = model('spine/' + surtr + '/back/' + surtr)
  const base = model('spine/Building/' + surtr + '/model')
  const other = model('spine/BattleBack/' + amiya)
  const otherFront = model('spine/BattleFront/' + amiya)
  const library = indexSdFiles([
    ...back, ...front, ...base, ...other, ...otherFront, file('spine/info.json'), file('spine/README.txt'),
  ], amiya, ids)
  assert.equal(library[surtr].front?.skeleton, front[0])
  assert.equal(library[surtr].back?.atlas, back[1])
  assert.equal(library[surtr].base?.images[0], base[2])
  assert.equal(library[amiya].back?.skeleton, other[0])
  assert.equal(library[amiya].front?.skeleton, otherFront[0])
  assert.equal(library[amiya].base, undefined)
})

test('IDなしの1組を選択中の人物と向きに割り当て、別名のアトラスと複数のPNGも渡す', () => {
  const files = ['model.JSON', 'texture.atlas.txt', 'page1.png', 'page2.PNG'].map(file)
  const result = indexSdFiles(files, amiya, ids, 'back')
  assert.deepEqual(result[amiya].back, { skeleton: files[0], atlas: files[1], images: files.slice(2) })
  assert.equal(indexSdFiles(files, surtr, ids)[surtr].front?.skeleton, files[0])
})

test('大文字と小文字、拡張子の違い、同じフォルダの複数モデルに対応する', () => {
  const files = ['build_Char_350_SURTR.skel.bytes', 'build_char_350_surtr.ATLAS', surtr + '.png', 'meta.json'].map(file)
  const library = indexSdFiles([...files, ...model(amiya)], amiya, ids)
  assert.equal(library[surtr].base?.skeleton, files[0])
  assert.deepEqual(library[surtr].base?.images, [files[2]])
  assert.deepEqual(library[amiya].front?.images.map(file => file.name), [amiya + '.png'])
})

test('IDの不一致、名簿外のID、複数の匿名モデル、重複するモデルを誤って登録しない', () => {
  assert.throws(() => indexSdFiles(model('char_999_unknown'), amiya, ids), /名簿/)
  assert.throws(() => indexSdFiles(model(amiya + '/' + surtr), amiya, ids), /選択/)
  assert.throws(() => indexSdFiles([...model('one/a'), ...model('two/b')], amiya, ids), /照合/)
  assert.throws(() => indexSdFiles([...model('one/' + surtr), ...model('two/' + surtr)], amiya, ids), /複数/)
  const library = indexSdFiles([...model('unknown'), ...model(surtr)], amiya, ids)
  assert.deepEqual(Object.keys(library), [surtr])
})

test('PNGやスケルトンが不足する場合や別フォルダに分かれている場合は案内する', () => {
  for (const paths of [
    ['model.atlas', 'model.png'], ['model.json', 'model.atlas', 'notes.txt', 'model.jpg'],
    ['a/model.skel', 'b/model.atlas', 'b/model.png'], ['a.skel', 'b.skel', 'c.atlas', 'c.png'],
  ]) {
    assert.throws(() => indexSdFiles(paths.map(file), amiya, ids), /スケルトン.*atlas.*PNG/)
  }
})
