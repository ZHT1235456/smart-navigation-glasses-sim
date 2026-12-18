import { LiftPassenger } from './passengers'
import { LiftVisit } from './lift'
import {
  portalsAt,
  closestPortal,
  byId,
  destination,
  dist,
  facilityAt,
  levelsOf,
  level,
  point,
  type Pose,
  type Destination,
  type Vec,
} from './mall'
import { seaStart, isSea } from './ocean'
import { Escort } from './escort'
import { Journey } from './feedback'
import type { Density } from './pedestrians'
import { passport } from './passport'
import type { Viewfinder, Sighting } from './observation'
import type { ArcadeRound } from './arcade'
import { move, visible } from './geometry'
import { restById, restNear, type RestStop } from './rest'
import { Sensor, Tracker, sample, type Sample, type Noise, type Observation } from './localization'
import { remember, StayDetector, customPoint, type Memory, type Reading } from './memory'
import { plan, SPEED, stats, travelTime, verticalKind, type Policy, type Route } from './route'

export type Mode = 'demo' | 'personal' | 'aquarium'
export type Settings = {
  speed: number
  policy: Policy
  noise: Noise
  anchors: boolean
  visual: boolean
  reflection: boolean
  crowd: boolean
  density: Density
  audio: boolean
  narration: boolean
}
export const defaults: Settings = {
  speed: 1,
  policy: 'fast',
  noise: 'normal',
  anchors: true,
  visual: true,
  reflection: true,
  crowd: true,
  density: 'lively',
  audio: true,
  narration: false,
}
export type Notice = (message: string, kind?: 'passive') => void
interface Transfer {
  to: Pose
  left: number
  total: number
}
export const START = point(facilityAt(1, 'gate'))
export const DEMO_START = { floor: 1, x: -27.7, z: -13.16 }
export const DEMO_GOAL = byId.get('1-s3')!

// Planning describes a route. The only sources of physical displacement are
// live directional input and a ride explicitly boarded at a landing.
export class Simulator {
  mode: Mode
  settings = { ...defaults }
  truth: Pose
  tracker: Tracker
  sensor = new Sensor()
  detector = new StayDetector()
  samples: Sample[] = []
  trail: Route = []
  memory: Memory[] = []
  reading?: Reading
  visited = 0
  private movedSinceMemory = 0
  goal: Destination | null = null
  reached: Destination | null = null
  arrivedAt = 0
  secondsAtStop = 0
  private recentPause?: Memory
  legs: Route = []
  transfer: Transfer | null = null
  lift?: LiftVisit
  readonly passengers: LiftPassenger[]
  seat?: RestStop
  escort = new Escort()
  journey = new Journey()
  book = passport()
  sightings: Sighting[] = []
  lens?: Viewfinder
  round?: ArcadeRound
  seated = false
  private settling = 0
  guidancePaused = false
  get moving() {
    return this.wasMoving
  }
  retracing = false
  yaw = 0
  time = 0
  walked = 0
  originalSeconds = 0
  private lastStep: Pose
  private legStart?: Pose
  private wasMoving = false
  private lastVisualStep = -1
  private visualIds = new Set<string>()
  notify: Notice = () => {}
  onChange: () => void = () => {}
  onFloor: () => void = () => {}

