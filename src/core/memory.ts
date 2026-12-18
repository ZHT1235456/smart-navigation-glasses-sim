import { destination, dist, nearest, point, type Destination, type Pose, type Place } from './mall'
import { visible } from './geometry'

export interface Memory extends Destination {
  savedAt: number
  visits: number
  note: string
  evidence: 'sight' | 'stay' | 'pause' | 'start' | 'named'
  photo?: string
}
// Bound the serialized thumbnail of each visit, including its data URL header.
export const PHOTO_LIMIT = 16_000
export const NEARBY = 2.62
export const DWELL = 3
export const LOOK = 1.65
export const PAUSE = 6
export interface Reading {
  place: Place
  time: number
  image?: string
  score: number
  source?: 'view'
}
export class StayDetector {
  id = ''
  elapsed = 0
  recorded = false
  goal = DWELL
  get fraction() {
    return this.recorded ? 0 : Math.min(1, this.elapsed ? this.elapsed / this.goal : this.elapsedAway / PAUSE)
  }
  elapsedAway = 0
  private last: Destination | null = null
  private pause: Pose | null = null
  private savedFrom: Pose | null = null
  reset() {
    this.id = ''
    this.elapsed = 0
    this.recorded = false
    this.pause = null
    this.elapsedAway = 0
    this.last = null
    this.savedFrom = null
  }
  advance(estimated: Pose, speed: number, dt: number, reading?: Reading, explored = true) {
    // A brief sign crossing never counts as a visit. Require stable, near-field
    // evidence or a stationary cluster if no legible sign is available.
    const seen = reading?.place
    const visual =
      seen && seen.floor === estimated.floor && dist(seen, estimated) < 5.65 && visible(estimated, seen, 0.04)
        ? seen
        : null
    if (
      this.last &&
      this.savedFrom &&
      this.last.floor === estimated.floor &&
      this.recorded &&
      (dist(this.last, estimated) < 3.5 || dist(this.savedFrom, estimated) < 2.65)
    ) {
      // At accelerated playback the camera may finish turning after a
      // generic stop has already been saved. A confirmed view can refine
      // this same stop. Never reassign an identified landmark in place.
      if (
        this.last.kind === 'pin' &&
        this.pause &&
        speed <= 0.26 &&
        dist(this.pause, estimated) < 0.85 &&
        visual &&
        reading?.source === 'view'
      ) {
        const provisional = this.last.id
        this.id = visual.id
        this.last = destination(visual)
        this.savedFrom = point(estimated)
        this.pause = null
        return { target: this.last, evidence: 'sight' as const, photo: reading.image, provisional }
      }
      return
    }
    if (this.recorded) this.reset()
    const near = nearest(estimated, (p) => p.kind !== 'lift' && p.kind !== 'escalator')
    const candidate =
      visual ?? (near && dist(estimated, near) < NEARBY && visible(estimated, near, 0.11) ? near : null)
    if (speed > 0.26) {
      this.elapsed = 0
      this.elapsedAway = 0
      this.pause = null
      return
    }
    if (candidate) {
      if (this.id !== candidate.id) {
        // The same stationary cluster was already dwelling during the look
        // towards this view. Credit only its time above DWELL - LOOK.
        // This cannot beat either a full dwell or a full visual hold.
        const confirmed =
          visual && reading?.source === 'view' && this.pause && dist(this.pause, estimated) < 0.85
        this.elapsed = confirmed ? Math.max(0, this.elapsedAway - (DWELL - LOOK)) : 0
        this.id = candidate.id
      }
      this.pause = null
      this.elapsedAway = 0
      this.elapsed += dt
      this.goal = visual ? LOOK : DWELL
      if (this.elapsed >= this.goal - 1e-7) {
        this.savedFrom = point(estimated)
        this.last = destination(candidate)
        this.recorded = true
        return {
          target: this.last,
          evidence: visual ? ('sight' as const) : ('stay' as const),
          photo: visual ? reading?.image : undefined,
        }
      }
    } else {
      this.id = ''
      this.elapsed = 0
      if (!explored) return
      if (!this.pause || this.pause.floor !== estimated.floor || dist(estimated, this.pause) > 0.85) {
        this.pause = point(estimated)
        this.elapsedAway = 0
      }
      this.elapsedAway += dt
      if (this.elapsedAway >= PAUSE - 1e-7) {
        this.savedFrom = point(estimated)
        const name = (nearest(estimated)?.name ?? '中庭') + '附近'
        this.last = customPoint(
          this.pause,
          name,
          'stay-' + this.pause.floor + '-' + Math.round(this.pause.x) + '-' + Math.round(this.pause.z),
        )
        this.recorded = true
        return { target: this.last, evidence: 'pause' as const }
      }
    }
  }
}
export function remember(
  list: Memory[],
  p: Destination,
  time: number,
  evidence: Memory['evidence'] = 'stay',
  photo?: string,
) {
  const old = list.find((m) => m.id === p.id)
  const m: Memory = {
    ...destination(p),
    visits: (old?.visits ?? 0) + 1,
    savedAt: time,
    evidence,
    name: old?.evidence === 'named' ? old.name : p.name,
    note: old?.note ?? '',
  }
  const snapshot = photo ?? old?.photo
  if (snapshot) m.photo = snapshot
  return [m, ...list.filter((x) => x.id !== p.id)].slice(0, 250)
}
export function customPoint(p: Pose, name: string, id: string): Destination {
  return { ...point(p), kind: 'pin', id, name: name.trim() }
}
