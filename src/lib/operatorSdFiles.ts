export type SdFacing = 'front' | 'back' | 'base'
export type SdModelFiles = { skeleton: File; atlas: File; images: File[] }
export type SdLibrary = Record<string, Partial<Record<SdFacing, SdModelFiles>>>

export class SdModelError extends Error {}

const skeletonExt = /\.(?:skel(?:\.bytes)?|json)$/i
const atlasExt = /\.atlas(?:\.txt)?$/i
const operatorId = /char_\d+_[a-z0-9]+/g

function detectFacing(path: string): SdFacing | undefined {
  // A specific subdirectory such as BattleBack takes priority over a parent named build.
  for (const part of path.replace(operatorId, '').split('/').reverse()) {
    const side = part.match(/(?:^|[^a-z0-9])(?:battle[ _-]?)?(front|back|base|build(?:ing)?)(?:$|[^a-z0-9])/)
    if (side) return side[1] === 'back' ? 'back' : side[1] === 'front' ? 'front' : 'base'
  }
}

function groupFiles(files: readonly File[]) {
  const folders = new Map<string, { skeletons: File[]; atlases: File[]; images: File[] }>()
  for (const file of files) {
    const name = file.name
    const key = skeletonExt.test(name) ? 'skeletons' : atlasExt.test(name) ? 'atlases' : /\.png$/i.test(name) ? 'images' : undefined
    if (!key || name.startsWith('.')) continue
    const path = file.webkitRelativePath?.replaceAll('\\', '/') || name
    const directory = path.slice(0, path.lastIndexOf('/') + 1)
    if (!folders.has(directory)) folders.set(directory, { skeletons: [], atlases: [], images: [] })
    folders.get(directory)![key].push(file)
  }
  return folders
}

// A folder may contain many operators and multiple views with identical file names.
// Keep File handles here and defer reading the atlas and its PNG pages until playback.
export function indexSdFiles(
  files: readonly File[], selectedId: string, ids: readonly string[], facing: SdFacing = 'front',
): SdLibrary {
  const roster = new Map(ids.map(id => [id.toLowerCase(), id]))
  const models: { id?: string; side: SdFacing; files: SdModelFiles }[] = []
  for (const [directory, { skeletons, atlases, images }] of groupFiles(files)) {
    if (!images.length || !skeletons.length) continue
    for (const atlas of atlases) {
      const stem = atlas.name.replace(atlasExt, '').toLowerCase()
      const exact = skeletons.filter(file => file.name.replace(skeletonExt, '').toLowerCase() === stem)
      const candidates = exact.length ? exact : atlases.length === 1 ? skeletons : []
      // Ignore unrelated JSON metadata when a binary skeleton is available.
      const binary = candidates.filter(file => !/\.json$/i.test(file.name))
      const matches = binary.length ? binary : candidates
      if (matches.length !== 1) continue
      const skeleton = matches[0]
      const path = (directory + atlas.name + '/' + skeleton.name).toLowerCase()
      const keys = new Set(path.match(operatorId))
      if (keys.size > 1) continue
      const [key] = keys
      const pages = images.filter(image => {
        const owner = image.name.toLowerCase().match(operatorId)?.[0]
        return !owner || owner === (key ?? selectedId.toLowerCase())
      })
      if (!pages.length) continue
      models.push({ id: key, side: detectFacing(path) ?? facing, files: { skeleton, atlas, images: pages } })
    }
  }

  const library: SdLibrary = {}
  for (const model of models) {
    const id = model.id ? roster.get(model.id) : models.length === 1 ? selectedId : undefined
    if (!id) continue
    const views = library[id] ??= {}
    if (views[model.side]) throw new Error('同じオペレーターの同じ向きに複数のモデルがあります。1組ずつ選択してください。')
    views[model.side] = model.files
  }
  if (!Object.keys(library).length) {
    if (models.length) throw new Error('名簿と照合できません。オペレーターIDを確認するか、1組ずつ選択してください。')
    throw new Error('同じフォルダのスケルトン（.skel または .json）、.atlas、PNGをまとめて選択してください。')
  }
  return library
}
