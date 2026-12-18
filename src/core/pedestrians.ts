import { seaStart, isSea } from './ocean'
import {
  dist,
  allFloors as floors,
  heading,
  point,
  wrap,
  clamp,
  type Pose,
  type Vec,
  type Place,
} from './mall'
import { Random } from './localization'
import { transform } from './layout'
import { plan, type Route } from './route'
import { move, project, visible, walkable } from './geometry'
import { seatsByFloor as restStops, type RestStop } from './rest'

export const walkerCounts = { quiet: 68, lively: 138, peak: 190 }
export type Density = keyof typeof walkerCounts
export const waterCounts = { quiet: 21, lively: 48, peak: 76 } satisfies Record<Density, number>
export const peopleOnFloor = (floor: number, density: Density) =>
  (isSea(floor) ? waterCounts : walkerCounts)[density]
type Activity = 'walk' | 'browse' | 'phone' | 'chat' | 'sit'
type Chair = { stop: RestStop; slot: number; entry: Pose; neighbour: number }
export interface Shopper {
  path: Route
  goal: Place
  step: number
  speed: number
  size: number
  width: number
  seed: number
  pos: Pose
  yaw: number
  travel: number
  pace: number
  phaseDistance: number
  velocity: number
  turn: number
  wait: number
  offset: number
  stuck: number
  lane: number
  partner: number
  follows: boolean
  side: number
  random: Random
  activity: Activity
  facing: number
  breakIn: number
  chair?: Chair
  settling: number
  toSeat: boolean
  phone: number
  gesture: number
  glance: number
  attention: number
  listening: boolean
  visits: number
  detour: number
  waitingForFriend?: boolean
  waypoint?: Pose
  until?: number
  previous?: Pose
  checkpoint?: number
}
const radius = 0.658
const forward = (yaw: number) => ({ x: Math.sin(yaw), z: -Math.cos(yaw) })
const start = { x: -27.7, z: -13.16 }
const offsets = [-65, -64, -63, -1, 0, 1, 63, 64, 65]
const cell = (p: Vec) => Math.floor(p.x / 2.7) + 64 * Math.floor(p.z / 2.7)
const nearestShop = (p: Pose) =>
  floors[p.floor].reduce(
    (best, shop) => ((shop.room || shop.kind === 'exhibit') && dist(p, shop) < dist(p, best) ? shop : best),
    floors[p.floor][0],
  )
