import { clamp, dist, allFloors as floors, heading, point, type Pose, type Vec } from './mall'
import { visible, project } from './geometry'

export type Noise = 'low' | 'normal' | 'high'
export const scales: Record<Noise, number> = { low: 0.45, normal: 1, high: 2.5 }
export type Observation = { id: string; offset: Vec; sigma: number }
export type Step = { length: number; angle: number; sigma: number; fix?: Observation }

// Reproducible, common random numbers for comparisons of estimators.
export class Random {
  constructor(public seed: number) {}
  next() {
    this.seed = (Math.imul(1664525, this.seed) + 1013904223) >>> 0
    return (this.seed + 0.5) / 4294967296
  }
  normal() {
    return Math.sqrt(-2 * Math.log(this.next())) * Math.cos(2 * Math.PI * this.next())
  }
}

// Simulator boundary. Only this component has access to ground-truth motion.
// An observation models a recognised landmark and relative translation in map axes.
export class Sensor {
  random: Random
  private bias = 0
  private sinceFix = 0
  private strideError: number
  constructor(seed = 20261216) {
    this.random = new Random(seed)
    this.strideError = 0.017 + 0.006 * this.random.normal()
  }
  step(from: Pose, to: Pose, noise: Noise): Step {
    const n = scales[noise],
      length = dist(from, to)
    this.bias = 0.993 * this.bias + 0.004 * this.random.normal()
    const theta = heading(from, to) + n * (this.bias + 0.029 + 0.026 * this.random.normal())
    const measured = length * Math.max(0.6, 1 + n * (this.strideError + 0.02 * this.random.normal()))
    const s: Step = { length: measured, angle: theta, sigma: n * (0.02 + 0.095 * length) }
    this.sinceFix += length
    if (this.sinceFix >= 2.4) {
      this.sinceFix = 0
      const target = floors[to.floor]
        .filter((p) => dist(to, p) < 11.5 && visible(to, p, 0.03))
        .sort((a, b) => dist(to, a) - dist(to, b))[0]
      const miss = this.random.next(),
        nx = this.random.normal(),
        nz = this.random.normal()
      if (target && miss > 0.08 * n) {
        const sigma = (0.125 + 0.01 * dist(to, target)) * Math.sqrt(n)
        s.fix = {
          id: target.id,
          sigma,
          offset: { x: target.x - to.x + nx * sigma, z: target.z - to.z + nz * sigma },
        }
      }
    }
    return s
  }
}

// Four-state error model [x, z, heading bias, fractional stride bias].
// Matrices are row-major. Measurement noise is in metres per map axis.
function initialCovariance() {
  const p = new Float64Array(16)
  p[0] = p[5] = 0.012
  p[10] = 0.095 ** 2
  p[15] = 0.055 ** 2
  return p
}
export class Tracker {
  raw: Pose
  private state: Pose
  private constrained: Pose
  private cov = initialCovariance()
  private temp = new Float64Array(16)
  private updateMatrix = new Float64Array(16)
  private gain = new Float64Array(8)
  private angleBias = 0
  private scaleBias = 0
  fixes = 0
  visualFixes = 0
  get syntheticFixes() {
    return this.fixes - this.visualFixes
  }
  rejected = 0
  lastAnchor = ''
  steps = 0
  get variance() {
    return (this.cov[0] + this.cov[5]) * 0.5
  }
  get estimate() {
    return this.constrained
  }
  set estimate(p: Pose) {
    this.state = point(p)
    this.constrained = project(p)
  }
  constructor(start: Pose) {
    this.raw = point(start)
    this.state = point(start)
    this.constrained = project(start)
  }
  private propagate(f: Float64Array) {
    const p = this.cov,
      t = this.temp
    for (let i = 0; i < 16; i++) {
      const r = i & 12,
        c = i & 3
      t[i] = f[r] * p[c] + f[r + 1] * p[c + 4] + f[r + 2] * p[c + 8] + f[r + 3] * p[c + 12]
    }
    for (let i = 0; i < 16; i++) {
      const r = i & 12,
        c = (i & 3) * 4
      p[i] = t[r] * f[c] + t[r + 1] * f[c + 1] + t[r + 2] * f[c + 2] + t[r + 3] * f[c + 3]
    }
  }

