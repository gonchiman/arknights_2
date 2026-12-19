export interface SdClip {
  name: string
  label: string
  duration: number
}

export interface SdAction {
  label: string
  clips: SdClip[]
}

const actionLabels = new Map([
  ['idle', '待機'], ['start', '配置'], ['attack', '通常攻撃'], ['die', '退場'],
  ['move', '移動'], ['relax', '休憩'], ['interact', 'タッチ'], ['sleep', '睡眠'], ['default', '初期姿勢'],
])
const phaseLabels = new Map([
  ['begin', '発動'], ['start', '開始'], ['', '基本'], ['idle', '待機'], ['loop', 'ループ'], ['attack', '攻撃'], ['end', '終了'],
])

// Keep the runtime name intact. Distinct names can translate to the same button.
function uniqueLabel(label: string, name: string, siblings: { label: string }[]) {
  return siblings.some(item => item.label === label) ? `${label}（${name}）` : label
}

function byLabel(labels: string[], last?: string) {
  const ranks = new Map(labels.map((label, index) => [label, index]))
  if (last) ranks.set(last, labels.length + 1)
  const rank = (item: { label: string }) => ranks.get(item.label) ?? labels.length
  return (a: { label: string }, b: { label: string }) => rank(a) - rank(b)
}

export function getSdActions(animations: readonly { name: string; duration: number }[]): SdAction[] {
  const result: SdAction[] = []
  const skills = new Map<string, SdAction>()
  for (const { name, duration } of animations) {
    const skill = /^skill[_-]?(\d+)(?:[_-](.+))?$/i.exec(name)
    const key = skill ? 'S' + skill[1] : undefined
    let action = key ? skills.get(key) : undefined
    if (!action) {
      const label = key ?? actionLabels.get(name.toLowerCase()) ?? name
      action = { label: uniqueLabel(label, name, result), clips: [] }
      if (key) skills.set(key, action)
      result.push(action)
    }
    const phase = skill?.[2] ?? ''
    const label = skill ? phaseLabels.get(phase.toLowerCase()) ?? phase : action.label
    action.clips.push({
      name, label: uniqueLabel(label, name, action.clips),
      duration: Number.isFinite(duration) && duration > 0 ? duration : 0,
    })
  }

  // Export order may be alphabetical. Keep unknown variants together before End.
  const phaseOrder = byLabel([...phaseLabels.values()], '終了')
  for (const action of skills.values()) action.clips.sort(phaseOrder)
  const skillLabels = [...skills.keys()].sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)))
  return result.sort(byLabel(['待機', '配置', '通常攻撃', ...skillLabels], '退場'))
}

// Zero means the complete action, 1…n selects a single phase.
export function getSdTimeline(action: SdAction, cut = 0) {
  const selected = action.clips[cut - 1]
  const clips = selected ? [selected] : action.clips
  const duration = clips.reduce((sum, clip) => sum + clip.duration, 0)
  function at(seconds: number) {
    let start = 0
    for (const clip of clips) {
      const end = start + clip.duration
      if (seconds < end) return { name: clip.name, label: clip.label, time: Math.max(0, seconds - start) }
      start = end
    }
    const last = clips[clips.length - 1]
    return { name: last.name, label: last.label, time: last.duration }
  }
  return { duration, at }
}
