import { BaseTexture, Renderer } from '@pixi/core'
import { BinaryInput, MixBlend, MixDirection, TextureAtlas } from '@pixi-spine/base'
import { AtlasAttachmentLoader, SkeletonBinary, SkeletonJson, Spine } from '@pixi-spine/runtime-3.8'
import { getSdActions, type SdAction } from './operatorSdActions'
import { SdModelError, type SdModelFiles } from './operatorSdFiles'

// This entire module, including PixiJS, is loaded only for a selected model.
export type SdPlayer = Awaited<ReturnType<typeof openSdPlayer>>

function checkVersion(version: unknown) {
  if (typeof version !== 'string' || !/^3\.8(?:\.|$)/.test(version) || version === '3.8.75') {
    throw new SdModelError('対応するモデルは Spine 3.8 です（3.8.75 を除く）。')
  }
}

function parseSkeleton(bytes: Uint8Array, json: boolean) {
  try {
    if (json) {
      const data = JSON.parse(new TextDecoder().decode(bytes))
      checkVersion(data?.skeleton?.spine)
      return (loader: AtlasAttachmentLoader) => new SkeletonJson(loader).readSkeletonData(data)
    }
    const header = new BinaryInput(bytes)
    header.readString() // hash
    checkVersion(header.readString())
    return (loader: AtlasAttachmentLoader) => new SkeletonBinary(loader).readSkeletonData(bytes)
  } catch (error) {
    if (error instanceof SyntaxError || error instanceof RangeError) throw new SdModelError('スケルトンの形式を確認してください。')
    throw error
  }
}

async function decodeImage(file: File) {
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    return image
  } catch {
    throw new SdModelError(file.name + ' を読み込めませんでした。')
  } finally {
    URL.revokeObjectURL(url)
  }
}

// Atlas page names are looked up only in the user's selection. They never
// become URLs, including when a page references an absolute or remote path.
function readAtlas(text: string, files: File[], textures: BaseTexture[], signal: AbortSignal) {
  return new Promise<TextureAtlas>((resolve, reject) => {
    new TextureAtlas(text, (path, done) => {
      const name = path.split(/[\\/]/).at(-1)!.toLowerCase()
      const pages = files.filter(file => file.name.toLowerCase() === name)
      if (pages.length !== 1) return reject(new SdModelError('アトラスに対応する ' + name + ' を選択してください。'))
      decodeImage(pages[0]).then(image => {
        signal.throwIfAborted()
        const texture = new BaseTexture(image)
        textures.push(texture)
        done(texture)
      }).catch(reject)
    }, resolve)
  })
}

export async function openSdPlayer(host: HTMLElement, files: SdModelFiles, signal: AbortSignal) {
  const [data, text] = await Promise.all([files.skeleton.arrayBuffer(), files.atlas.text()])
  signal.throwIfAborted()
  const read = parseSkeleton(new Uint8Array(data), /\.json$/i.test(files.skeleton.name))
  if (!text.trim()) throw new SdModelError('アトラスが空です。')
  const textures: BaseTexture[] = []
  let model: Spine | undefined
  let renderer: Renderer | undefined
  let observer: ResizeObserver | undefined
  function destroy() {
    observer?.disconnect()
    model?.destroy()
    textures.forEach(texture => texture.destroy())
    renderer?.destroy(true)
  }
  try {
    const atlas = await readAtlas(text, files.images, textures, signal)
    signal.throwIfAborted()
    try {
      model = new Spine(read(new AtlasAttachmentLoader(atlas)))
    } catch {
      throw new SdModelError('スケルトンとアトラスの組み合わせを確認してください。')
    }
    const spine = model
    spine.autoUpdate = false
    const actions = getSdActions(spine.spineData.animations)
    if (!actions.length) throw new SdModelError('動作が収録されていません。')
    try {
      renderer = new Renderer({ backgroundAlpha: 0, antialias: true, resolution: Math.min(devicePixelRatio, 2) })
    } catch {
      throw new SdModelError('WebGL を利用できないため、Spine を表示できません。')
    }
    const view = renderer
    host.appendChild(view.view as HTMLCanvasElement)
    const { skeleton } = spine
    let bounds: { left: number; top: number; width: number; height: number } | undefined

    function resize() {
      if (!bounds || !host.clientWidth || !host.clientHeight) return
      const { left, top, width, height } = bounds
      const { clientWidth: w, clientHeight: h } = host
      view.resize(w, h)
      spine.scale.set(0.91 * Math.min(w / width, h / height))
      spine.pivot.set(left + width / 2, top + height / 2)
      spine.position.set(w / 2, h / 2)
      view.render(spine)
    }
    observer = new ResizeObserver(resize)
    observer.observe(host)

    // Apply absolute times so scrubbing backwards matches forward playback.
    // No animation-state tracks or automatic ticker advance the pose again.
    function pose(name: string, time: number) {
      skeleton.setToSetupPose()
      spine.spineData.findAnimation(name)!.apply(skeleton, -1, time, false, [], 1, MixBlend.setup, MixDirection.mixIn)
    }

    function fit(action: SdAction) {
      // Keep a single frame of reference across all phases, even on pause.
      let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity
      // Measure the rendered sprites and meshes. The 3.8 loader leaves
      // region offsets unset, so Skeleton.getBounds can return zero size.
      for (const clip of action.clips) {
        const samples = Math.min(32, Math.max(1, Math.ceil(clip.duration * 15)))
        for (let i = 0; i <= samples; i++) {
          pose(clip.name, clip.duration * i / samples)
          spine.update(0)
          const rect = spine.getLocalBounds()
          if (rect.width <= 0 || rect.height <= 0) continue
          left = Math.min(left, rect.x)
          top = Math.min(top, rect.y)
          right = Math.max(right, rect.right)
          bottom = Math.max(bottom, rect.bottom)
        }
      }
      if (!Number.isFinite(left + top + right + bottom)) throw new Error('この動作に表示できる画像がありません。')
      bounds = { left, top, width: right - left, height: bottom - top }
      pose(action.clips[0].name, 0)
      spine.update(0)
      resize()
    }

    function draw(name: string, time: number) {
      pose(name, time)
      spine.update(0)
      view.render(spine)
    }
    return { actions, fit, draw, destroy }
  } catch (error) {
    destroy()
    throw error
  }
}
