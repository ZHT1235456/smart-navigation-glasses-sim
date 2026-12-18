import * as T from 'three'
import { isSea } from '../core/ocean'
import { clamp, dist, allFloors as floors, heading, wrap, type Pose, type Vec } from '../core/mall'
import { transform } from '../core/layout'
import { displayScreens, screened } from './occlusion'
import { project as walkPoint, visible } from '../core/geometry'
import { peopleOnFloor, walkerCounts, Pedestrians, type Shopper, type Density } from '../core/pedestrians'
import { paint } from './build'
import { COSTUMES, Person, shopperTemplate } from './person'
import { strideFor, type Stride } from './gait'
import type { LiftPassenger } from '../core/passengers'
import { rise, riderPose } from './ride'
import { atria, levelsAbove, lowerCourt, crossing } from './galleries'

const shadowMatrix = new T.Matrix4(),
  scale = new T.Vector3()
// Spread repeated heads across distant aisles and give each copy a different
// ensemble. Counts are balanced without changing deterministic walking routes.
export function casting(people: Pedestrians['people'], floor: number) {
  const cast: { id: number; outfit: number }[] = []
  const count = new Uint8Array(COSTUMES)
  // People on seats have fewer suitable outfits. Allocate those first.
  const order = people.map((_, i) => i).sort((a, b) => Number(!!people[b].chair) - Number(!!people[a].chair))
  order.forEach((i, n) => {
    const a = people[i]
    let best = -Infinity
    let id = 0
    for (let j = 0; j < COSTUMES; j++) {
      const candidate = (a.seed + j * 5 + floor * 3) % COSTUMES
      if (a.chair && [1, 2, 5, 7, 10, 13, 15].includes(candidate)) continue
      let score = 62
      for (let k = 0; k < n; k++)
        if (cast[order[k]].id === candidate) score = Math.min(score, dist(a.pos, people[order[k]].pos))
      if (score < 6.3) score -= 128
      score -= count[candidate] * 6 + j * 0.09
      if (score > best) {
        best = score
        id = candidate
      }
    }
    let outfit = (id * 5 + floor * 3 + count[id] * 7) % 24
    const palettes = [0, 1, 2, 3, 4, 5, 6, 7, 3, 6, 4, 8, 2, 4, 0, 2, 0, 8, 7, 6, 6, 0, 4, 1]
    for (let pass = 0; pass < 24; pass++) {
      if (
        !cast.some(
          (c, k) =>
            c &&
            ((c.id === id && c.outfit === outfit) ||
              (palettes[c.outfit] === palettes[outfit] &&
                dist(people[k].pos, a.pos) < (pass < 18 ? 3.7 : 0))),
        )
      )
        break
      outfit = (outfit + 7) % 24
    }
    count[id]++
    cast[i] = { id, outfit }
  })
  return cast
}