function make(
  rng: Random,
  path: Route,
  goal: Place,
  step: number,
  pos: Pose,
  yaw: number,
  lane: number,
): Shopper {
  const offset = rng.next() * 100
  const travel = rng.next() * 2,
    size = 0.916 + rng.next() * 0.137,
    width = 0.91 + rng.next() * 0.16,
    speed = 0.83 + rng.next() * 0.61
  const seed = Math.trunc(rng.next() * 1000000)
  const random = new Random(seed + 8311)
  return {
    path,
    goal,
    step,
    pos,
    yaw,
    travel,
    pace: 1,
    phaseDistance: travel,
    velocity: speed,
    turn: 0,
    wait: 0,
    stuck: 0,
    size,
    width,
    speed,
    seed,
    offset,
    lane,
    partner: -1,
    follows: false,
    side: 0,
    random,
    activity: 'walk',
    facing: yaw,
    breakIn: 4 + random.next() * 31,
    settling: 0,
    toSeat: false,
    phone: 0,
    gesture: 0,
    glance: 0,
    attention: 0,
    listening: false,
    visits: 0,
    detour: 0,
  }
}
function pause(a: Shopper, activity: Activity, yaw: number, seconds: number) {
  a.wait = seconds
  a.facing = yaw
  a.activity = activity
  a.stuck = 0
}
function pair(a: Shopper, b: Shopper, i: number, j: number, side: number) {
  a.partner = j
  b.partner = i
  b.follows = true
  b.speed = a.speed = 0.84 + 0.35 * a.random.next()
  a.side = side
  b.side = -side
}
function windowPoint(shop: Place, rng: Random) {
  const distance = Math.min(4, (shop.room?.w ?? 6) * 0.29)
  const p = {
    floor: shop.floor,
    ...transform(shop, shop.face, (rng.next() - 0.5) * distance * 2, -1.31 - 0.71 * rng.next()),
  }
  return walkable(p, 0.59) ? p : point(shop)
}
// Each traveller has their own clock, decisions and step length. Conversation
// partners share destinations, but have independent steering and gait.
export class Pedestrians {
  readonly people: Shopper[] = []
  private next: Vec[] = []
  private last = -1
  private elapsed = 0
  private stores: Place[]
  private grid = new Map<number, number[]>()
  private neighbours: number[][] = []
  talking = -1
  /** Extra clearance between a player and the occupied arcade cabinet. */
  playing?: Vec
  guide?: Vec
  constructor(floor: number, count = walkerCounts.lively) {
    const rng = new Random(66182 + floor)
    const secondary = new Random(832078 + floor)
    this.stores = floors[floor].filter((s) => s.room || s.kind === 'exhibit')
    const pick = () => this.stores[Math.floor(rng.next() * this.stores.length)]
    const chairs: { stop: RestStop; slot: number; entry: Pose }[] = []
    for (const [i, stop] of restStops[floor].entries()) {
      const slots = stop.seats.map((_, j) => j).filter((j) => j !== stop.visitor)
      const n =
        count <= walkerCounts.quiet
          ? 1
          : count >= walkerCounts.peak
            ? slots.length
            : stop.count === 3
              ? 1
              : stop.block.type === 'planter'
                ? 3
                : 2
      if (i % 2 && stop.block.type !== 'planter') slots.reverse()
      for (const slot of slots.slice(0, n)) {
        if (chairs.length >= Math.floor(count * 0.17)) break
        const entry = { floor, ...transform(stop.seats[slot], stop.block.face + stop.angles[slot], 0, 1.24) }
        chairs.push({ stop, slot, entry })
      }
    }
    const free = (p: Pose, r = 0.98) =>
      !(floor === 1 && dist(p, start) < 2.6) &&
      !(floor === 6 && dist(p, seaStart) < 2.7) &&
      !this.people.some((a) => dist(p, a.pos) < r) &&
      !chairs.some((c) => dist(c.entry, p) < 1.05)
    const pairs = Math.floor(count * 0.165)
    const walking = count - chairs.length - pairs - Math.floor(count * 0.135)

    for (let attempt = 0; this.people.length < walking && attempt < count * 12; attempt++) {
      const a = pick(),
        b = pick()
      if (dist(a, b) < 14) continue
      const path = plan(a, b)
      if (path.length < 2) continue
      const length = path.reduce((s, p, i) => (i ? s + dist(p, path[i - 1]) : s), 0)
      let d = rng.next() * length,
        step = 1
      while (step < path.length - 1 && d > dist(path[step - 1], path[step])) {
        d -= dist(path[step - 1], path[step])
        step++
      }
      const from = path[step - 1],
        yaw = heading(from, path[step]),
        dir = forward(yaw)
      const lane = rng.next() * 1.88 - 0.75
      const pos = project(
        { floor, x: from.x + d * dir.x - dir.z * lane, z: from.z + d * dir.z + dir.x * lane },
        0.51,
      )
      if (!free(pos, 1.12) || !visible(pos, path[step])) continue
      this.people.push(make(rng, path, b, step, pos, yaw, lane))
    }
    // Form pairs only where the second person can actually stand. Start
    // some distance out of step to avoid synchronised rows of walkers.
    const candidates = this.people.map((_, i) => i)
    let made = 0
    while (made < pairs && candidates.length) {
      const i = candidates.splice(Math.floor(secondary.next() * candidates.length), 1)[0],
        a = this.people[i]
      const choice = secondary.next() > 0.5 ? 1 : -1
      for (const side of [choice, -choice]) {
        const p = {
          floor,
          ...transform(
            a.pos,
            Math.PI - a.yaw,
            -side * (0.89 + secondary.next() * 0.26),
            secondary.next() * 0.7 - 0.33,
          ),
        }
        if (!free(p, 0.83) || !visible(a.pos, p) || !walkable(p, 0.54)) continue
        const b = make(secondary, a.path, a.goal, a.step, p, a.yaw, a.lane + side * 0.97)
        pair(a, b, i, this.people.length, side)
        this.people.push(b)
        made++
        break
      }
    }
    // Stagger arrivals, so the mall already has visitors at the displays.
    for (let i = 0; this.people.length < count - chairs.length && i < 900; i++) {
      const shop = this.stores[(i * 7 + floor + 2) % this.stores.length]
      const pos = windowPoint(shop, secondary)
      if (!free(pos, 0.96)) continue
      const yaw = -shop.face + 0.44 * (secondary.next() - 0.5)
      const a = make(secondary, [pos, pos], shop, 1, pos, yaw, secondary.next() - 0.36)
      this.newTrip(a)
      a.pace = a.velocity = 0
      pause(a, i % 4 === 1 ? 'phone' : 'browse', yaw, 2 + 8 * secondary.next())
      a.phone = a.activity === 'phone' ? 1 : 0
      const j = this.people.push(a) - 1
      if (i % 3 !== 0 || j + 1 >= count - chairs.length) continue
      const other = { floor, ...transform(pos, shop.face, 1.11, 0.24) }
      if (!free(other, 0.94) || !walkable(other, 0.64)) continue
      const b = make(secondary, a.path, a.goal, 1, other, heading(other, pos), 0)
      pair(a, b, j, j + 1, 1)
      pause(a, 'chat', heading(pos, other) - 0.36, 4 + secondary.next() * 8)
      a.yaw = a.facing
      b.yaw = heading(other, pos) + 0.41
      b.pace = b.velocity = a.pace = a.velocity = 0
      pause(b, 'chat', b.yaw, a.wait)
      this.people.push(b)
    }
    const first = this.people.length
    chairs.forEach(({ stop, slot, entry }, i) => {
      const yaw = wrap(Math.PI - stop.block.face - stop.angles[slot])
      const a = make(
        secondary,
        [entry, entry],
        nearestShop(entry),
        1,
        entry,
        yaw,
        secondary.next() * 1.4 - 0.55,
      )
      const friend = chairs.findIndex((c) => c.stop === stop && Math.abs(c.slot - slot) === 1)
      a.chair = { stop, slot, entry, neighbour: friend < 0 ? -1 : first + friend }
      this.newTrip(a)
      a.pace = a.velocity = 0
      a.settling = 1
      pause(a, 'sit', yaw, i % 4 === 1 ? 12 + secondary.next() * 31 : 49 + secondary.next() * 141)
      this.people.push(a)
    })
    this.next = this.people.map(() => ({ x: 0, z: 0 }))
    this.neighbours = this.people.map(() => [])
  }
  private newTrip(a: Shopper) {
    const rng = a.random
    const returnSeat = a.chair && a.visits >= 2
    for (let i = 0; i < 18; i++) {
      const shop = this.stores[Math.floor(rng.next() * this.stores.length)]
      if (!returnSeat && (shop.id === a.goal.id || dist(a.pos, shop) < 13)) continue
      const path = plan(a.pos, returnSeat ? a.chair!.entry : windowPoint(shop, rng))
      if (path.length < 2) continue
      a.toSeat = !!returnSeat
      a.path = path
      a.step = 1
      a.goal = shop
      a.lane = rng.next() * 1.81 - 0.64
      return
    }
  }
  private index() {
    for (const list of this.grid.values()) list.length = 0
    for (let i = 0; i < this.people.length; i++) {
      const k = cell(this.people[i].pos)
      const list = this.grid.get(k)
      if (list) list.push(i)
      else this.grid.set(k, [i])
    }
    for (let i = 0; i < this.people.length; i++) {
      const list = this.neighbours[i],
        k = cell(this.people[i].pos)
      list.length = 0
      for (const off of offsets) {
        const members = this.grid.get(k + off)
        if (members) for (const j of members) if (i !== j) list.push(j)
      }
    }
  }
  update(time: number, eye: Vec) {
    let left = this.last < 0 ? 0 : clamp(time - this.last, 0, 2)
    this.last = time
    while (left > 1e-5) {
      const dt = Math.min(left, 0.1)
      this.step(dt, eye)
      left -= dt
    }
  }

