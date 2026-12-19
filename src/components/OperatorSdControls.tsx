import './EnemyChartImage.css'
import './OperatorSdVideo.css'

export interface SdPlaybackOptions {
  loop: boolean
  onLoopChange: (value: boolean) => void
  speed: number
  onSpeedChange: (value: number) => void
}

export function MotionButtons({ label, items, active, choose }: {
  label: string; items: readonly string[]; active: number; choose: (i: number) => void
}) {
  return <div className="operator-sd-motion-line" role="group" aria-label={label}>
    <span>{label}</span>
    <div>{items.map((item, index) => <button key={item} type="button"
      aria-pressed={active === index} onClick={() => choose(index)}>{item}</button>)}</div>
  </div>
}

export function SdPlaybackControls({
  playing, duration, position, onToggle, onSeek, loop, onLoopChange, speed, onSpeedChange,
}: SdPlaybackOptions & {
  playing: boolean
  duration: number
  position: number
  onToggle: () => void
  onSeek: (seconds: number) => void
}) {
  const clock = duration ? position.toFixed(2) + ' / ' + duration.toFixed(2) + ' 秒' : '— / — 秒'
  return <>
    <div className="operator-sd-video-transport enemy-chart-video-preview-controls">
      <button type="button" className="button secondary" onClick={onToggle} disabled={!duration}>
        <svg width="13" height="13" viewBox="0 0 16 16" aria-hidden="true">
          <path fill="currentColor" d={playing ? 'M3 1H7V15H3ZM10 1H14V15H10Z' : 'M3 1 15 8 3 15Z'} />
        </svg>
        {playing ? '一時停止' : position > 0 && position < duration ? '再開' : '再生'}
      </button>
      <input type="range" min={0} max={duration || 1} step="0.01" value={position}
        aria-label="再生位置" aria-valuetext={clock} disabled={!duration}
        onChange={event => onSeek(event.currentTarget.valueAsNumber)} />
      <output aria-live="off">{clock}</output>
    </div>
    <div className="operator-sd-video-options">
      <label><input type="checkbox" checked={loop} onChange={event => onLoopChange(event.target.checked)} />繰り返し</label>
      <label>速度<select aria-label="再生速度" value={speed} onChange={event => onSpeedChange(Number(event.target.value))}>
        {[0.5, 1, 2].map(value => <option key={value} value={value}>{value}倍</option>)}
      </select></label>
    </div>
  </>
}