function look(t: number, wait: number) {
  const interval = 3.43
  const i = Math.floor(t / interval)
  const current = t / interval - i
  const blend = Math.min(1, current * 5.8)
  const s = blend * blend * (3 - 2 * blend)
  const angle = Math.sin(i * 7.34 + 0.1) + Math.sin(i * 3.072) * 0.42
  const previous = Math.sin((i - 1) * 7.34 + 0.1) + Math.sin((i - 1) * 3.072) * 0.42
  return (previous * (1 - s) + angle * s) * (0.142 + Math.min(1, Math.max(0, wait)) * 0.225)
}
export interface Neighbour {
  floor: number
  index: number
  seed: number
  id: number
  pos: Pose
  size: number
  activity: Shopper['activity']
  seated: boolean
}
function ease(n: number) {
  const f = clamp(n, 0, 1)
  return f * f * (3 - 2 * f)
}
function posture(a: Shopper) {
  const s = a.chair
  if (!s || !a.settling) return { pos: a.pos, sit: 0, step: 0 }
  const sit = ease((a.settling - 0.49) / 0.51)
  const t = ease(a.settling / 0.49)
  const mark = transform(
    s.stop.seats[s.slot],
    s.stop.block.face + s.stop.angles[s.slot],
    0,
    0.39 * a.size * (1 - sit),
  )
  const pos = { floor: a.pos.floor, x: a.pos.x + (mark.x - a.pos.x) * t, z: a.pos.z + (mark.z - a.pos.z) * t }
  return { pos, sit, step: t }
}
export class Crowd {
  readonly group = new T.Group()
  private readonly screens: ReturnType<typeof displayScreens>
  readonly ready: Promise<void>
  private walkers: Pedestrians
  get passers() {
    return this.group.visible ? this.walkers.people : undefined
  }
  private ids: number[] = []
  private lastPose: number[] = []
  private forward?: Vec
  private cone = -0.19
  private models: Person[] = []
  private transit: Person[] = []
  private perFlight = 0
  private staff: { actor: Person; pos: Pose; offset: number }[] = []
  private galleries: {
    actor: Person
    court: number
    tier: number
    route: ReturnType<typeof crossing>
    lane: number
    start: number
    speed: number
    stride: number
    last: number
  }[] = []
  private closed = false
  private shade = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({
      map: paint(96, 96, (c) => {
        const g = c.createRadialGradient(48, 48, 1, 48, 48, 48)
        g.addColorStop(0, '#2e1c13db')
        g.addColorStop(0.42, '#33261969')
        g.addColorStop(1, '#3e2e1d00')
        c.fillStyle = g
        c.fillRect(0, 0, 96, 96)
      }),
      transparent: true,
      opacity: 0.6,
      depthWrite: false,
    }),
    walkerCounts.peak * 3 + 3 * 2 * 2 * 6 + 30,
  )
  constructor(
    readonly floor: number,
    refresh: () => void,
    readonly density: Density = 'lively',
  ) {
    this.screens = displayScreens(floor)
    this.walkers = new Pedestrians(floor, peopleOnFloor(floor, density))
    this.shade.count = 0
    this.shade.frustumCulled = false
    this.shade.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.group.add(this.shade)
    this.ready = Promise.all(Array.from({ length: COSTUMES }, (_, i) => shopperTemplate(i)))
      .then((assets) => {
        if (this.closed) return
        const cast = casting(this.walkers.people, floor)
        this.ids = cast.map((item) => item.id)
        this.models = this.walkers.people.map((a, i) => {
          const { id, outfit } = cast[i]
          const actor = new Person(
            assets[id],
            id,
            outfit,
            a.seed,
            a.size,
            a.width,
            !!a.chair || a.seed % 5 < 2,
          )
          this.group.add(actor.root)
          actor.root.visible = false
          return actor
        })
        this.perFlight = isSea(floor) ? 0 : density === 'quiet' ? 6 : density === 'peak' ? 14 : 10
        const cars = isSea(floor) ? 1 : 2
        for (let i = 0; i < cars + 2 * this.perFlight; i++) {
          const seed = 9211 + 53 * i
          const id = seed % COSTUMES
          const actor = new Person(assets[id], id, seed % 24, seed, 0.94 + 0.013 * (seed % 8), 0.98)
          actor.root.visible = false
          this.group.add(actor.root)
          this.transit.push(actor)
        }
        for (const shop of floors[floor]) {
          if (!shop.room || (shop.kind !== 'coffee' && shop.kind !== 'food')) continue
          const n = this.staff.length
          const id = [3, 12, 6, 9, 4, 11, 8][(n + floor) % 7]
          const actor = new Person(assets[id], id, [0, 3, 7, 8][n % 4], 713 + n, 0.97, 0.988)
          const pos = { floor, ...transform(shop.room, shop.face, 0.16, -shop.room.d * 0.27 - 0.72) }
          actor.root.position.set(pos.x, 0.077, pos.z)
          actor.root.rotation.y = shop.face
          actor.root.visible = false
          this.group.add(actor.root)
          this.staff.push({ actor, pos, offset: 9.77 * n })
        }
        // Distant shoppers follow the elliptical glass railing in two lanes.
        const perLane = density === 'quiet' ? 2 : density === 'lively' ? 4 : 6
        for (let tier = floor > 1 ? -1 : 0; !isSea(floor) && tier < levelsAbove(floor); tier++)
          for (let court = 0; court < atria.length; court++) {
            for (const lane of [-1, 1])
              for (let j = 0; j < perLane; j++) {
                const seed = 19497 + 81 * floor + 176 * tier + 253 * court + 410 * lane + 37 * j
                const id = seed % COSTUMES,
                  size = 0.92 + 0.013 * (seed % 9)
                const actor = new Person(
                  assets[id],
                  id,
                  (seed * 7) % 24,
                  seed,
                  size,
                  0.96 + 0.02 * (seed % 6),
                  j % 2 === 1,
                )
                actor.root.visible = false
                this.group.add(actor.root)
                const start =
                  ((j + 0.25 + 0.21 * Math.sin(seed)) * Math.PI * 2) / perLane +
                  1.373 * lane +
                  court * 1.7 +
                  tier * 0.47
                const speed = 1.083 + lane * 0.111 + 0.061 * tier
                this.galleries.push({
                  actor,
                  court,
                  tier,
                  route: court === 0 && j === 0 ? crossing(floor, tier, lane) : undefined,
                  lane,
                  start,
                  speed,
                  stride: strideFor(speed, size, seed),
                  last: -1,
                })
              }
          }
        refresh()
      })
      .catch((error) => {
        console.error('行人模型未能加载', error)
      })
  }
  private footprint(slot: number, a: Pedestrians['people'][number], foot: Stride['right']['foot']) {
    const yaw = Math.PI - a.yaw
    const offset = 0.054 + Math.sin(foot.pitch) * 0.206
    const dx = a.size * (a.width * foot.x + offset * Math.sin(foot.angle))
    const dz = a.size * (foot.z + offset * Math.cos(foot.angle))
    const shade = Math.max(0.04, 1 - foot.clearance * 28)
    const length = 0.49 - 0.29 * Math.abs(Math.sin(foot.pitch))
    shadowMatrix
      .makeRotationY(yaw + foot.angle)
      .scale(scale.set(0.224 * a.size * shade, 1, length * a.size * shade))
      .setPosition(
        a.pos.x + Math.cos(yaw) * dx + Math.sin(yaw) * dz,
        0.043,
        a.pos.z - Math.sin(yaw) * dx + Math.cos(yaw) * dz,
      )
    this.shade.setMatrixAt(slot, shadowMatrix)
  }
  nearby(eye: Pose, yaw: number, index = -1) {
    if (!this.group.visible) return
    let best = Infinity
    let meet: Neighbour | undefined
    for (let i = 0; i < this.models.length; i++) {
      if (index >= 0 && index !== i) continue
      const a = this.walkers.people[i]
      if (dist(eye, a.pos) > 5) continue
      const { pos, sit } = posture(a)
      const d = dist(eye, pos),
        angle = Math.abs(wrap(heading(eye, pos) - yaw))
      if (index < 0 && (d > 3.86 || angle > 0.78 || d < 0.57)) continue
      // Use the approach for a person sitting on an otherwise solid bench.
      const at = walkPoint(eye)
      if (index < 0 && !visible(at, a.pos, 0.1)) continue
      const score = d + angle * 3.4
      if (score < best) {
        best = score
        meet = {
          floor: a.pos.floor,
          index: i,
          seed: a.seed,
          id: this.ids[i],
          pos,
          size: a.size,
          activity: a.activity,
          seated: sit > 0.5,
        }
      }
    }
    return meet
  }
  set speaker(i: number) {
    this.walkers.talking = i
  }
  reflection(active: boolean) {
    if (!this.group.visible) return
    for (const actor of this.models) actor.reflection(active)
    for (const { actor } of this.staff) actor.reflection(active)
    for (const actor of this.transit) actor.reflection(active)
  }
  private inFrame(eye: Vec, p: Vec, d: number, range = 48) {
    return (
      d < range &&
      (d < 7.2 ||
        !this.forward ||
        (p.x - eye.x) * this.forward.x + (p.z - eye.z) * this.forward.z > this.cone * d)
    )
  }
  update(
    time: number,
    eye: Vec,
    yaw?: number,
    playing?: Vec,
    narrow = false,
    guide?: Vec,
    passengers: readonly LiftPassenger[] = [],
  ) {
    this.cone = narrow ? 0.298 : -0.19
    this.walkers.playing = playing
    this.walkers.guide = guide
    this.walkers.update(time, eye)
    this.forward = yaw === undefined ? undefined : { x: Math.sin(yaw), z: -Math.cos(yaw) }
    let n = 0
    for (let i = 0; i < this.models.length; i++) {
      const actor = this.models[i],
        a = this.walkers.people[i]
      const { pos, sit, step } = posture(a)
      const d = dist(eye, pos)
      // Someone already crossing the counter as we start playing may need
      // a moment to clear it. Protect the sight line until they have passed.
      actor.root.visible =
        this.inFrame(eye, pos, d) &&
        (!playing || dist(playing, pos) > 1.47) &&
        (d < 6 || !screened(this.screens, eye, pos))
      if (!actor.root.visible) {
        this.lastPose[i] = -1
        continue
      }
      const { x, z } = pos
      actor.root.position.set(x, 0.026, z)
      actor.root.rotation.y = Math.PI - a.yaw
      const t = time + a.offset
      const gaze = look(t, a.wait) * (1 - a.attention) * (0.99 - 0.54 * a.phone) + a.glance - 0.068 * a.turn
      const stride = strideFor(a.speed, a.size, a.seed)
      // Keep nearby hands, gait and expressions at display rate. Distant
      // skeletons are staggered, while roots remain on the walking paths.
      const frame = d > 15.5 ? Math.floor(t * (d > 26 ? 14 : 26)) : -1
      if (frame < 0 || frame !== this.lastPose[i]) {
        const phase = a.phaseDistance / (stride * a.size) - step * 0.77
        const pace = Math.max(a.pace, Math.sin(step * Math.PI) * 0.65)
        const pose = actor.animate(d, t, phase, pace, gaze, stride, a.turn)
        const eyeY = 'y' in eye && typeof eye.y === 'number' ? eye.y : 1.61
        const tilt = clamp(Math.atan2(a.size * 1.649 - 0.421 * sit - eyeY, d), -0.37, 0.36)
        actor.social(t, sit, a.phone, a.gesture, a.attention, d < 15.5, tilt, eye)
        if (d < 15.5 && step === 0) {
          this.footprint(n++, a, pose.left.foot)
          this.footprint(n++, a, pose.right.foot)
        } else if (d < 15.5 && sit > 0.1) {
          for (const sign of [-1, 1]) {
            const yaw = Math.PI - a.yaw
            const foot = transform(pos, yaw, sign * 0.117 * a.size, 0.439 * a.size * sit)
            shadowMatrix
              .makeRotationY(yaw + sign * 0.08)
              .scale(scale.set(0.234, 1, 0.51))
              .setPosition(foot.x, 0.043, foot.z)
            this.shade.setMatrixAt(n++, shadowMatrix)
          }
        }
        this.lastPose[i] = frame
      }
      shadowMatrix.makeRotationY(Math.PI - a.yaw)
      shadowMatrix.scale(scale.set(0.87 * a.size, 1, 1.18 * a.size)).setPosition(x, 0.054, z)
      this.shade.setMatrixAt(n++, shadowMatrix)
    }
    for (const { actor, pos, offset } of this.staff) {
      const d = dist(eye, pos),
        t = time + offset
      actor.root.visible = this.inFrame(eye, pos, d, 24) && (d < 6 || !screened(this.screens, eye, pos))
      if (actor.root.visible) {
        actor.animate(d, t, 0, 0, Math.sin(t * 0.73) * 0.35)
        actor.social(t, 0, 0, Math.max(0, Math.sin(t * 0.92)) * 0.71, 0, false)
      }
    }
    for (const guest of this.galleries) {
      const { actor, court, tier, lane, start, speed, stride } = guest
      const below = tier < 0
      const a = below ? lowerCourt(court === 0) : atria[court]
      const inset = lane === 1 ? 0.76 : 1.717
      const rx = a.rx + 0.5 * Math.max(0, tier) + inset,
        rz = a.rz + 0.6 * Math.max(0, tier) + inset
      const mean = (rx + rz) * 0.5
      const travel = time * speed + 0.17 * Math.sin(0.91 * time + start)
      // First-order inverse arc length, keeping pace along the ellipse.
      const angle = start + (lane * travel) / mean
      const t = angle + ((rx - rz) * Math.sin(2 * angle)) / (4 * mean)
      const c = Math.cos(t),
        s = Math.sin(t)
      const cross = guest.route?.pose(travel + (lane === 1 ? -7.67 : below ? 14.3 : -13.05))
      const p = cross ?? { x: a.x + rx * c, z: a.z + rz * s }
      const d = dist(p, eye)
      actor.root.visible = this.inFrame(eye, p, d, 37)
      if (below && actor.root.visible) {
        // The sightline to the top of a lower shopper must pass through
        // the opening. No need to animate anyone hidden under the floor.
        const h = (eye as Vec & { y?: number }).y ?? 1.62
        const u = h / (h + rise - 2.03)
        const x = eye.x + (p.x - eye.x) * u - a.x,
          z = eye.z + (p.z - eye.z) * u - a.z
        actor.root.visible = (x / (a.rx + 0.6)) ** 2 + (z / (a.rz + 0.6)) ** 2 < 1
      }
      if (!actor.root.visible) continue
      actor.root.position.set(p.x, below ? 0.053 - rise : 5.732 + tier * 5.8, p.z)
      shadowMatrix.makeRotationY(t).scale(scale.set(0.94, 1, 1.13))
      shadowMatrix.setPosition(p.x, actor.root.position.y + 0.012, p.z)
      this.shade.setMatrixAt(n++, shadowMatrix)
      actor.root.rotation.y = cross?.angle ?? Math.atan2(-rx * s * lane, rz * c * lane)
      const step = Math.floor(time * (d < 11 ? 40 : 19))
      if (guest.last === step) continue
      guest.last = step
      actor.animate(
        below ? Math.hypot(d, rise) : d,
        time + start,
        travel / (stride * actor.root.scale.y) + start,
        1,
        0.29 * Math.cos(0.862 * time + start),
        stride,
      )
    }
    const cars = isSea(this.floor) ? 1 : 2
    for (let i = 0; i < this.transit.length; i++) {
      const actor = this.transit[i]
      const guest = passengers[i]
      if (i < cars && (!guest || guest.floor !== this.floor || guest.state === 'ride')) {
        actor.root.visible = false
        continue
      }
      const j = i - cars
      const body =
        i < cars
          ? {
              ...guest.position,
              y: guest.depth > 1.75 ? 0.054 : 0.026,
              yaw: guest.yaw,
              walk: guest.pace,
              travel: guest.walked,
            }
          : riderPose(j < this.perFlight, this.floor, time, j % this.perFlight, this.perFlight)
      const d = dist(eye, body)
      actor.root.visible = d > 0.68 && this.inFrame(eye, body, d, 37)
      if (!actor.root.visible) continue
      actor.root.position.set(body.x, body.y, body.z)
      actor.root.rotation.y = Math.PI - body.yaw
      const stride = strideFor(1.15, actor.root.scale.y, 9211 + 53 * i)
      actor.animate(
        d,
        time + i * 0.79,
        body.travel / (stride * actor.root.scale.y),
        body.walk,
        0.17 * Math.sin(time + i),
        stride,
      )
      actor.social(time + i, 0, 0, 0, 0, d < 12)
      if (i < cars || body.walk > 0.1) {
        shadowMatrix.makeRotationY(body.yaw).scale(scale.set(0.81, 1, 0.91))
        shadowMatrix.setPosition(body.x, body.y + 0.012, body.z)
        this.shade.setMatrixAt(n++, shadowMatrix)
      }
    }
    this.shade.count = n
    this.shade.instanceMatrix.needsUpdate = true
  }
  dispose() {
    this.closed = true
    for (const a of this.models) a.dispose()
    for (const actor of this.transit) actor.dispose()
    for (const { actor } of this.staff) actor.dispose()
    for (const { actor } of this.galleries) actor.dispose()
    this.shade.dispose()
    this.shade.geometry.dispose()
    this.shade.material.map?.dispose()
    this.shade.material.dispose()
    this.group.removeFromParent()
  }
}
