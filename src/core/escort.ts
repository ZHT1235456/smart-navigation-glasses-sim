import type { LiftVisit } from './lift'
import { sameVenue, isSea } from './ocean'
import { catalogue as byId, clamp, dist, heading, point, wrap, type Pose, type Destination } from './mall'
import { decks } from './layout'
import { move, visible, walkable } from './geometry'
import { plan, turnThreshold } from './route'
import type { Simulator } from './simulator'

type Role = 'meet' | 'lead' | 'wait' | 'show' | 'return' | 'ride'
export const guideSuits = { falcon: '赤隼', manta: '澜鳐', alloy: '银翼' } as const
export type GuideSuit = keyof typeof guideSuits
type State = { active: boolean; stops: string[]; index: number; suit?: GuideSuit }
const around = (p: Pose, a: number, r: number): Pose => ({
  floor: p.floor,
  x: p.x + r * Math.sin(a),
  z: p.z - r * Math.cos(a),
})
const legal = (a: Pose, b: Pose) => walkable(b, 0.415) && visible(a, b, 0.34)

const waitGap = 3.35
function envelope(t: number, start: number, peak: number, release: number, end: number) {
  const u = clamp(Math.min((t - start) / (peak - start), (end - t) / (end - release)), 0, 1)
  return u * u * (3 - 2 * u)
}
function present(angle: number, mark: Pose, stop: Pose, incoming: number, exit?: number) {
  // Leave the shoulder nearest the exhibit free for the hand signal.
  // Opening towards the next leg avoids a turn into the group and back.
  const approach = wrap(incoming - angle)
  const onward = wrap((exit ?? incoming) - angle)
  const across = wrap(heading(mark, stop) - angle)
  const aim = Math.abs(approach) > 1.85 ? approach : Math.abs(onward) > 0.84 ? onward : across
  return angle + 0.64 * Math.sign(aim)
}
// Direction from the wearer to the exhibit, in world coordinates.
function exhibit(p: Destination, incoming: number) {
  const place = byId.get(p.id)
  if (!place) return incoming
  if (place.id.endsWith('-west'))
    return decks[p.floor].bridge
      ? Math.sin(incoming) < 0
        ? -Math.PI / 2
        : Math.PI / 2
      : heading(place, { x: -21.4, z: 1 })
  if (place.id.endsWith('-east')) return heading(place, { x: 17, z: 1 })
  return wrap(-place.face)
}
function nearby(p: Pose, angle: number, offset: number) {
  for (const r of [3.18, 2.72, 2.31, 1.85, 1.34, 0.98])
    for (const turn of [offset, -offset, 0, 0.58, -0.58, 1.05, -1.05, 1.64, -1.64, Math.PI]) {
      const q = around(p, angle + turn, r)
      if (legal(p, q)) return q
    }
}
const displayAngles = [0.625, 0.79, 0.95, 1.15, 1.28, 1.46, 1.61, 1.78, 1.92]
// Prefer the side of the next stop, unless the guide would have to
// double back along the approach and walk through the arriving visitor.
// At an obstructed arrival use a reachable mark on the same side as the
// guide. A bench can leave enough room for one body, but not for passing
// the wearer after they stop. Test the entire approach, not just its end.
function clearApproach(a: Pose, mark: Pose, visitor: Pose) {
  if (!visible(a, mark, 0.38)) return false
  const dx = mark.x - a.x,
    dz = mark.z - a.z
  const t = clamp(((visitor.x - a.x) * dx + (visitor.z - a.z) * dz) / Math.max(1e-6, dx * dx + dz * dz), 0, 1)
  return (
    Math.hypot(a.x + t * dx - visitor.x, a.z + t * dz - visitor.z) >= Math.min(1.32, dist(a, visitor) - 0.002)
  )
}
function besideDisplay(p: Pose, angle: number, incoming: number, exit?: number, arrival?: Pose) {
  const approach = wrap(incoming - angle)
  const preferred =
    Math.abs(approach) > 1.62
      ? Math.sign(approach)
      : exit === undefined
        ? 1
        : Math.sign(Math.sin(exit - angle)) || 1
  let fallback: Pose | undefined
  for (const r of arrival ? [2.31] : [2.31, 1.85, 1.34, 0.98])
    for (const side of [preferred, -preferred])
      for (const turn of displayAngles) {
        const bearing = angle + turn * side
        const q = around(p, bearing, r)
        if (!legal(p, q) || (arrival && !clearApproach(arrival, q, p))) continue
        if (Math.cos(bearing - incoming) > -0.72) return q
        fallback ??= q
      }
  return fallback
}
// Advance over a polyline instead of drawing a straight chord across the
// corner of a tank or an escalator well. Offset along the normal only if
// the whole approach stays on the public side of the barrier.
function lead(s: Simulator, exit?: number, lane = 1) {
  const p = s.truth
  let a = p,
    yaw = s.yaw,
    remaining = 2.685,
    next = 0
  for (const [i, b] of s.legs.entries()) {
    if (a.floor !== b.floor) break
    const l = dist(a, b)
    if (l < 0.02) continue
    yaw = heading(a, b)
    if (l >= remaining) {
      a = around(a, yaw, remaining)
      const c = s.legs[i + 1]
      if (l - remaining < 2.05 && c && c.floor === a.floor) next = wrap(heading(b, c) - yaw)
      remaining = 0
      break
    }
    a = b
    remaining -= l
  }
  if (remaining > 0 && s.goal?.floor === p.floor && dist(s.goal, p) < 2.5) {
    const angle = exhibit(s.goal, yaw)
    const target = besideDisplay(s.goal, angle, yaw, exit)
    if (target && legal(p, target))
      return { target, yaw: angle, turn: 0, presentation: present(angle, target, s.goal, yaw, exit) }
  }
  const lateral = Math.min(0.84, 2 * s.escort.sideAngle)
  for (const offset of [
    lateral,
    lateral * 0.6,
    lateral * 0.36,
    0,
    -lateral * 0.36,
    -lateral * 0.6,
    -lateral,
  ]) {
    const target = around(a, yaw + Math.PI / 2, offset * lane)
    if (legal(p, target) && dist(p, target) > 1.22) return { target, yaw, turn: next }
  }
  // At a blind bend the guide waits at the last visible node.
  for (const b of s.legs.slice(0, 3)) {
    if (b.floor !== p.floor) break
    if (dist(p, b) > 1.18 && dist(p, b) < 3.2 && legal(p, b))
      return { target: point(b), yaw: heading(p, b), turn: next }
  }
  return { target: nearby(p, s.yaw, s.escort.sideAngle) ?? p, yaw: s.yaw, turn: 0 }
}