  private arrive(a: Shopper) {
    const rng = a.random
    if (a.toSeat && a.chair) {
      a.visits = 0
      pause(
        a,
        'sit',
        wrap(Math.PI - a.chair.stop.block.face - a.chair.stop.angles[a.chair.slot]),
        42 + rng.next() * 135,
      )
    } else {
      a.visits++
      const friend = this.people[a.partner]
      const chat = friend && dist(friend.pos, a.pos) < 2.6 && rng.next() < 0.53
      const activity = chat ? 'chat' : !friend && rng.next() < 0.21 ? 'phone' : 'browse'
      pause(
        a,
        activity,
        chat ? heading(a.pos, friend.pos) : -a.goal.face + (rng.next() - 0.5) * 0.61,
        3.7 + rng.next() * 7.9,
      )
    }
    this.newTrip(a)
  }
  private destination(a: Shopper, dt: number) {
    const p = a.pos
    let target = a.path[a.step],
      gap = dist(p, target)
    let end = a.step === a.path.length - 1
    const canTurn = !end && gap < 2.1 && visible(p, a.path[a.step + 1], gap < 0.57 ? 0.36 : 0.54)
    if ((end && gap < (a.toSeat ? 0.22 : 0.53)) || canTurn || (!end && gap < 0.09)) {
      if (end) this.arrive(a)
      else a.step++
      a.stuck = 0
      end = a.step === a.path.length - 1
      target = a.path[a.step]
      gap = dist(p, target)
    }
    a.breakIn -= dt
    if (a.wait <= 0 && a.breakIn <= 0 && gap > 3.2 && walkable(p, 1.19)) {
      const b = this.people[a.partner]
      if (b && dist(p, b.pos) < 1.8) {
        pause(a, 'chat', heading(p, b.pos), 2.4 + a.random.next() * 4)
      } else if (!b) {
        pause(a, 'phone', a.yaw + (a.random.next() - 0.5) * 1.53, 2.1 + 3.2 * a.random.next())
      }
      a.breakIn = 23 + 42 * a.random.next()
    }
    const b = this.people[a.partner]
    const lane = (a.lane + 0.14 * Math.sin(this.elapsed * 0.81 + a.offset)) * clamp((gap - 1.4) / 4.7, 0, 1)
    const x = target.x - p.x,
      z = target.z - p.z
    const goal = {
      floor: p.floor,
      x: target.x - (z / Math.max(1, gap)) * lane,
      z: target.z + (x / Math.max(1, gap)) * lane,
    }
    const point = walkable(goal, 0.53) && visible(p, goal, 0.45) ? goal : target
    const reunion = b ? clamp(1 - (dist(p, b.pos) - 1.31) * 0.62, 0.17, 1) : 1
    const rate = end ? clamp((gap - (a.toSeat ? 0.05 : 0.22)) / 1.31, 0.19, 1) : 1
    return { point, rate: rate * reunion }
  }
  private follow(a: Shopper, b: Shopper, dt: number) {
    const gap = dist(a.pos, b.pos)
    const away = b.wait > 0 || b.listening || b.waitingForFriend
    const now = this.elapsed * 0.91 + a.offset
    // Aim a little ahead of the companion. Tuck behind, then spread out
    // again on the other side of a narrow corner.
    const lane = (0.942 + 0.083 * Math.sin(now)) * a.side
    const advance = 0.72 * b.velocity - 0.08 + 0.115 * Math.cos(now * 1.7)
    let point = { floor: a.pos.floor, ...transform(b.pos, Math.PI - b.yaw, lane, advance) }
    const direct = visible(a.pos, b.pos)
    a.detour -= dt
    if (!direct) {
      if (a.detour <= 0) {
        const retry = plan(a.pos, b.pos)
        if (retry.length >= 2) {
          a.path = retry
          a.step = 1
        }
        a.detour = 0.53
      }
      if (a.step < a.path.length - 1 && dist(a.pos, a.path[a.step]) < 0.35) a.step++
      return { point: a.path[a.step], rate: 1.16 }
    }
    a.detour = 0
    if (away && gap < 1.56) {
      const chat = b.activity === 'chat'
      pause(a, chat ? 'chat' : 'browse', chat ? heading(a.pos, b.pos) : b.facing, 0.26)
      return { point: b.pos, rate: 0 }
    }
    if (!walkable(point, 0.5) || !visible(a.pos, point, 0.41) || gap > 2.7 || away) point = { ...b.pos }
    const range = dist(a.pos, point)
    const behind = point.x === b.pos.x && point.z === b.pos.z
    const rate = behind
      ? clamp((gap - 0.76) * 1.72, 0.075, 1.22)
      : clamp(b.velocity / b.speed + (range - 0.69) * 0.85, 0.1, 1.21)
    return { point, rate }
  }
  private social(a: Shopper, i: number, dt: number, eye: Vec) {
    const t = this.elapsed + a.offset
    const speaker = this.talking === i
    const seated = a.activity === 'sit'
    if (seated) {
      const down = a.wait > 2.13 || speaker
      a.settling = clamp(a.settling + ((down ? 1 : -1) * dt) / 2.07, 0, 1)
    }
    const partner = seated ? a.chair!.neighbour : a.partner
    const b = this.people[partner]
    const together = b && dist(a.pos, b.pos) < 2.44 && (!seated || b.activity === 'sit')
    // Both people share the same conversational beat. Opposite phases
    // leave small pauses between one speaking and the other responding.
    const start = Math.min(i, partner)
    const beat = this.elapsed * (0.697 + (start % 7) * 0.027) + start
    const listen = together && Math.sin(beat + 0.71 * Math.sin(beat * 0.74)) * (i < partner ? -1 : 1)
    let glance = 0,
      gesture = 0
    const checking =
      !speaker &&
      (a.activity === 'phone' || (seated && !together && Math.sin(t * 0.349) > 0.02 && a.settling > 0.87))
    if (speaker) {
      const from = seated && a.chair ? a.chair.stop.seats[a.chair.slot] : a.pos
      glance = clamp(-wrap(heading(from, eye) - a.yaw) * (seated ? 0.81 : 1), -0.96, 0.96)
      gesture = 0.66 + 0.24 * Math.sin(t * 1.682)
    } else if (together) {
      const interest = seated
        ? 0.78 + 0.16 * Math.sin(t * 0.671)
        : a.activity === 'chat'
          ? 0.69
          : Math.max(0, Math.sin(0.86 * this.elapsed + b.offset * 0.03))
      glance = clamp(-wrap(heading(a.pos, b.pos) - a.yaw), -0.9, 0.9) * interest
      gesture = interest * clamp(((listen || 0) - 0.22) * 1.51, 0, 1) * (0.8 + 0.2 * Math.sin(t * 1.77))
    } else if (!checking && !seated && a.wait <= 0) {
      const p = a.goal
      const gap = dist(a.pos, p)
      if (gap < 7.6) {
        const angle = wrap(heading(a.pos, p) - a.yaw)
        if (Math.abs(angle) < 1.39) glance = -angle * clamp((7.6 - gap) * 0.31, 0, 0.71)
      }
    }
    a.glance += (glance - a.glance) * (1 - Math.exp(-dt * 5.1))
    a.gesture += (gesture - a.gesture) * (1 - Math.exp(-dt * 3.48))
    a.phone += ((checking ? 1 : 0) - a.phone) * (1 - Math.exp(-dt * 4.7))
    a.attention += ((speaker ? 1 : 0) - a.attention) * (1 - Math.exp(-dt * 4))
  }