  update(step: Step, anchors = true) {
    const { angle, length, sigma } = step
    if (!Number.isFinite(angle + length + sigma) || length < 0 || sigma < 0) return
    this.raw.x += Math.sin(angle) * length
    this.raw.z -= Math.cos(angle) * length
    const scale = 1 + this.scaleBias
    const dx = (Math.sin(angle - this.angleBias) * length) / scale
    const dz = (-Math.cos(angle - this.angleBias) * length) / scale
    // Do not feed the projection back into the filter. A walker beside a
    // wall would lose all motion normal to it, including after rounding it.
    this.state.x += dx
    this.state.z += dz
    this.constrained = project(this.state)
    this.steps++
    const f = this.updateMatrix
    f.fill(0)
    f[0] = f[5] = f[10] = f[15] = 1
    f[2] = dz
    f[3] = -dx / scale
    f[6] = -dx
    f[7] = -dz / scale
    this.propagate(f)
    const q = sigma * sigma
    this.cov[0] += 0.29 * q
    this.cov[5] += 0.29 * q
    this.cov[10] += 0.0029 * q
    this.cov[15] += 0.000055 * q
    if (anchors && step.fix) this.correct(step.fix)
  }
  correct(observation: Observation, source: 'simulated' | 'image' = 'simulated') {
    const anchor = floors[this.estimate.floor].find((p) => p.id === observation.id)
    if (
      !anchor ||
      !(observation.sigma > 0) ||
      !Number.isFinite(observation.sigma + observation.offset.x + observation.offset.z)
    ) {
      this.rejected++
      return false
    }
    const z = { x: anchor.x - observation.offset.x, z: anchor.z - observation.offset.z, floor: anchor.floor }
    const x = z.x - this.state.x,
      y = z.z - this.state.z
    const p = this.cov,
      r = observation.sigma ** 2
    const a = p[0] + r,
      b = (p[1] + p[4]) * 0.5,
      c = p[5] + r,
      det = a * c - b * b
    const nis = (c * x * x - 2 * b * x * y + a * y * y) / det
    if (!(det > 0) || !Number.isFinite(nis) || nis > 9.21 || !visible(this.estimate, project(z), 0.05)) {
      this.rejected++
      return false
    }
    const k = this.gain,
      ik = this.updateMatrix
    ik.fill(0)
    for (let i = 0; i < 4; i++) {
      k[i * 2] = (p[i * 4] * c - p[i * 4 + 1] * b) / det
      k[i * 2 + 1] = (p[i * 4 + 1] * a - p[i * 4] * b) / det
      ik[i * 5] = 1
      ik[i * 4] -= k[i * 2]
      ik[i * 4 + 1] -= k[i * 2 + 1]
    }
    this.state.x += k[0] * x + k[1] * y
    this.state.z += k[2] * x + k[3] * y
    this.angleBias = clamp(this.angleBias + k[4] * x + k[5] * y, -0.48, 0.48)
    this.scaleBias = clamp(this.scaleBias + k[6] * x + k[7] * y, -0.28, 0.28)
    this.constrained = project(this.state)
    // Joseph form keeps covariance positive semidefinite after frequent fixes.
    this.propagate(ik)
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++) {
        p[i * 4 + j] += r * (k[i * 2] * k[j * 2] + k[i * 2 + 1] * k[j * 2 + 1])
      }
    this.lastAnchor = anchor.name
    this.fixes++
    if (source === 'image') this.visualFixes++
    return true
  }
  transfer(exit: Pose) {
    this.raw.floor = exit.floor
    this.estimate = point(exit)
    const p = initialCovariance()
    for (const i of [10, 11, 14, 15]) p[i] = this.cov[i]
    this.cov = p
    this.lastAnchor = '换层出口'
  }
}

export type Sample = [
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
]
export const sample = (time: number, truth: Pose, t: Tracker): Sample =>
  [
    time,
    truth.floor,
    truth.x,
    truth.z,
    t.raw.x,
    t.raw.z,
    t.estimate.x,
    t.estimate.z,
    dist(truth, t.raw),
    dist(truth, t.estimate),
    t.fixes,
    t.syntheticFixes,
    t.visualFixes,
    t.rejected,
  ].map((x) => Number(x.toFixed(4))) as Sample
export function metrics(rows: Sample[], key: 8 | 9) {
  const e = rows.map((r) => r[key]).sort((a, b) => a - b)
  return {
    rmse: Math.sqrt(e.reduce((sum, x) => sum + x * x, 0) / Math.max(e.length, 1)),
    p95: e[Math.max(0, Math.ceil(0.95 * e.length) - 1)] ?? 0,
    max: e.at(-1) ?? 0,
  }
}