  constructor(mode: Mode = 'demo', start?: Pose, now = Date.now()) {
    this.mode = mode
    this.truth = point(start ?? (mode === 'aquarium' ? seaStart : mode === 'demo' ? DEMO_START : START))
    this.passengers = portalsAt(this.truth.floor)
      .filter((p) => p.kind === 'lift')
      .map((p) => new LiftPassenger(p, this.truth.floor))
    this.tracker = new Tracker(this.truth)
    this.lastStep = point(this.truth)
    this.trail = [point(this.truth)]
    this.samples = [sample(0, this.truth, this.tracker)]
    if (!start) {
      const origin =
        mode === 'aquarium'
          ? customPoint(this.truth, '海洋大厅出发点', 'origin')
          : mode === 'demo'
            ? customPoint(this.truth, '西庭出发点', 'origin')
            : facilityAt(1, 'gate')
      this.memory = remember([], origin, now, 'start')
      if (mode === 'aquarium') {
        this.yaw = 0.062
        this.escort.enable(this, true)
      }
      if (mode === 'demo') {
        this.yaw = 1.607
      }
    }
  }
  get sea() {
    return isSea(this.truth.floor)
  }
  get pos() {
    return this.tracker.estimate
  }
  get availableSeat() {
    if (this.transfer || this.moving) return
    return this.seat ?? restNear(this.truth)
  }
  get recline() {
    return this.settling * this.settling * (3 - 2 * this.settling)
  }
  // Navigation keeps the actual aisle approach. Only the wearer's eyes
  // travel over the cushion, so a seat never becomes a traversable shortcut.
  get eyes() {
    if (this.lift?.crossing) return { ...this.lift.position(this.truth.floor), y: 1.61 }
    const s = this.seat
    if (!s) return { ...this.truth, y: 1.61 + Math.sin(this.walked * 4.8) * 0.019 }
    const p = s.seats[s.visitor]
    const f = this.recline
    return {
      floor: s.floor,
      x: this.truth.x + (p.x - this.truth.x) * f,
      z: this.truth.z + (p.z - this.truth.z) * f,
      y: 1.61 - 0.393 * f * f + 0.027 * Math.sin(Math.PI * f),
    }
  }
  rest(on = !this.seated) {
    if (on === this.seated) return false
    if (on) {
      const seat = this.availableSeat
      if (!seat) return false
      this.flushStep()
      this.seat = seat
      this.reading = undefined
      this.detector.reset()
    }
    this.seated = on
    this.onChange()
    return true
  }
  get route(): Route {
    if (!this.goal) return []
    const p = this.legs[0]
    // Snap the display to a transfer landing until the lift or escalator exits.
    return [
      p && p.floor !== this.pos.floor ? { ...point(p), floor: this.pos.floor } : point(this.pos),
      ...this.legs,
    ]
  }
  get remaining() {
    const data = stats(this.route)
    if (this.transfer) data.seconds = Math.max(0, data.seconds - this.transfer.total + this.transfer.left)
    return data
  }
  navigate(goal: Destination) {
    if (this.transfer) {
      this.notify('请先完成本次换层')
      return false
    }
    this.flushStep()
    const path = plan(this.pos, goal, this.settings.policy)
    if (!path.length) {
      this.notify('暂时找不到可通行的路线')
      return false
    }
    this.journey.begin(this, goal, stats(path).meters)
    this.goal = destination(goal)
    this.escort.changed(goal.id)
    this.retracing = false
    this.reached = null
    this.legs = path.slice(1)
    this.originalSeconds = stats(path).seconds
    this.guidancePaused = false
    this.legStart = point(this.pos)
    if (this.truth.floor === goal.floor && dist(this.truth, goal) < 0.5) this.arrive()
    this.onChange()
    return true
  }
  backtrack() {
    if (this.transfer || this.trail.length < 2) return false
    this.flushStep()
    const path: Route = [point(this.pos)]
    for (const q of this.trail.slice().reverse()) {
      const p = path.at(-1)!
      if (p.floor === q.floor && dist(p, q) < 0.25) continue
      if (p.floor !== q.floor) {
        const k = verticalKind(q)
        const portal = closestPortal(q),
          enter = { x: portal.x, z: portal.z, floor: p.floor },
          exit = { ...enter, floor: q.floor }
        if (this.settings.policy !== 'fast' && k !== this.settings.policy) {
          this.notify(k === 'escalator' ? '原路含扶梯，已改用直梯返回起点' : '原路含直梯，已改用扶梯返回起点')
          return this.navigate(customPoint(this.trail[0], '行程起点', 'origin'))
        }
        path.push(...plan(p, enter).slice(1), point(exit), ...plan(exit, q).slice(1))
      } else if (!visible(p, q)) path.push(...plan(p, q).slice(1))
      else path.push(point(q))
    }
    if (path.length < 2) return false
    this.goal = customPoint(this.trail[0], '行程起点', 'origin')
    this.journey.begin(this, this.goal, stats(path).meters, true)
    this.escort.changed(undefined)
    this.reached = null
    this.retracing = true
    this.guidancePaused = false
    this.legStart = point(this.pos)
    this.legs = path.slice(1)
    this.originalSeconds = stats(path).seconds
    this.onChange()
    return true
  }
  cancel() {
    // Cancelling route hints cannot cancel a lift already in motion.
    this.flushStep()
    this.journey.end(this, false)
    this.goal = null
    this.reached = null
    this.escort.changed(undefined)
    this.legs = []
    this.guidancePaused = false
    this.retracing = false
    this.originalSeconds = 0
    this.onChange()
  }
  pauseGuidance(paused: boolean) {
    if (!this.goal || this.guidancePaused === paused) return
    this.guidancePaused = paused
    this.onChange()
  }
  setPolicy(policy: Policy) {
    if (this.transfer || (this.sea && policy === 'escalator')) return
    this.settings.policy = policy
    if (this.goal) this.replan(true)
    this.onChange()
  }
  private arrive() {
    this.flushStep()
    this.appendTrail(true)
    this.journey.end(this, true)
    this.arrivedAt = this.time
    this.secondsAtStop = 0
    this.reached = this.goal
    this.goal = null
    this.guidancePaused = false
    this.retracing = false
    this.transfer = null
    this.legs = []
    this.notify(
      '已到达' +
        (this.reached?.name ?? '目的地') +
        (restById.has(this.reached?.id ?? '') ? '，按 F 坐下' : ''),
      'passive',
    )
    this.onChange()
  }
  private appendTrail(force = false) {
    const p = this.trail.at(-1)
    if (!p || this.pos.floor !== p.floor || dist(p, this.pos) > (force ? 0.12 : 1.2)) {
      if (p && p.floor === this.pos.floor && !visible(p, this.pos))
        this.trail.push(...plan(p, this.pos).slice(1))
      else this.trail.push(point(this.pos))
      if (this.trail.length > 6000) this.trail.splice(0, 1000)
    }
  }
  private flushStep() {
    if (dist(this.lastStep, this.truth) < 0.002) return
    const step = this.sensor.step(this.lastStep, this.truth, this.settings.noise)
    this.tracker.update(step, this.settings.anchors)
    this.lastStep = point(this.truth)
    this.samples.push(sample(this.time, this.truth, this.tracker))
    if (this.samples.length > 30000) this.samples.splice(0, 3000)
    this.appendTrail()
  }
  private walk(to: Pose) {
    const len = dist(this.truth, to)
    this.walked += len
    this.movedSinceMemory += len
    this.truth = to
    if (dist(this.lastStep, to) >= 0.65) this.flushStep()
    return len
  }
  // Boarding depends on where the wearer actually stands. A localisation
  // correction or a route crossing a landing can never trigger it.
  get landing() {
    if (this.seat || this.transfer || this.round || this.lens) return
    const p = closestPortal(this.truth)
    if (dist(this.truth, p) <= 2.4 && visible(this.truth, { ...p, floor: this.truth.floor }, 0.18)) return p
  }
  get suggestedFloor() {
    const p = this.landing
    const next = this.legs.find((q) => q.floor !== this.truth.floor)
    return p && next && dist(next, p) < 0.1 ? next.floor : undefined
  }
  private stepOntoEscalator(dir: Vec) {
    const portal = this.landing
    if (portal?.kind !== 'escalator') return false
    // Local axes point into the flight and across its two 2.31 m lanes.
    // Keep the common route waypoint and the central divider outside both gates.
    const west = portal.key === 'escalatorWest'
    const forward = west ? dir.z : -dir.x
    if (forward <= Math.abs(west ? dir.x : dir.z) * 1.15) return false
    const depth = west ? this.truth.z - portal.z : portal.x - this.truth.x
    const lane = west ? this.truth.x - portal.x : this.truth.z - portal.z
    if (depth < 0.95 || Math.abs(Math.abs(lane) - 1.155) > 0.84) return false
    return this.board(this.truth.floor + (lane < 0 ? 1 : -1))
  }
  callLift(direction: number) {
    const p = this.landing
    if (
      !p ||
      p.kind !== 'lift' ||
      this.lift?.crossing ||
      Math.abs(direction) !== 1 ||
      !levelsOf(this.truth.floor).includes(this.truth.floor + direction)
    )
      return false
    if (this.lift?.port.key === p.key && !this.lift.closing) return false
    this.lift = new LiftVisit(p, direction)
    if (this.settings.crowd)
      this.passengers.find((r) => r.port.key === p.key)?.join(this.lift, this.truth.floor)
    this.onChange()
    return true
  }
  pressFloor(floor: number) {
    const car = this.lift
    if (!car?.canSelect(this.truth.floor, floor) || this.transfer) return false
    car.arrived = false
    return this.board(floor)
  }
  board(floor: number) {
    const portal = this.landing
    const from = this.truth.floor
    if (!portal || floor === from || !levelsOf(from).includes(floor)) return false
    if (portal.kind === 'escalator' && Math.abs(floor - from) !== 1) return false
    this.flushStep()
    this.appendTrail(true)
    const to = { x: portal.x, z: portal.z, floor }
    const total = travelTime({ ...to, floor: from }, to)
    this.transfer = { to, left: total, total }
    this.reached = null
    this.reading = undefined
    this.wasMoving = false
    this.detector.reset()
    this.onChange()
    return true
  }
  private ride(dt: number) {
    const trip = this.transfer!
    if (
      this.lift?.crossing &&
      this.lift.open === 1 &&
      ((this.escort.active && this.escort.boarding) ||
        (this.settings.crowd &&
          this.passengers.some(
            (p) => p.port.key === this.lift?.port.key && !p.aboard && p.state !== 'leave',
          )))
    )
      return
    trip.left -= dt
    if (this.lift?.crossing) this.lift.open = Math.max(0, this.lift.open - dt / 1.25)
    if (trip.left > 0) return
    const q = trip.to
    if (this.lift?.crossing) {
      this.lift.open = 0
      this.lift.arrived = true
      this.lift.hold = 14
    }
    this.transfer = null
    this.truth = point(q)
    this.lastStep = point(q)
    this.tracker.transfer(q)
    this.reading = undefined
    this.detector.reset()
    this.lastVisualStep = -1
    this.samples.push(sample(this.time, this.truth, this.tracker))
    this.appendTrail(true)
    this.onFloor()
    if (this.goal) {
      const exit = this.legs.findIndex((p) => p.floor === q.floor && dist(p, q) < 0.1)
      if (exit >= 0) {
        this.legs.splice(0, exit + 1)
        this.legStart = point(q)
      } else this.replan(true)
      if (this.goal.floor === q.floor && dist(q, this.goal) < 0.5) {
        this.arrive()
        return
      }
    }
    this.notify('已到达 ' + level(q.floor), 'passive')
    this.onChange()
  }
  private replan(changed = false) {
    if (!this.goal) return
    const path = plan(this.pos, this.goal, this.settings.policy)
    if (path.length < 2) return
    if (this.retracing) this.notify(changed ? '已更新返程路线' : '已离开原路，重新规划至起点')
    this.retracing = false
    this.legs = path.slice(1)
    this.legStart = point(this.pos)
    if (changed) this.originalSeconds = stats(path).seconds
    this.journey.detour()
  }
  // Consume visible corners as the wearer walks. Keep the chosen legs
  // and the start distance intact when the wearer just pauses or looks around.
  private progress(stopped: boolean) {
    const p = this.pos
    const goal = this.goal
    if (!goal) return
    // Arrival is a physical interaction zone, like boarding or sitting.
    // It does not correct the estimated position or seed the visit detector.
    const near = stopped ? 1.28 : 0.5
    if (
      this.truth.floor === goal.floor &&
      dist(this.truth, goal) < near &&
      visible(this.truth, goal, 0.18) &&
      (!this.retracing || this.legs.length < 3)
    ) {
      this.arrive()
      return
    }
    while (this.legs.length > 1) {
      const [next, after] = this.legs
      if (next.floor !== p.floor) break
      if (after.floor !== p.floor) {
        if (dist(p, next) > 1.55) break
      } else {
        if (dist(p, next) > (this.retracing ? 0.72 : 1.18) || !visible(p, after)) break
      }
      this.legStart = this.legs.shift()
    }
    const q = this.legs[0]
    if (!q) return this.replan()
    if (q.floor !== p.floor) {
      if (dist(p, q) > 2.32) this.replan()
      return
    }
    const a = this.legStart ?? p
    const x = q.x - a.x,
      z = q.z - a.z
    const f = Math.max(0, Math.min(1, ((p.x - a.x) * x + (p.z - a.z) * z) / Math.max(0.0001, x * x + z * z)))
    const drift = Math.hypot(p.x - a.x - f * x, p.z - a.z - f * z)
    if (drift > (this.retracing ? 2.1 : 1.3) || !visible(p, q, 0.29)) this.replan()
  }
  tick(dt: number, dir?: Vec, realDt = dt, pace = 1) {
    if (this.reached) this.secondsAtStop += realDt
    if (this.lift && this.escort.active && this.escort.exiting) this.lift.hold = Math.max(2, this.lift.hold)
    if (this.lift && !this.transfer && this.lift.update(realDt, this.truth)) this.lift = undefined
    if (this.settings.crowd)
      for (const person of this.passengers) {
        const shared = this.lift?.port.key === person.port.key ? this.lift : undefined
        person.step(dt, shared, shared ? this.truth.floor : person.floor)
      }
    this.advance(dt, dir, pace)
    if (!this.round) this.escort.step(this, dt, realDt)
  }
  private advance(dt: number, dir: Vec | undefined, pace: number) {
    this.time += dt
    if (this.transfer) {
      this.journey.moving(this, dt, false)
      this.ride(dt)
      return
    }
    const manual =
      !!dir &&
      !this.lens &&
      !this.round &&
      Number.isFinite(dir.x) &&
      Number.isFinite(dir.z) &&
      Math.hypot(dir.x, dir.z) > 0.01
    if (this.seat) {
      if (manual) this.rest(false)
      if (this.seated) this.settling = Math.min(1, this.settling + dt / 1.28)
      else {
        this.settling = Math.max(0, this.settling - dt / 0.77)
        if (!this.settling) this.seat = undefined
        return
      }
    }
    // A visitor can step into an already open car without calling it again.
    if (!this.lift && manual && this.settings.crowd) {
      const guest = this.passengers.find(
        (p) => p.floor === this.truth.floor && p.open === 1 && dist(this.truth, p.port) < 2.4,
      )
      if (guest) {
        const car = new LiftVisit(guest.port, guest.nextDirection)
        const scale = (SPEED * dt * pace) / Math.max(1, Math.hypot(dir.x, dir.z))
        car.wait = 0
        car.open = 1
        if (car.step(this.truth, dir.x * scale, dir.z * scale)) {
          car.crossing = false
          guest.join(car, this.truth.floor)
          this.lift = car
        }
      }
    }
    const car = this.lift
    if (car && (car.crossing || manual)) {
      const scale = manual ? (SPEED * dt * pace) / Math.max(1, Math.hypot(dir.x, dir.z)) : 0
      const before = this.eyes
      if (car.step(this.truth, (dir?.x ?? 0) * scale, (dir?.z ?? 0) * scale) || car.crossing) {
        // Keep the centre aisle clear between the two reserved standing places.
        if (car.depth > 2.43) {
          if (this.escort.active) car.side = Math.max(-0.43, car.side)
          if (this.settings.crowd) car.side = Math.min(0.48, car.side)
        }
        const at = car.position(this.truth.floor)
        const distance = dist(before, at)
        this.wasMoving = distance > 0.0001
        this.walked += distance
        this.journey.moving(this, dt, this.wasMoving)
        this.reading = undefined
        this.detector.reset()
        if (car.depth < 1.25) {
          car.crossing = false
          car.arrived = false
          car.hold = 3
          this.truth = at
          this.lastStep = point(at)
          this.tracker.transfer(at)
          this.appendTrail(true)
          this.onChange()
        }
        return
      }
    }
    let len = 0
    const moved = this.wasMoving
    if (manual) {
      const speed = (SPEED * dt * pace) / Math.max(1, Math.hypot(dir.x, dir.z))
      len = this.walk(move(this.truth, dir.x * speed, dir.z * speed))
      if (len && !this.sea && this.stepOntoEscalator(dir)) return
      if (len && this.reached && dist(this.truth, this.reached) > 1.9) this.reached = null
    }
    this.wasMoving = len > 0.0001
    if (this.wasMoving || moved) {
      if (!this.wasMoving) this.flushStep()
      this.journey.moving(this, dt, this.wasMoving)
      if (this.goal) this.progress(!this.wasMoving)
    }
    if (this.reading) {
      // View sampling is in wall time, while the detector runs in sim time.
      // Keep a stationary frame across a scan interval at 4x/8x. Heading
      // changes invalidate it in Stage, walking cancels it here immediately.
      const scene = this.reading.source === 'view'
      const expires = scene ? Math.max(1.25, this.settings.speed * 0.75) : 1.25
      if ((scene && this.wasMoving) || this.time - this.reading.time > expires) this.reading = undefined
    }
    const visit = this.detector.advance(
      this.seated && this.seat ? this.seat.anchor : this.pos,
      dt > 0 ? len / dt : 0,
      dt,
      this.reading,
      this.movedSinceMemory > 3,
    )
    if (visit) {
      const old = this.memory.find((m) => m.floor === this.pos.floor && dist(m, this.pos) < 2.6)
      if (old && visit.evidence === 'pause') return
      if (old?.id === visit.target.id && this.movedSinceMemory < 2.75) return
      const prior = this.recentPause
      const refine =
        prior &&
        prior === this.memory[0] &&
        prior.id === visit.provisional &&
        prior.evidence === 'pause' &&
        !prior.note &&
        prior.visits === 1 &&
        this.movedSinceMemory < 0.85
      this.memory = remember(
        refine ? this.memory.slice(1) : this.memory,
        visit.target,
        Date.now(),
        visit.evidence,
        visit.photo,
      )
      this.recentPause = visit.evidence === 'pause' ? this.memory[0] : undefined
      this.movedSinceMemory = 0
      if (!refine) this.visited++
      this.notify('已自动记住「' + visit.target.name + '」', 'passive')
      this.onChange()
    }
  }
  observe(reading: Reading, fix?: Observation) {
    if (this.transfer || this.seat || this.pos.floor !== reading.place.floor) return false
    // A stationary camera may see the same sign hundreds of times. Use only
    // one independent Kalman measurement for each step and sign.
    if (fix && fix.id !== reading.place.id) return false
    if (fix && this.settings.visual) {
      this.flushStep()
      if (this.lastVisualStep !== this.tracker.steps) {
        this.visualIds.clear()
        this.lastVisualStep = this.tracker.steps
      }
      if (!this.visualIds.has(fix.id)) {
        if (!this.tracker.correct(fix, 'image')) return false
        this.visualIds.add(fix.id)
        this.samples.push(sample(this.time, this.truth, this.tracker))
        if (this.samples.length > 30000) this.samples.splice(0, 3000)
      }
    }
    this.reading = reading
    const m = this.memory.find((m) => m.id === reading.place.id)
    if (m && !m.photo && reading.image && dist(this.pos, m) < 5.6) {
      m.photo = reading.image
      if (m.evidence === 'stay') m.evidence = 'sight'
      this.onChange()
    }
    return true
  }
  addAlias(id: string, label: string) {
    const entry = this.memory.find((m) => m.id === id)
    if (!entry || entry.floor !== this.pos.floor || dist(entry, this.pos) > 2.7) return
    entry.note = label.trim().slice(0, 28)
    this.onChange()
  }
}
