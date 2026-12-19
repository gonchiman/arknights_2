import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { SdPlaybackControls, type SdPlaybackOptions } from './OperatorSdControls'

interface OperatorSdVideoProps extends SdPlaybackOptions {
  url: string
  playId: number
  label: string
  from?: number
  to?: number
  children: ReactNode
  onTime?: (absoluteSeconds: number) => void
}

export function OperatorSdVideo({
  url, playId, label, from = 0, to, children, onTime, loop, onLoopChange, speed, onSpeedChange,
}: OperatorSdVideoProps) {
  const ref = useRef<HTMLVideoElement>(null)
  const [attempt, setAttempt] = useState(0)
  const [error, setError] = useState(false)
  const [duration, setDuration] = useState(0)
  const [position, setPosition] = useState(0)
  const [playing, setPlaying] = useState(false)

  function report(time: number) {
    setPosition(time)
    onTime?.(from + time)
  }

  function fail() {
    ref.current?.pause()
    setError(true)
    setPlaying(false)
  }

  function play(video: HTMLVideoElement) {
    if (document.hidden) return
    video.play().catch(reason => {
      if (video !== ref.current || reason.name === 'AbortError') return
      // Muted autoplay may still require an explicit press of the play button.
      if (reason.name === 'NotAllowedError') setPlaying(false)
      else fail()
    })
  }

  const ready = useEffectEvent((video: HTMLVideoElement) => {
    const length = Math.min(to ?? video.duration, video.duration) - from
    if (!Number.isFinite(length) || length <= 0) return fail()
    setDuration(length)
    video.playbackRate = speed
    video.currentTime = from
    report(0)
    play(video)
  })

  // Seeking within a recording should keep its buffer and the focused action
  // button. A new source or a retry replaces only the video element.
  useLayoutEffect(() => {
    const video = ref.current!
    setError(false)
    setDuration(0)
    setPosition(0)
    setPlaying(false)
    const start = () => ready(video)
    if (video.error) fail()
    else if (video.readyState >= HTMLMediaElement.HAVE_METADATA) start()
    else video.addEventListener('loadedmetadata', start, { once: true })
    return () => {
      video.removeEventListener('loadedmetadata', start)
      video.pause()
    }
  }, [url, playId, from, to, attempt])

  function seek(video: HTMLVideoElement, time: number) {
    // Stay on the last frame and avoid firing ended for a manual seek.
    const target = time >= duration ? Math.max(0, duration - 0.001) : time
    video.currentTime = from + target
    report(time)
  }

  function finish(video: HTMLVideoElement) {
    if (loop && !document.hidden) {
      seek(video, 0)
      if (video.paused) play(video)
    } else {
      video.pause()
      if (video.ended) report(duration)
      else seek(video, duration)
    }
  }

  // timeupdate is too infrequent to stop at the end of a short skill phase.
  const update = useEffectEvent((video: HTMLVideoElement) => {
    const time = Math.max(0, video.currentTime - from)
    if (time >= duration) finish(video)
    else if (Math.abs(time - position) >= 0.025) report(time)
  })
  useEffect(() => {
    const video = ref.current
    if (!video || !playing) return
    let frame: number
    const tick = () => {
      if (video.paused) return
      update(video)
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [playing, url, attempt, playId])

  useEffect(() => {
    const video = ref.current!
    function pauseHidden() {
      if (document.hidden) video.pause()
    }
    document.addEventListener('visibilitychange', pauseHidden)
    return () => {
      document.removeEventListener('visibilitychange', pauseHidden)
    }
  }, [attempt, url])

  useEffect(() => {
    if (ref.current) ref.current.playbackRate = speed
  }, [speed])

  useEffect(() => {
    if (duration || error) return
    const timer = window.setTimeout(() => {
      fail()
      ref.current?.removeAttribute('src')
      ref.current?.load()
    }, 30000)
    return () => window.clearTimeout(timer)
  }, [duration, error, attempt, url, playId])

  function toggle() {
    const video = ref.current!
    if (!video.paused) return video.pause()
    if (position >= duration || video.ended) seek(video, 0)
    play(video)
  }

  return <div className="operator-sd-video">
    <div className="operator-sd-video-stage">
      <video key={url + ':' + attempt} ref={ref} aria-label={label} src={url} muted playsInline preload="auto"
        hidden={error || !duration}
        onError={fail}
        onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
        onEnded={event => finish(event.currentTarget)} />
      {error ? <span role="alert">動画を再生できませんでした。
        <button type="button" className="button secondary" onClick={() => setAttempt(n => n + 1)}>再読み込み</button>
      </span> : !duration && <span role="status">読み込み中…</span>}
    </div>
    {children}
    <SdPlaybackControls playing={playing} duration={error ? 0 : duration} position={position}
      onToggle={toggle} onSeek={seconds => {
        const video = ref.current!
        video.pause()
        seek(video, seconds)
      }} loop={loop} onLoopChange={onLoopChange} speed={speed} onSpeedChange={onSpeedChange} />
  </div>
}
