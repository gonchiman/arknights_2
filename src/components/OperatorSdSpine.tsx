import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { getSdTimeline } from '../lib/operatorSdActions'
import { indexSdFiles, SdModelError, type SdFacing, type SdLibrary, type SdModelFiles } from '../lib/operatorSdFiles'
import type { SdPlayer } from '../lib/operatorSdSpine'
import { MotionButtons, SdPlaybackControls, type SdPlaybackOptions } from './OperatorSdControls'

const views = [['front', '戦闘・正面'], ['back', '戦闘・背面'], ['base', '基地']] as const

function Playback({ player, ...options }: SdPlaybackOptions & { player: SdPlayer }) {
  const [actionIndex, setAction] = useState(0)
  const [cut, setCut] = useState(0)
  const [position, setPosition] = useState(0)
  const [playing, setPlaying] = useState(!document.hidden)
  const [error, setError] = useState(false)
  const positionRef = useRef(0)
  const action = player.actions[actionIndex]
  const timeline = useMemo(() => getSdTimeline(action, cut), [action, cut])
  const { duration } = timeline
  const phase = action.clips.length > 1 && !cut ? timeline.at(position).label : undefined

  function choose(nextAction: number, nextCut = 0) {
    setAction(nextAction)
    setCut(nextCut)
    setPlaying(!document.hidden)
    positionRef.current = 0
    setPosition(0)
  }

  useLayoutEffect(() => {
    try {
      player.fit(action)
      setError(false)
    } catch {
      setError(true)
    }
  }, [player, action])

  useLayoutEffect(() => {
    if (error) return
    const frame = timeline.at(position)
    try {
      player.draw(frame.name, frame.time)
    } catch {
      setError(true)
    }
  }, [player, timeline, position, error])

  useEffect(() => {
    if (!playing || !duration || error) return
    let last = performance.now()
    let id: number
    function tick(now: number) {
      const time = positionRef.current + Math.max(0, now - last) * options.speed / 1000
      last = now
      positionRef.current = options.loop ? time % duration : Math.min(duration, time)
      setPosition(positionRef.current)
      if (positionRef.current >= duration) setPlaying(false)
      else id = requestAnimationFrame(tick)
    }
    const pauseHidden = () => {
      if (document.hidden) setPlaying(false)
    }
    document.addEventListener('visibilitychange', pauseHidden)
    id = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(id)
      document.removeEventListener('visibilitychange', pauseHidden)
    }
  }, [playing, timeline, duration, options.speed, options.loop, error])

  return <>
    {error ? <span className="operator-sd-motion-error" role="alert">この動作を表示できません。</span>
      : phase && <span className="operator-sd-phase">{action.label} {phase}</span>}
    <div className="operator-sd-motions">
      <MotionButtons label="動作" items={player.actions.map(a => a.label)} active={actionIndex} choose={choose} />
      {action.clips.length > 1 && <MotionButtons label="区間" items={['通し', ...action.clips.map(clip => clip.label)]}
        active={cut} choose={i => choose(actionIndex, i)} />}
    </div>
    <SdPlaybackControls {...options} duration={error ? 0 : duration} position={position} playing={!error && playing && !!duration}
      onToggle={() => position >= duration ? choose(actionIndex, cut) : setPlaying(!playing)}
      onSeek={seconds => {
        setPlaying(false)
        positionRef.current = seconds
        setPosition(seconds)
      }} />
  </>
}

function SpineStage({ files, label, children, ...options }: SdPlaybackOptions & {
  files: SdModelFiles; label: string; children: ReactNode
}) {
  const host = useRef<HTMLDivElement>(null)
  const [player, setPlayer] = useState<SdPlayer>()
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    let current: SdPlayer | undefined
    async function load() {
      try {
        const { openSdPlayer } = await import('../lib/operatorSdSpine')
        if (signal.aborted) return
        current = await openSdPlayer(host.current!, files, signal)
        if (signal.aborted) current.destroy()
        else setPlayer(current)
      } catch (reason) {
        if (!signal.aborted) setError(reason instanceof SdModelError ? reason.message : 'Spine モデルを読み込めませんでした。')
      }
    }
    void load()
    return () => {
      controller.abort()
      current?.destroy()
    }
  }, [files])

  return <>
    <div className="operator-sd-video-stage operator-sd-spine-stage">
      <div ref={host} role="img" aria-label={label} />
      {error ? <span role="alert">{error}</span> : !player && <span role="status">読み込み中…</span>}
    </div>
    {children}
    {player && <Playback player={player} {...options} />}
  </>
}

export function OperatorSdSpine({ operatorId, name, ids, models, onImport, children, ...options }: SdPlaybackOptions & {
  operatorId: string; name: string; ids: readonly string[]; models?: SdLibrary[string]
  onImport: (library: SdLibrary) => void
  children: ReactNode
}) {
  const [facing, setFacing] = useState<SdFacing>(() => views.find(([key]) => models?.[key])?.[0] ?? 'front')
  const [revision, setRevision] = useState(0)
  const [error, setError] = useState('')
  const picker = useRef<HTMLInputElement>(null)
  const folder = useRef<HTMLInputElement>(null)
  const files = models?.[facing]
  const label = views.find(([key]) => key === facing)![1]

  function load(input: HTMLInputElement) {
    const selected = Array.from(input.files ?? [])
    input.value = ''
    if (!selected.length) return
    try {
      const additions = indexSdFiles(selected, operatorId, ids, facing)
      const added = additions[operatorId]
      if (added && !added[facing]) setFacing(views.find(([key]) => added[key])![0])
      onImport(additions)
      setRevision(n => n + 1)
      setError('')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'ファイルを確認してください。')
    }
  }

  return <div className={'operator-sd-video operator-sd-spine' + (files ? '' : ' empty')}>
    {files ? <SpineStage {...options} key={facing + revision} files={files} label={name + ' ' + label}>
      {children}
    </SpineStage> : children}
    <div className="operator-sd-motions">
      <MotionButtons label="モデル" items={views.map(([, title]) => title)} active={views.findIndex(([id]) => id === facing)}
        choose={i => { setFacing(views[i][0]); setError('') }} />
    </div>
    <div className="operator-sd-spine-files">
      <input ref={picker} type="file" hidden multiple accept=".skel,.bytes,.json,.atlas,.txt,.png"
        onChange={e => load(e.currentTarget)} />
      <input ref={folder} type="file" hidden multiple {...{ webkitdirectory: '' }} onChange={e => load(e.currentTarget)} />
      <button type="button" className="button secondary" onClick={() => picker.current?.click()}>ファイルを選択</button>
      <button type="button" className="button secondary" onClick={() => folder.current?.click()}>フォルダを選択</button>
      <span>{files ? files.skeleton.name : 'Spine 3.8　.skel または .json ＋ .atlas ＋ .png'}</span>
    </div>
    {error && <span role="alert">{error}</span>}
  </div>
}