  // Retain a clear side step long enough to avoid oscillating between
  // two passing lanes when the tangent at a corner has become crowded.
  private bypass(i: number, target: Pose, eye: Vec) {
    const a = this.people[i]
    let best = -Infinity,
      mark: Pose | undefined
    const towards = heading(a.pos, target)
    for (const length of [1.46, 0.81]) {
      for (let k = 0; k < 16; k++) {
        const angle = towards + (k * Math.PI) / 8
        const q = {
          floor: a.pos.floor,
          x: a.pos.x + length * Math.sin(angle),
          z: a.pos.z - length * Math.cos(angle),
        }
        if (!walkable(q, 0.466) || !visible(a.pos, q)) continue
        const mid = { x: (a.pos.x + q.x) * 0.5, z: (a.pos.z + q.z) * 0.5 }
        let clear = Math.min(1.52, dist(eye, q) - 0.28, dist(eye, mid) - 0.11)
        for (const j of this.neighbours[i]) {
          const p = this.people[j].pos
          clear = Math.min(clear, dist(q, p), dist(mid, p) + 0.11)
        }
        if (clear < 0.57) continue
        const score = 2.9 * clear + 0.36 * length + Math.cos(towards - angle) + 0.24 * Math.cos(a.yaw - angle)
        if (score > best) {
          mark = q
          best = score
        }
      }
    }
    a.waypoint = mark
    a.until = this.elapsed + 2.65
  }
  private step(dt: number, eye: Vec) {
    this.index()
    this.elapsed += dt
    for (let i = 0; i < this.people.length; i++) {
      const a = this.people[i],
        p = a.pos,
        b = this.people[a.partner]
      a.listening = this.talking === i
      if (a.wait > 0 && !a.listening) {
        a.wait = Math.max(0, a.wait - dt)
        if (!a.wait) {
          a.activity = 'walk'
          a.settling = 0
        }
      }
      if (b && !a.follows) {
        const gap = dist(a.pos, b.pos)
        // Release outside the follower's 1.56 m stopping distance. Otherwise
        // two people reaching that range could both wait indefinitely.
        a.waitingForFriend = gap > (a.waitingForFriend ? 1.76 : 2.38) || this.talking === a.partner
      }
      let target = { point: a.path[a.step], rate: 0 }
      if (a.waypoint && (dist(p, a.waypoint) < 0.27 || this.elapsed > (a.until ?? 0))) a.waypoint = undefined
      if (!a.listening && !a.wait && !a.waitingForFriend) {
        target = a.waypoint
          ? { point: a.waypoint, rate: 0.92 }
          : a.follows
            ? this.follow(a, b, dt)
            : this.destination(a, dt)
      }
      this.social(a, i, dt, eye)
      const waiting = a.wait > 0 || a.listening || a.waitingForFriend
      if (waiting) {
        a.previous = p
        a.checkpoint = this.elapsed
      } else if (!a.previous || this.elapsed - (a.checkpoint ?? 0) > 1.95) {
        if (a.previous && dist(a.previous, p) < 0.29 && !a.waypoint) this.bypass(i, target.point, eye)
        a.previous = p
        a.checkpoint = this.elapsed
      }
      let rate = waiting ? 0 : target.rate
      let yaw = heading(p, target.point)
      if (a.listening && a.activity !== 'sit') yaw = heading(a.pos, eye)
      else if (a.waitingForFriend && !a.wait) yaw = heading(a.pos, b.pos)
      else if (waiting) yaw = a.facing
      const dir = forward(yaw)
      let sx = 0,
        sz = 0
      // Predict a meeting before reacting. Friends can walk shoulder to
      // shoulder. A seated person leaves the aisle clear in front of them.
      const avoid = (q: Vec, j: number) => {
        const player = j < 0
        const x = q.x - p.x,
          z = q.z - p.z,
          r2 = x * x + z * z
        const friend = j >= 0 && j === a.partner
        const ahead = j === -2 ? 3.55 : player ? 2.81 : friend ? 0.87 : 2.33
        if (r2 > ahead * ahead || r2 < 1e-9) return
        const r = Math.sqrt(r2),
          reach = x * dir.x + z * dir.z,
          side = -dir.z * x + dir.x * z
        const safe = j === -2 ? 1.78 : j === -3 ? 1.32 : player ? 1.08 : friend ? 0.757 : 0.898
        if (reach > 0 && Math.abs(side) < safe && !friend) {
          const other = this.people[j]
          const oncoming = other ? other.velocity * Math.cos(other.yaw - yaw) : 0
          const preferable = side > 0.148 ? -1 : 1
          const strength =
            (1 - r / ahead) *
            (1 - Math.abs(side) / safe) *
            (player ? 3.8 : a.waypoint ? 0.73 : oncoming > 0.52 ? 1.64 : 2.81) *
            preferable
          sx -= dir.z * strength
          sz += dir.x * strength
          rate = Math.min(rate, clamp((r - 0.34) / 1.22, 0.18, 1.22))
        }
        if (r < safe) {
          const push = ((safe - r) * (player ? 6.2 : 3.16)) / r
          sx -= x * push
          sz -= z * push
        }
      }
      if (!waiting) {
        avoid(eye, -1)
        if (this.playing) avoid(this.playing, -2)
        if (this.guide) avoid(this.guide, -3)
        for (const j of this.neighbours[i]) avoid(this.people[j].pos, j)
      }
      const vx = dir.x * rate + sx,
        vz = dir.z * rate + sz
      const speed = Math.hypot(vx, vz)
      const wanted = speed > 0.07 ? Math.atan2(vx, -vz) : yaw
      const angle = wrap(wanted - a.yaw)
      const angularLimit = waiting ? 3.04 : 3.39 + 0.46 * (a.speed - 1)
      const desiredTurn = clamp(angle * 6.86, -angularLimit, angularLimit)
      a.turn += (desiredTurn - a.turn) * (1 - Math.exp(-dt * 11.8))
      const turn = clamp(a.turn * dt, -Math.abs(angle), Math.abs(angle))
      a.yaw = wrap(a.yaw + turn)
      const error = wrap(wanted - a.yaw)
      const brake = clamp((Math.cos(error) + 0.08) * 0.96, 0, 1)
      const variation =
        0.968 +
        0.046 * Math.sin(this.elapsed * 1.4 + a.offset) +
        0.061 * Math.sin(this.elapsed * 0.47 + a.offset * 2.5)
      const limit = a.speed * variation * Math.min(a.follows ? 1.22 : 1, speed) * brake
      a.velocity += clamp(limit - a.velocity, -3.22 * dt, 1.86 * dt)
      const direction = a.yaw + clamp(error, -0.21, 0.21)
      this.next[i].x = Math.sin(direction) * a.velocity
      this.next[i].z = -Math.cos(direction) * a.velocity
    }
    for (let i = 0; i < this.people.length; i++) {
      const a = this.people[i],
        p = a.pos,
        v = this.next[i]
      let x = v.x * dt,
        z = v.z * dt
      for (const j of this.neighbours[i]) {
        const b = this.people[j]
        const dx = p.x + x - b.pos.x,
          dz = p.z + z - b.pos.z,
          r2 = dx * dx + dz * dz
        if (r2 >= radius * radius || r2 < 1e-8) continue
        const r = Math.sqrt(r2),
          k = (radius - r) / r
        x += dx * k
        z += dz * k
      }
      const next = x || z ? move(p, x, z) : p,
        walked = dist(next, p)
      a.stuck = walked < dt * 0.16 && !a.wait && !a.listening && !a.waitingForFriend ? a.stuck + dt : 0
      if (a.stuck > 2.2) {
        a.stuck = 0
        const retry = plan(next, a.follows ? this.people[a.partner].pos : a.path.at(-1)!)
        if (retry.length >= 2) {
          a.path = retry
          a.step = 1
        }
        a.lane = -a.lane
      }
      a.travel += walked
      const pivot = Math.abs(a.turn) * 0.064
      const strength = Math.min(1, Math.sqrt(walked / (dt * a.speed)) + pivot)
      a.pace += (strength - a.pace) * (1 - Math.exp(-dt * 12))
      a.phaseDistance += (walked + dt * pivot * (1 - a.pace)) / Math.max(0.33, a.pace)
      a.pos = next
    }
  }
}
