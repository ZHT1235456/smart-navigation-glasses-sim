import type { Simulator } from './simulator'
import type { Destination } from './mall'

// Only deliberately submitted summaries enter this log. In particular no
// utterance, place ID, tag nickname, camera frame, or trajectory leaves a run.
export const difficulties = [
  '岔路不清',
  '标识难认',
  '地点漏记',
  '同名混淆',
  '指令听错',
  '导游跟丢',
  '行人遮挡',
  '转向不适',
] as const
export const tasks = ['自由探索', '首次前往', '去记过的地点', '原路返回', '同名找回'] as const
export const results = ['未导航', '途中', '已到达', '已结束', '到错站'] as const
export type Task = 0 | 1 | 2 | 3 | 4
type Outcome = 0 | 1 | 2 | 3 | 4
export type ReadingSummary = {
  sea: boolean
  task: Task
  status: Outcome
  cross: boolean
  guide: boolean
  manual: boolean
  planned: number
  walked: number
  seconds: number
  replans: number
  fixes: number
  remembered: boolean
}
export type Feedback = ReadingSummary & { at: number; grade: number; flags: number }
export const trialStops = (s: Simulator) => (s.sea ? ['6-moon', '7-moon'] : ['1-west', '0-west'])
export const trialHint = (s: Simulator) =>
  s.sea ? '带我回刚才看蓝色水母的地方' : '带我回刚才看到金环喷泉的地方'
// A missing observation is itself useful feedback. A trial can continue
// after the dwell window even if the wearer never saw a usable view.
export function trialMemory(s: Simulator) {
  if (!inTrial(s) || s.reached?.id !== s.escort.current || s.memory.some((m) => m.id === s.escort.current))
    return 'ready'
  return s.time - s.arrivedAt < 6.5 ? 'waiting' : 'missed'
}
export function inTrial(s: Simulator) {
  const a = s.escort
  return a.active && a.stops.length === 2 && trialStops(s).every((id, i) => a.stops[i] === id)
}
export const round1 = (x: number) => Math.round(Math.max(0, x) * 10) / 10
export function emptySummary(sea: boolean): ReadingSummary {
  return {
    sea,
    task: 0,
    status: 0,
    cross: false,
    guide: false,
    manual: false,
    planned: 0,
    walked: 0,
    seconds: 0,
    replans: 0,
    fixes: 0,
    remembered: false,
  }
}

export class Journey {
  private run?: { row: ReadingSummary; id: string; origin: number; before: number; trial?: string }
  private recent?: { row: ReadingSummary; id: string }
  begin(s: Simulator, to: Destination, meters: number, back = false) {
    if (this.run?.id === to.id && !back) {
      this.run.row.replans++
      return
    }
    // Only score the return leg, after the two guided stops. A different
    // target can be reached successfully yet still fail this task.
    const trial =
      inTrial(s) && s.escort.index === 1 && s.reached?.id === s.escort.current ? trialStops(s)[0] : undefined
    const task: Task = trial ? 4 : back ? 3 : s.memory.some((m) => m.id === to.id) ? 2 : 1
    this.run = {
      row: {
        ...emptySummary(s.sea),
        task,
        status: 1,
        guide: s.escort.active,
        cross: s.truth.floor !== to.floor,
        planned: round1(meters),
      },
      id: to.id,
      before: s.tracker.visualFixes,
      origin: s.walked,
      trial,
    }
  }
  moving(s: Simulator, dt: number, manual: boolean) {
    const a = this.run
    if (!a || (!manual && !s.transfer)) return
    a.row.seconds += dt
    a.row.manual ||= manual
    a.row.guide ||= s.escort.active
  }
  detour() {
    if (this.run) this.run.row.replans++
  }
  private live(s: Simulator) {
    const run = this.run
    if (!run) return
    const { row, origin, before, id } = run
    return {
      id,
      row: {
        ...row,
        seconds: round1(row.seconds),
        walked: round1(s.walked - origin),
        fixes: Math.max(0, s.tracker.visualFixes - before),
      },
    }
  }
  end(s: Simulator, arrived: boolean) {
    const item = this.live(s)
    if (!item || !this.run) return
    item.row.status = !arrived ? 3 : this.run.trial && this.run.trial !== item.id ? 4 : 2
    this.recent = item
    this.run = undefined
  }
  snapshot(s: Simulator): ReadingSummary {
    const item = this.live(s) ?? this.recent
    if (!item || (!item.row.seconds && item.row.status === 1)) return emptySummary(s.sea)
    return { ...item.row, remembered: s.memory.some((m) => m.id === item.id) }
  }
}

const key = 'indoor-memory-navigation.feedback.v1'
export const CAP = 240
function valid(x: unknown): x is Feedback {
  const r = x as Feedback
  return (
    !!r &&
    typeof r === 'object' &&
    [r.sea, r.cross, r.manual, r.guide, r.remembered].every((v) => typeof v === 'boolean') &&
    [r.at, r.grade, r.task, r.status, r.replans, r.fixes, r.flags].every(
      (v) => Number.isSafeInteger(v) && v >= 0,
    ) &&
    r.grade >= 1 &&
    r.grade <= 5 &&
    r.at < 8640000000000000 &&
    r.flags < 2 ** difficulties.length &&
    r.task < tasks.length &&
    r.status < results.length &&
    [r.seconds, r.planned, r.walked].every((v) => Number.isFinite(v) && v >= 0 && v < 1e8)
  )
}
export function feedbackRows(items: Feedback[]) {
  return items
    .filter(valid)
    .slice(0, CAP)
    .map((r) => [
      r.at,
      +r.sea,
      r.task,
      r.status,
      +r.cross,
      +r.guide,
      +r.manual,
      r.planned,
      r.walked,
      r.seconds,
      r.replans,
      r.fixes,
      +r.remembered,
      r.grade,
      ...difficulties.map((_, i) => (r.flags >> i) & 1),
    ])
}
export function readFeedback(): Feedback[] {
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? '[]')
    if (Array.isArray(v)) return v.filter(valid).slice(0, CAP)
  } catch {
    /* Keep browsing even if a browser profile was cleared. */
  }
  return []
}
export function submit(row: Feedback) {
  if (!valid(row)) return false
  try {
    localStorage.setItem(key, JSON.stringify([row, ...readFeedback()].slice(0, CAP)))
    return true
  } catch {
    return false
  }
}
export function clearFeedback() {
  try {
    localStorage.removeItem(key)
    return true
  } catch {
    return false
  }
}
export function compare(rows: Feedback[], onlyTrial = false) {
  const selected = rows.filter((v) => !onlyTrial || v.task === 4)
  const groups = [false, true].map((sea) => {
    const group = selected.filter((r) => r.sea === sea)
    const routes = group.filter((r) => r.status >= 2)
    const count = group.length
    return {
      sea,
      count,
      routes: routes.length,
      arrived: routes.filter((r) => r.status === 2).length,
      grade: count ? (group.reduce((s, x) => s + x.grade, 0) / count).toFixed(1) : '—',
      tags: difficulties.map((_, i) => group.filter((r) => r.flags & (1 << i)).length),
    }
  })
  const issues = difficulties
    .map((label, i) => ({ label, a: groups[0].tags[i], b: groups[1].tags[i] }))
    .filter((i) => i.a + i.b > 0)
    .sort((x, y) => Math.min(y.a, y.b) - Math.min(x.a, x.b) || y.a + y.b - x.a - x.b)
  return { groups, issues, shared: issues.filter((x) => x.a > 0 && x.b > 0) }
}
