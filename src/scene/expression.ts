import { clamp } from '../core/mall'

// Distances here are in millimetres on the eye surface. The same small
// gaze offset is applied to both irises. A blink closes the upper and
// lower lids on the same curve, with a shorter closing than opening phase.
const ramp = (t: number) => {
  const v = clamp(t, 0, 1)
  return v * v * (3 - 2 * v)
}

function closeLids(t: number, factor: number) {
  t /= factor
  if (t < 0 || t > 0.223) return 0
  if (t < 0.073) return ramp(t / 0.073)
  return 1 - ramp((t - 0.094) / 0.129)
}

export function blinkAt(time: number, period: number, bias: number) {
  const cycle = period * 4
  const now = (time + cycle + 0.633 + bias * 0.47) % cycle
  const segment = Math.floor(now / period)
  const start = period * (segment + 0.19 * Math.sin(3.62 * segment + bias * 2.77) + 0.24)
  const elapsed = now - start
  const duration = 0.97 + 0.112 * bias
  const extra = segment === 1 && bias < -0.38
  return closeLids(elapsed, duration) + (extra ? 0.87 * closeLids(elapsed - 0.367, duration) : 0)
}

// People rest their gaze between quick shifts rather than continuously
// panning their pupils. Changing stride or simulation speed doesn't reset it.
export function restGaze(time: number, bias: number) {
  const u = time / (1.96 + 0.47 * bias)
  const tick = Math.floor(u)
  const t = ramp((u - tick) * 15.2)
  const phase = 2.6 * tick + bias * 11.3
  const x = Math.sin(phase) * (1 - t) + Math.sin(phase + 2.6) * t
  const y = Math.cos(phase * 1.87) * (1 - t) + Math.cos((phase + 2.6) * 1.87) * t
  return { x, y }
}

export function focusOffset(horizontal: number, vertical: number) {
  return {
    x: 2.93 * Math.tanh(horizontal * 4.16),
    y: 1.68 * Math.tanh(vertical * 6.84),
  }
}

// A short look aside followed by renewed contact. The eyes lead the head,
// with a quiet interval between gestures. Offset is a per-person time and
// bias is constant for a shopper. No random state depends on frame rate.
export function responseAt(time: number, bias: number) {
  const period = 4.07 + 0.71 * bias
  const cycle = time / period
  const beat = Math.floor(cycle)
  const phase = beat * 2.41 + 6.37 * bias
  const side = Math.sin(phase)
  const u = time - beat * period
  const start = period * (0.28 + 0.112 * Math.sin(phase * 1.7))
  const hold = 0.59 + 0.174 * Math.cos(phase * 2.09)
  const away = ramp((u - start) / 0.127) * ramp((start + hold - u) / 0.174)
  const turn = ramp((u - start - 0.082) / 0.299) * ramp((start + hold + 0.31 - u) / 0.42)
  const yes = u - start - hold
  const strength = 0.72 + 0.28 * Math.sin(phase * 1.13)
  const nod =
    strength *
    (ramp((yes + 0.14) / 0.287) * ramp((0.479 - yes) / 0.336) -
      0.29 * ramp((yes - 0.423) / 0.165) * ramp((0.958 - yes) / 0.37))
  const acknowledge = ramp((yes + 0.43) / 0.279) * ramp((0.352 - yes) / 0.503)
  return { away, side, turn, nod, acknowledge }
}