// The guide has a body and its own steering state. It never writes the
// viewer position, camera orientation, place memory or localisation filter.
export class Escort {
  suit?: GuideSuit
  appearance(floor: number): GuideSuit {
    return this.suit ?? (isSea(floor) ? 'manta' : 'falcon')
  }
  active = false
  stops: string[] = []
  index = -1
  pose?: Pose
  role: Role = 'meet'
  yaw = 0
  look = 0
  gesture = 0
  pointAt = 0
  age = 0
  speed = 0
  travel = 0
  turn = 0
  invite = 0
  halt = 0
  nod = 0
  handSide = -1
  private completedCar?: LiftVisit
  private riding?: LiftVisit
  private cabinDepth = 0
  private leaving = false
  private reserve?: Pose
  private timeToPlan = 0
  private waypoint?: Pose
  private bearing = 0
  private shoulder = 0
  private checking = false
  private nextCheck = 0
  private presentation?: number
  private get parking() {
    return this.role === 'lead' && this.presentation !== undefined
  }
  private elapsed?: number
  // Use elapsed real time for signals. Pose previews supply age directly.
  get clock() {
    return this.elapsed ?? this.age
  }
  private held = 0
  private lastCue = ''
  private waitTime = 0
  private exit?: number
  private lane = 1
  private vx = 0
  private vz = 0
  private passSide = 0
  sideAngle = 0.423
  // Reserve space for the shoulder plates and the waving hand in narrow windows.
  // Only reconsider the spawn point before the first frame. Resizing while
  // walking must never teleport the guide or rotate the user's view.
  fitToView(halfView: number) {
    const side = clamp(halfView - 0.244, 0.11, 0.423)
    if (this.sideAngle === side) return
    this.sideAngle = side
    if (this.age === 0 && this.travel === 0) this.pose = undefined
  }
  get current() {
    return this.stops[this.index]
  }
  get following() {
    return this.stops[this.index + 1]
  }
  get pending() {
    return this.index >= 0
  }
  // The rear arrow, gaze, pointing hand and HUD use the same turn threshold.
  get turnSide() {
    return this.role === 'lead' && Math.abs(this.turn) >= turnThreshold ? Math.sign(this.turn) : 0
  }
  get waving() {
    return this.clock < 2.55 && (this.role === 'meet' || (this.role === 'wait' && this.travel < 0.02))
  }
  save(): State {
    return { active: this.active, stops: this.stops, index: this.index, suit: this.suit }
  }
  load(data: Partial<State> | undefined, allowed: (d: Destination) => boolean) {
    if (typeof data?.suit === 'string' && Object.hasOwn(guideSuits, data.suit)) this.suit = data.suit
    if (data?.active !== true) return
    this.active = true
    if (
      Array.isArray(data.stops) &&
      data.stops.length <= 12 &&
      Number.isInteger(data.index) &&
      data.index! >= 0 &&
      data.index! < data.stops.length &&
      data.stops.every((id) => {
        const d = byId.get(id)
        return !!d && allowed(d)
      })
    ) {
      this.stops = [...data.stops]
      this.index = data.index!
    }
  }
  enable(s: Simulator, on: boolean) {
    if (s.transfer) return false
    this.active = on
    if (!on) {
      this.pose = undefined
      this.stops = []
      this.index = -1
    } else this.step(s, 0)
    s.onChange()
    return true
  }
  begin(s: Simulator, stops: string[]) {
    if (
      s.transfer ||
      !stops.length ||
      !stops.every((id) => {
        const p = byId.get(id)
        return p && sameVenue(s.pos.floor, p.floor)
      })
    )
      return false
    this.stops = [...stops]
    this.index = -1
    this.active = true
    return this.next(s)
  }
  next(s: Simulator) {
    const p = byId.get(this.following)
    if (!p || s.transfer) return false
    if (this.index >= 0 && s.reached?.id !== this.current) return false
    this.index++
    if (!s.navigate(p)) {
      this.index--
      return false
    }
    this.step(s, 0)
    return true
  }
  changed(goal: string | undefined) {
    if (goal !== this.current) {
      this.stops = []
      this.index = -1
    }
    this.timeToPlan = 0
  }
  private choosePath(s: Simulator, dest: Pose) {
    const a = this.pose!
    if (dist(a, dest) < 0.12 || visible(a, dest, 0.36)) {
      this.waypoint = dest
      return
    }
    const path = plan(a, dest)
    this.waypoint = path[1] ?? a
    if (this.waypoint.floor !== a.floor) this.waypoint = a
    // Do not force an abrupt change of direction for successive waypoints
    // less than a shoe-length apart.
    if (path.length >= 3 && dist(a, this.waypoint) < 0.17 && visible(a, path[2], 0.34))
      this.waypoint = path[2]
    if (this.waypoint === a) this.bearing = s.yaw
  }
  get boarding() {
    return !!this.riding && !this.leaving && this.cabinDepth < 3.12
  }
  get exiting() {
    return !!this.riding && this.leaving
  }
  private accompany(s: Simulator, car: LiftVisit, dt: number, realDt: number) {
    const floor = s.truth.floor
    const a = this.pose ?? car.position(floor, 0, -1.5)
    this.pose = a
    const inward = -car.port.face
    const outer = car.position(floor, 0.62, -0.64)
    if (this.riding !== car) {
      this.riding = car
      this.cabinDepth = 0
      this.leaving = false
      this.vx = this.vz = this.gesture = this.halt = this.invite = this.turn = 0
      this.waypoint = this.reserve = undefined
      this.timeToPlan = 0
    }
    this.age += dt
    this.elapsed = (this.elapsed ?? 0) + realDt
    this.role = 'ride'
    this.leaving = !car.crossing && this.cabinDepth > 0
    let b: Pose
    if (this.cabinDepth === 0) {
      const target = car.crossing ? outer : car.position(floor, 0.12, -1.42)
      if (!this.waypoint || this.timeToPlan <= 0 || visible(a, target, 0.36)) {
        this.choosePath(s, target)
        this.timeToPlan = 0.35
      }
      this.timeToPlan -= dt
      const dest = this.waypoint ?? target
      const d = dist(a, dest)
      const k = Math.min(1, (dt * 2.25) / Math.max(0.001, d))
      b = move(a, (dest.x - a.x) * k, (dest.z - a.z) * k)
      if (car.crossing && dist(b, outer) < 0.085) this.cabinDepth = 0.62
    } else {
      if (car.ready) this.cabinDepth = clamp(this.cabinDepth + (this.leaving ? -1 : 1) * dt * 1.85, 0, 3.12)
      const flank = clamp((this.cabinDepth - 2.4) / 0.72, 0, 1)
      b = car.position(floor, this.cabinDepth, -0.64 - flank * 0.39)
    }
    const length = dist(a, b)
    this.travel += length
    this.speed = dt ? length / dt : 0
    const face =
      length > 0.001 ? heading(a, b) : this.cabinDepth > 2.7 ? inward + Math.PI : heading(b, s.eyes)
    this.yaw += clamp(wrap(face - this.yaw), -dt * 3.4, dt * 3.4)
    this.look = this.yaw + clamp(wrap(heading(b, s.eyes) - this.yaw), -0.66, 0.66)
    this.pointAt = this.yaw
    this.pose = b
    if (this.leaving && !this.cabinDepth) {
      this.completedCar = car
      this.riding = undefined
      this.lastCue = ''
      this.timeToPlan = 0
      this.waypoint = undefined
    }
  }
  step(s: Simulator, dt: number, realDt = dt) {
    if (!this.active) return
    const car = s.lift
    if (
      car &&
      (car.crossing ||
        (this.riding === car && this.cabinDepth > 0) ||
        (this.completedCar !== car &&
          !car.arrived &&
          !car.closing &&
          !this.leaving &&
          dist(s.truth, car.port) < 3.2 &&
          !s.transfer))
    ) {
      this.accompany(s, car, dt, realDt)
      return
    }
    this.riding = undefined
    this.leaving = false
    if (s.transfer) {
      this.pose = undefined
      this.role = 'ride'
      this.speed = 0
      return
    }
    const p = s.truth
    const walking = !!s.goal
    const place = s.reached
    const cue = s.goal?.id ?? (place ? 'at:' + place.id : 'idle')
    if (cue !== this.lastCue) {
      this.reserve = undefined
      this.timeToPlan = 0
      this.lastCue = cue
      // Use the side nearest the next departure when there is a choice.
      // Do not cross the visitor's line of sight just to face a new stop.
      const to = byId.get(this.following)
      const origin = s.goal ?? s.reached
      const nextLeg = to && origin ? plan(origin, to, s.settings.policy)[1] : undefined
      this.exit = origin && nextLeg ? heading(origin, nextLeg) : undefined
      const first = s.legs.find((x) => x.floor === p.floor && dist(x, p) > 0.19)
      this.lane =
        first && this.pose && this.pose.floor === p.floor
          ? Math.sign(Math.sin(heading(p, this.pose) - heading(p, first))) || 1
          : 1
      this.held = 0
    }
    if (!this.pose || this.pose.floor !== p.floor) {
      const ahead = walking && !s.guidancePaused ? lead(s, this.exit, this.lane) : undefined
      this.pose = ahead && dist(ahead.target, p) > 1.2 ? ahead.target : nearby(p, s.yaw, this.sideAngle)
      if (!this.pose) return
      this.yaw = ahead?.yaw ?? heading(this.pose, p)
      this.look = this.yaw
      this.pointAt = this.yaw
      this.bearing = this.yaw
      this.age = 0
      this.elapsed = 0
      this.gesture = this.shoulder = this.nod = this.halt = this.invite = 0
      this.checking = false
      this.nextCheck = 0
      this.waitTime = 0
      this.travel = 0
      this.vx = this.vz = this.passSide = this.speed = 0
      this.timeToPlan = 0
      this.held = 0
      this.waypoint = undefined
      this.reserve = undefined
    }
    this.age += dt
    this.elapsed = (this.elapsed ?? 0) + realDt
    const previousYaw = this.yaw
    const a = this.pose,
      gap = dist(a, p)
    this.timeToPlan -= dt
    const underway = s.moving && !s.guidancePaused
    const resting = !underway
    const waiting = walking && (resting || gap > waitGap)
    this.waitTime = waiting ? this.waitTime + dt : 0
    const behind = gap > (resting ? 4.25 : 3.6) && Math.abs(wrap(heading(p, a) - s.yaw)) > 1.81
    const recall = gap > 5.4 || behind || (gap > (resting ? 4.25 : waitGap) && this.waitTime > 1.85)
    const role: Role = recall ? 'return' : waiting ? 'wait' : walking ? 'lead' : place ? 'show' : 'meet'
    if (role !== this.role) {
      this.timeToPlan = 0
      this.role = role
      this.reserve = undefined
      this.held = 0
    }
    this.held += realDt
    if (this.timeToPlan <= 0 || !this.waypoint) {
      this.timeToPlan = 0.115
      this.turn = 0
      if (role !== 'show') this.presentation = undefined
      let target: Pose | undefined
      if (role === 'lead') {
        const ahead = lead(s, this.exit, this.lane)
        target = ahead.target
        this.turn = ahead.turn
        this.presentation = ahead.presentation
        this.bearing = ahead.yaw
      } else if (role === 'show' && place) {
        // Keep the arrival bearing when the camera pans to read a sign.
        if (!this.reserve) {
          this.bearing = exhibit(place, s.yaw)
          const preferred = besideDisplay(place, this.bearing, s.yaw, this.exit)
          this.reserve =
            preferred && !visible(a, preferred, 0.36)
              ? (besideDisplay(place, this.bearing, s.yaw, this.exit, a) ?? preferred)
              : preferred
          this.presentation = this.reserve && present(this.bearing, this.reserve, place, s.yaw, this.exit)
        }
        target = this.reserve
      } else if (role === 'return') {
        if (!this.reserve || dist(this.reserve, p) > 3.5 || !visible(this.reserve, p, 0.16))
          this.reserve = nearby(p, s.yaw, this.sideAngle)
        target = this.reserve
      } else if (role === 'wait') {
        target = a
      } else {
        if (gap < 1.25 || gap > 3.24 || !visible(p, a, 0.16)) this.reserve = nearby(p, s.yaw, this.sideAngle)
        target = this.reserve ?? a
      }
      this.choosePath(s, target ?? a)
    }
    const aim = this.waypoint
    const length = aim ? dist(aim, a) : 0
    const angle = aim && length > 0.035 ? heading(a, aim) : this.yaw
    const turnCost = Math.abs(wrap(angle - this.yaw))
    const projection = gap * Math.cos(heading(p, a) - this.bearing)
    const limit =
      role === 'return' ? 2.39 : role === 'lead' ? 1.89 + 0.68 * clamp(1.85 - projection, 0, 1) : 1.54
    let targetSpeed =
      length < 0.08 || role === 'wait'
        ? 0
        : Math.min(limit, Math.sqrt(5.7 * length), length * 4.6) *
          (gap < 1.45 ? 1 : 0.13 + 0.87 * clamp((Math.cos(turnCost) + 0.38) / 1.21, 0, 1))
    // If our own path bends around an obstruction at the visitor's
    // feet, slow early to let the visitor clear the corner first.
    if (role === 'lead' && aim && dist(p, aim) < 1.54) targetSpeed *= clamp((gap - 1.2) * 1.48, 0, 1)
    // Commit to one passing side until we are back in the open. The
    // tangent gradually replaces the inward component near the visitor.
    let drift = angle
    if (gap > 1.79 || !length) this.passSide = 0
    const toward = heading(a, p)
    const correction = wrap(angle - toward)
    const arc = Math.acos(clamp((gap - 1.25) / 0.48, -0.78, 1))
    if (Math.abs(correction) < arc && length > 0.08) {
      if (!this.passSide) {
        this.passSide =
          role === 'lead' && projection < 0 && Math.abs(correction) < 0.3
            ? this.lane
            : correction >= 0
              ? 1
              : -1
        if (
          !walkable(around(a, toward + this.passSide * arc, 0.33), 0.38) &&
          walkable(around(a, toward - this.passSide * arc, 0.33), 0.38)
        )
          this.passSide = -this.passSide
      }
      drift = toward + this.passSide * arc
    }
    // Limit acceleration as a vector. A heading reversal must slow
    // the body before either boot plants in the new direction.
    let intendedX = Math.sin(drift) * targetSpeed
    let intendedZ = -Math.cos(drift) * targetSpeed
    // A waypoint beside a blind bend can leave a stationary guide in
    // the visitor's path. Step out of that lane before they catch up.
    if (role === 'lead' && gap < 1.4 && underway && !this.parking && aim && dist(p, aim) < 1.78) {
      const forward = s.legs[0] && s.legs[0].floor === p.floor ? heading(p, s.legs[0]) : s.yaw
      const c = Math.cos(forward),
        d = Math.sin(forward)
      const cross = (a.x - p.x) * c + (a.z - p.z) * d
      const along = (a.x - p.x) * d - (a.z - p.z) * c
      const lane = Math.abs(cross) > 0.09 ? Math.sign(cross) : this.lane
      const room = clamp((1.4 - gap) / 0.18, 0, 1) * clamp((along + 0.8) / 0.84, 0, 1)
      const out = clamp((1.45 - Math.abs(cross)) * 2.1, 0, 1.35)
      const delta = room * Math.max(0, out - (intendedX * c + intendedZ * d) * lane)
      intendedX += delta * c * lane
      intendedZ += delta * d * lane
      const trim = Math.min(1, limit / Math.max(0.01, Math.hypot(intendedX, intendedZ)))
      intendedX *= trim
      intendedZ *= trim
    }
    const dx = intendedX - this.vx
    const dz = intendedZ - this.vz
    const accel = targetSpeed > 0.15 ? 6.4 : 5.5
    const blend = Math.min(
      targetSpeed > 0.15 ? 1 - Math.exp(-dt * 9.5) : 1,
      (dt * accel) / Math.max(1e-8, Math.hypot(dx, dz)),
    )
    this.vx += dx * blend
    this.vz += dz * blend
    this.steer(length, targetSpeed, drift, dt)
    if (dt > 0) {
      const speed = Math.hypot(this.vx, this.vz)
      const b = move(a, this.vx * dt, this.vz * dt)
      const travelled = dist(a, b)
      this.travel += travelled
      this.pose = b
      this.vx = (b.x - a.x) / dt
      this.vz = (b.z - a.z) / dt
      this.speed = travelled / dt
      if (travelled < speed * dt * 0.18) this.timeToPlan = 0
    }
    this.attend(heading(this.pose, p), underway, previousYaw, realDt)
  }
  private steer(length: number, targetSpeed: number, drift: number, dt: number) {
    const role = this.role
    // Align the torso to the route. A lateral lane correction is a side
    // step, not a corner. Never let a gaze target steer the feet.
    let desired = this.yaw
    const underway = length > 0.1 && targetSpeed > 0.12
    const moving = Math.hypot(this.vx, this.vz)
    const course = moving > 0.22 ? Math.atan2(this.vx, -this.vz) : drift
    if (role === 'lead' && !this.parking) {
      const lateral = wrap(course - this.bearing)
      const correction = clamp(lateral * 0.31, -0.39, 0.39)
      desired = this.bearing + (underway ? correction : 0)
      // Turn around an obstacle when the detour really takes us back.
      if (underway && length > 1.26 && Math.abs(lateral) > 1.98) desired = course
    } else if ((role === 'show' || this.parking) && this.presentation !== undefined) {
      // Open up towards the exhibit once, based on the reserved mark.
      // Turning one's head to follow a visitor must not move that mark.
      const offset = wrap(course - this.presentation)
      desired = this.presentation
      if (underway && length > 0.46) desired += offset * clamp((length - 0.46) / 1.24, 0, 1)
    } else if (underway && role !== 'wait') desired = course
    if (role !== 'wait') {
      const delta = wrap(desired - this.yaw)
      const rate = Math.abs(delta) > 1.25 ? 3.72 : 3.06
      const change = delta * (1 - Math.exp(-dt * 6.6))
      this.yaw = wrap(this.yaw + clamp(change, -dt * rate, dt * rate))
    }
  }
  private attend(userBearing: number, running: boolean, previousYaw: number, realDt: number) {
    const role = this.role
    // Neck yaw lives in the torso frame. Around the rear seam atan2 jumps
    // from +pi to -pi. Stick to one shoulder until the user clearly crosses.
    const toUser = wrap(userBearing - this.yaw)
    if (Math.abs(toUser) < 2.94 || !this.shoulder) this.shoulder = Math.sign(toUser) || 1
    const glanceSide = this.shoulder
    const person = glanceSide * Math.min(1.51, Math.abs(toUser))
    const showing = role === 'show' && this.held > 0.66 && this.held % 13 < 5.2
    const indicate = this.turnSide !== 0
    if (indicate || showing) {
      const direction = this.bearing + (indicate ? this.turn : 0)
      this.pointAt =
        this.gesture < 0.06
          ? wrap(direction)
          : wrap(this.pointAt + wrap(direction - this.pointAt) * (1 - Math.exp(-realDt * 9)))
    }
    this.gesture += ((showing || indicate ? 1 : 0) - this.gesture) * (1 - Math.exp(-realDt * 6))
    const leading = role === 'lead' && running && !this.parking
    // A quick check after setting off, then occasional glances on long
    // stretches. Let an upcoming turn take priority over checking in.
    const beat = this.held % 10.8
    const standingBy = role === 'wait'
    // A stop already provides a check. On resuming, keep looking down
    // the path instead of immediately repeating the same gesture.
    if (standingBy && this.travel > 0.02) this.nextCheck = this.clock + 3.5
    const check = leading && !indicate && this.clock >= this.nextCheck && beat > 0.48 && beat < 2.16
    const signal = check || standingBy
    if (this.checking && !signal && this.travel > 0.1)
      this.nextCheck = Math.max(this.nextCheck, this.clock + 3.5)
    if (!signal || !this.checking) this.handSide = -glanceSide
    this.checking = signal
    let lookAt = 0
    if (indicate || showing) lookAt = wrap(this.pointAt - this.yaw)
    else if (role === 'meet' || role === 'show' || signal) {
      lookAt = signal && Math.abs(toUser) > 2.66 ? -this.handSide * Math.abs(person) : person
    } else if (role === 'lead' && !this.parking) {
      lookAt = clamp(wrap(this.bearing - this.yaw), -0.62, 0.62)
    }
    const neck = wrap(this.look - previousYaw)
    const target = clamp(lookAt, -1.51, 1.51)
    const offset = (target - neck) * (1 - Math.exp(-realDt * 7.4))
    this.look = wrap(this.yaw + neck + clamp(offset, -realDt * 3.42, realDt * 3.42))
    this.invite = check ? envelope(beat, 0.62, 1.12, 1.84, 2.16) : 0
    this.halt = standingBy && this.travel > 0.02 && !this.waving ? envelope(this.held, 0, 0.52, 2.9, 3.72) : 0
    this.nod = check || standingBy ? envelope(standingBy ? this.held : beat, 0.54, 0.82, 0.88, 1.22) : 0
  }
}
