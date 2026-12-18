import { useEffect, useRef, useState } from 'react'
import { getOperatorSdSource } from '../lib/operatorSdSource'

// Relax frames have a wide transparent margin. Measure the visible artwork
// once so a square thumbnail also fits long ears and wide weapons.
function fitFrame(video: HTMLVideoElement) {
  const canvas = document.createElement('canvas')
  const width = canvas.width = video.videoWidth
  const height = canvas.height = video.videoHeight
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context || !width || !height) throw new Error('SDの描画に失敗しました')
  context.drawImage(video, 0, 0)
  const { data } = context.getImageData(0, 0, width, height)
  let left = width, top = height, right = 0, bottom = 0
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] < 16) continue
      left = Math.min(left, x)
      right = Math.max(right, x)
      top = Math.min(top, y)
      bottom = Math.max(bottom, y)
    }
  }
  if (right < left) throw new Error('SDが空です')
  const padding = 12
  canvas.width = right - left + 1 + 2 * padding
  canvas.height = bottom - top + 1 + 2 * padding
  context.drawImage(video, padding - left, padding - top)
  return canvas
}

// Share a single paused frame between the candidate and its large preview.
// Drop the decoder as soon as the frame is drawn or the last viewer leaves.
function readFrame(url: string) {
  const video = document.createElement('video')
  video.crossOrigin = 'anonymous'
  video.muted = true
  video.playsInline = true
  video.preload = 'auto'
  let timer: number
  function release() {
    if (!video.hasAttribute('src')) return
    window.clearTimeout(timer)
    video.onloadeddata = video.onerror = null
    video.removeAttribute('src')
    video.load()
  }
  const ready = new Promise<HTMLCanvasElement>((resolve, reject) => {
    const fail = () => { release(); reject(new Error('SDを読み込めませんでした')) }
    timer = window.setTimeout(fail, 30000)
    video.onerror = fail
    video.onloadeddata = () => {
      try { resolve(fitFrame(video)) }
      catch (error) { reject(error) }
      finally { release() }
    }
    video.src = url
  })
  return { ready, release, viewers: 0 }
}

const frames = new Map<string, ReturnType<typeof readFrame>>()

export function OperatorSdImage({ operatorId, name, onRetry }: { operatorId: string; name?: string; onRetry?: () => void }) {
  const source = getOperatorSdSource(operatorId)
  const url = source?.url
  const kind = source?.kind
  const ref = useRef<HTMLCanvasElement>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')

  useEffect(() => {
    if (!url || kind !== 'frame') return
    let active = true
    const frame = frames.get(url) ?? readFrame(url)
    frames.set(url, frame)
    frame.viewers++
    frame.ready.then(image => {
      const canvas = ref.current
      if (!active || !canvas) return
      const scale = name ? 1 : Math.min(1, 192 / image.height)
      canvas.width = Math.round(image.width * scale)
      canvas.height = Math.round(image.height * scale)
      const context = canvas.getContext('2d')!
      context.imageSmoothingQuality = 'high'
      context.drawImage(image, 0, 0, canvas.width, canvas.height)
      setStatus('ready')
    }).catch(() => {
      if (frames.get(url) === frame) frames.delete(url)
      if (active) setStatus('error')
    })
    return () => {
      active = false
      if (--frame.viewers === 0 && frames.get(url) === frame) {
        frames.delete(url)
        frame.release()
      }
    }
  }, [url, kind, name])

  const label = name ? name + 'のSD' : ''
  return <span className="operator-sd-image" aria-hidden={name ? undefined : true}>
    {kind === 'image' && <img src={url} alt={label} hidden={status !== 'ready'}
      onLoad={() => setStatus('ready')} onError={() => setStatus('error')} />}
    {kind === 'frame' && <canvas ref={ref} role="img" aria-label={label} hidden={status !== 'ready'} />}
    {!source ? <span>SD未収録</span> : status === 'loading' ? <span>読み込み中…</span>
      : status === 'error' && (name ? <span role="status">SDを読み込めませんでした。
        {onRetry && <button className="button secondary" type="button" onClick={onRetry}>再読み込み</button>}
      </span> : <span>取得失敗</span>)}
  </span>
}
