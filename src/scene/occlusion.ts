import { publicAreas as decks, type Block } from '../core/layout'
import type { Vec } from '../core/mall'

// Only use the solid central woodwork, never glass, low planters, booths
// people can see through, rails or the upper gallery. Inset a second time
// for the full width of a walking shopper, including a bag and a long step.
export function displayScreens(floor: number) {
  return decks[floor].blocks
    .filter((block) => block.type === 'gallery' || block.type === 'kiosk')
    .map((block: Block) => ({
      x: block.x,
      z: block.z,
      c: Math.cos(block.face),
      s: Math.sin(block.face),
      halfW: block.w * 0.5 - 1.84,
      halfD: block.d * 0.5 - 1.84,
    }))
}
export function screened(screens: ReturnType<typeof displayScreens>, eye: Vec, actor: Vec) {
  if ('y' in eye && typeof eye.y === 'number' && eye.y > 2.33) return false
  const dx = actor.x - eye.x,
    dz = actor.z - eye.z
  for (const o of screens) {
    if (o.halfW <= 0 || o.halfD <= 0) continue
    const x = eye.x - o.x,
      z = eye.z - o.z
    const a = x * o.c - z * o.s,
      b = z * o.c + x * o.s
    const u = dx * o.c - dz * o.s,
      v = dz * o.c + dx * o.s
    // Clip the sight segment against both local axes, including rays
    // parallel to the glass and transformed corners on the longer stalls.
    let lo = 0,
      hi = 1
    if (Math.abs(u) < 1e-7) {
      if (Math.abs(a) >= o.halfW) continue
    } else {
      const near = (-o.halfW - a) / u,
        far = (o.halfW - a) / u
      lo = Math.max(lo, Math.min(near, far))
      hi = Math.min(hi, Math.max(near, far))
      if (lo >= hi) continue
    }
    if (Math.abs(v) < 1e-7) {
      if (Math.abs(b) >= o.halfD) continue
    } else {
      const near = (-o.halfD - b) / v,
        far = (o.halfD - b) / v
      lo = Math.max(lo, Math.min(near, far))
      hi = Math.min(hi, Math.max(near, far))
    }
    if (lo < hi) return true
  }
  return false
}
