import { clamp } from '../core/mall'

// Distances are measured in metres in the model's local frame. The leg
// lengths, heel and toe pivots match the bind pose in art/build_shoppers.py.
export const CYCLE = 1.235
export const SUPPORT = 0.61
const tau = 2 * Math.PI
const hipOffset = 0.094
const segment = 0.42
const sole = 0.097
const ankle = 0.102
const ease = (t: number) => {
  const s = clamp(t, 0, 1)
  return s * s * (3 - 2 * s)
}

// Bend both joints while the shoe stays fixed on the ground. The front
// edge of the cushion and the body scale set the hip height, not the legs.
export function seatedLeg(sit: number, size: number, style: number, side: number) {
  const h = (0.46 - 0.026) / size + 0.092
  const hipY = 0.935 * (1 - sit) + h * sit
  const footZ = 0.39 + side * 0.049 * style
  const reach = footZ * sit
  const lateral = (0.014 + 0.025 * style) * side * sit
  const drop = Math.hypot(hipY - ankle, lateral)
  const half = Math.acos(clamp(Math.hypot(drop, reach) / (segment * 2), 0, 1))
  return {
    hipY,
    footZ,
    thigh: -Math.atan2(reach, drop) - half,
    knee: half * 2,
    lateral: Math.atan2(lateral, hipY - ankle),
  }
}

export function strideFor(speed: number, size: number, seed: number) {
  const variety = (seed % 127) / 126 - 0.5
  return clamp(1.205 + 0.44 * (speed / size - 1.14) + variety * 0.12, 1.025, 1.388)
}

function footprint(t: number, side: number, strength: number, length: number, style: number) {
  // Heel roll, flat stance, toe-off and controlled recovery. Shift the ankle
  // *around* the planted point. Merely rotating the foot makes it slide.
  const heel = -0.186 - 0.028 * style
  const toe = 0.557 + 0.049 * style
  const roll =
    t < 0.38
      ? heel * (1 - ease(t / 0.119))
      : toe * ease((t - 0.38) / 0.263) + (heel - toe) * ease((t - 0.643) / 0.31)
  const pitch = roll * strength
  const pivot = pitch > 0 ? 0.198 : -0.08
  const angle = (0.056 + style * 0.025) * side
  const u = clamp((t - SUPPORT) / (1 - SUPPORT), 0, 1)
  const swing = Math.sin(u * Math.PI)
  const clearance = strength * (0.035 + style * 0.006) * swing ** 2 * (1 + 0.36 * Math.cos(tau * u))
  const forward = (0.239 - t + ease(u)) * length * strength
  const shift = pivot * (1 - Math.cos(pitch)) + sole * Math.sin(pitch)
  const lift = pivot * Math.sin(pitch) - sole * (1 - Math.cos(pitch)) + clearance
  const lane = side * (hipOffset - (0.036 - 0.01 * swing ** 2 - style * 0.004) * strength)
  return {
    x: lane + shift * Math.sin(angle),
    y: ankle + lift,
    z: forward + shift * Math.cos(angle),
    pitch,
    angle,
    pivot,
    clearance,
  }
}

// Smoothly cap the vertical excursion before a knee reaches full extension.
// This keeps the hip speed continuous when the supporting leg changes.
function lower(a: number, b: number) {
  const band = 0.011
  return Math.min(a, b) - band * 0.25 * Math.max(0, 1 - Math.abs(a - b) / band) ** 2
}

export function gait(phase: number, motion: number, stride = CYCLE, style = 0) {
  const t = phase - Math.floor(phase)
  const a = t * tau
  const strength = clamp(motion, 0, 1)
  const travel = Math.sin(a - 0.292) * strength
  const sway = -(0.024 + style * 0.004) * travel
  const roll = -0.028 * travel
  const yaw = strength * (0.064 + style * 0.008) * Math.cos(a - 0.088)

  const target = (phase: number, side: number) => {
    const foot = footprint(phase, side, strength, stride, style)
    const local = side * hipOffset * Math.cos(roll)
    const dx = foot.x - sway - local * Math.cos(yaw)
    const dz = foot.z + local * Math.sin(yaw)
    const dy = side * hipOffset * Math.sin(roll)
    const limit = foot.y - dy + Math.sqrt(Math.max(0, 0.836 ** 2 - dx ** 2 - dz ** 2))
    return { foot, dx, dz, dy, limit }
  }
  const r = target(t, -1)
  const l = target((t + 0.5) % 1, 1)
  const wave = 0.914 - (0.013 + style * 0.002) * Math.cos(2 * a - 0.49)
  const height = lower(0.936 + strength * (wave - 0.936), lower(r.limit, l.limit))
  const solve = ({ foot, dx, dy, dz }: ReturnType<typeof target>) => {
    const vertical = height + dy - foot.y
    const lateral = Math.atan2(dx, vertical)
    const h = Math.hypot(vertical, dx)
    const half = Math.acos(clamp(Math.hypot(dz, h) / (2 * segment), -1, 1))
    const thigh = -Math.atan2(dz, h) - half
    return { thigh, knee: 2 * half, ankle: foot.pitch - thigh - 2 * half, lateral, foot }
  }
  return { height, yaw, roll, sway, right: solve(r), left: solve(l) }
}
export type Stride = ReturnType<typeof gait>
