import { clamp, wrap, type Pose } from '../core/mall'
import type { Escort } from '../core/escort'

export const size = 1.043
export const femur = 0.457,
  tibia = 0.468,
  span = femur + tibia
export const ankle = 0.096,
  hipOffset = 0.087
const halfStride = 0.31675,
  pi = Math.PI
const smooth = (x: number) => x * x * (3 - 2 * x)
const idle = (side: number) => ({ x: side * 0.158, z: side * 0.032, yaw: side * 0.122, lift: 0, pitch: 0 })
type Step = ReturnType<typeof idle>

// Keep planted ankles still in the hall. All coordinates below are in
// unscaled body space. Apply the inverse of the motion of the torso to
// the contact points before solving the legs, even during a turn in place.
function transport(p: Step, c: number, s: number, dx: number, dz: number, turn: number) {
  const x = p.x
  p.x = c * x + s * p.z - dx
  p.z = -s * x + c * p.z - dz
  p.yaw = wrap(p.yaw + turn)
}
export class GuideSteps {
  readonly feet = [idle(-1), idle(1)]
  private start = idle(1)
  private last?: Pose
  private yaw = 0
  private age = 0
  private travel = 0
  private active = -1
  private lastFoot = -1
  private phase = 0
  private arc = 0
  private pace = 0
  private pivot = 0
  private headStart = false
  private front = 0
  private stride = 0
  get walking() {
    return this.stride
  }
  get sway() {
    return this.front
  }
  get doubleSupport() {
    return this.active === -1 ? 1 : Math.cos(this.phase * pi) ** 2
  }
  reset() {
    this.last = undefined
    this.active = this.lastFoot = -1
    this.front = this.stride = this.phase = this.pace = this.pivot = 0
    Object.assign(this.feet[0], idle(-1))
    Object.assign(this.feet[1], idle(1))
  }
  update(bot: Escort) {
    const p = bot.pose
    if (!p) {
      this.reset()
      return
    }
    const elapsed = bot.age - this.age
    const walked = bot.travel - this.travel
    const turn = wrap(bot.yaw - this.yaw)
    const prev = this.last
    // Reset on a transfer, replay cut or a resumed background tab.
    // Never try to cover a gap in the animation with a single stride.
    if (
      !prev ||
      prev.floor !== p.floor ||
      elapsed < -0.0001 ||
      elapsed > 1.65 ||
      walked < -0.01 ||
      Math.hypot(p.x - prev.x, p.z - prev.z) > Math.max(0.3, elapsed * 3.2) ||
      Math.abs(turn) > Math.max(0.5, elapsed * 7.5)
    ) {
      this.reset()
      this.last = { ...p }
    } else if (elapsed > 1e-5) {
      const dx = (p.x - prev.x) / size,
        dz = (p.z - prev.z) / size
      // Interpolate the actual heading and translation in the hall.
      // Simulation time respects pauses and accelerated playback.
      const n = Math.min(96, Math.max(1, Math.ceil(elapsed * 60 - 0.00001)))
      for (let i = 1; i <= n; i++) {
        const angle = this.yaw + (turn * i) / n
        const c = Math.cos(angle),
          s = Math.sin(angle)
        this.advance(elapsed / n, (-dx * c - dz * s) / n, (dx * s - dz * c) / n, turn / n)
      }
      prev.x = p.x
      prev.z = p.z
    }
    this.age = bot.age
    this.travel = bot.travel
    this.yaw = bot.yaw
  }
  private advance(dt: number, dx: number, dz: number, turn: number) {
    const c = Math.cos(turn),
      s = Math.sin(turn)
    for (const f of this.feet) transport(f, c, s, dx, dz, turn)
    if (this.active !== -1) transport(this.start, c, s, dx, dz, turn)
    const speed = Math.hypot(dx, dz) / dt
    const angular = turn / dt
    const filter = 1 - Math.exp(-dt * 21)
    this.pace += (speed - this.pace) * filter
    this.pivot += (angular - this.pivot) * filter
    this.stride += (clamp(this.pace / 0.96, 0, 1) - this.stride) * (1 - Math.exp(-dt * 15))
    const moving = speed > 0.055 || Math.abs(angular) > 0.31
    if (this.active === -1) {
      const a = this.feet
      const error = (i: number) => {
        const f = a[i],
          sign = i ? 1 : -1
        return Math.hypot(f.x - sign * 0.158, f.z - sign * 0.032, (f.yaw - sign * 0.122) * 0.135)
      }
      const left = error(0),
        right = error(1)
      if (moving || Math.max(left, right) > 0.026) {
        const first = this.lastFoot === -1
        this.active = !first && moving ? 1 - this.lastFoot : left > right ? 0 : 1
        this.headStart = first || !moving
        this.lastFoot = this.active
        Object.assign(this.start, a[this.active])
        this.arc = moving ? 0.052 : 0.044
        this.phase = 0
      } else this.lastFoot = -1
    }
    if (this.active !== -1) {
      const support = this.feet[1 - this.active]
      const f = this.feet[this.active]
      const sign = this.active ? 1 : -1
      // Slow walking and a pivot use shorter steps. A planted knee must
      // not be pulled straight while waiting for the other foot to land.
      const reach = Math.hypot(support.x + sign * hipOffset, support.z)
      const pivotSpeed = Math.abs(this.pivot)
      const previous = this.phase
      const rhythm = Math.max(this.headStart ? 3.65 : 2.11, speed / (halfStride * 2), pivotSpeed / 0.81)
      const along = speed > 0.015 ? (support.z * dz + (support.x + sign * hipOffset) * dx) / (speed * dt) : 0
      const timeLeft = Math.max(0.012, (halfStride + 0.006 + along) / Math.max(speed, 0.001))
      const rate = Math.max(rhythm, (1 - this.phase) / timeLeft)
      // Reversing into a side step can put the old support foot behind
      // the reach limit. Keep a real swing interval even in that case.
      const requested = Math.max(this.phase + dt * rate, along < -0.195 ? (reach - 0.365) * 3 + 1 : 0)
      this.phase = Math.min(1, this.phase + dt * 7.1, requested)
      const t = this.phase
      const u = clamp((t - 0.015) / 0.985, 0, 1)
      // Forecast touchdown from current velocity and filtered heading
      // rate. Leave enough room for the passing greave.
      const remain = Math.max(0, (1 - u) / rate - dt * 0.57)
      const future = clamp(-this.pivot * remain, -0.57, 0.57)
      const w = clamp(this.pace / 0.98, 0, 1)
      const xOffset = sign * (0.158 - 0.049 * w + 0.014 * Math.min(1, pivotSpeed))
      const zOffset = sign * (1 - w) * 0.032
      const cos = Math.cos(future),
        sin = Math.sin(future)
      const pace = Math.max(0.04, speed)
      const step = Math.min(halfStride, this.pace * 0.242)
      const nextX = clamp((dx / dt / pace) * step, -0.082, 0.082)
      const nextZ = (dz / dt / pace) * step
      const x = cos * (xOffset + nextX) + sin * (zOffset + nextZ) + (dx / dt) * remain
      const z = -sin * (xOffset + nextX) + cos * (zOffset + nextZ) + (dz / dt) * remain
      const a = this.start
      const b = smooth(clamp((u - 0.02) / 0.957, 0, 1))
      // Finish horizontal travel before making contact with the floor.
      if (previous < 0.961) {
        f.x = a.x + (x - a.x) * b
        f.z = a.z + (z - a.z) * b
        f.yaw = wrap(a.yaw + wrap(sign * 0.122 + future - a.yaw) * b)
        const clearance = sign * (f.x - support.x)
        const window = smooth(clamp((0.66 - Math.abs(f.z - support.z)) / 0.44, 0, 1))
        f.x += Math.max(0, 0.193 - clearance) * sign * window * smooth(clamp(u / 0.465, 0, 1))
      }
      const toe = Math.sin(pi * u)
      const dist = Math.hypot(a.x - x, a.z - z)
      this.arc = Math.max(this.arc, 0.046 + Math.min(0.07, dist * 0.058))
      f.lift = this.arc * toe ** 1.35
      f.pitch = 0.18 * Math.sin(2 * pi * u) * toe * Math.min(1, dist / 0.62)
      if (u >= 1) {
        f.lift = f.pitch = 0
        this.active = -1
      }
    }
    const lead = clamp((this.feet[0].z - this.feet[1].z) / (2 * halfStride), -1, 1) * this.stride
    this.front += (lead - this.front) * (1 - Math.exp(-dt * 26))
  }
}
