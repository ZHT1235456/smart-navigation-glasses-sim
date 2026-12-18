import * as T from 'three'

// Smooth the root-to-tip direction of UV1 over the actual ribbon. Triangle
// derivatives alone produce visible bands along curved, low-poly locks.
// Compute this once per shared geometry and upload three signed bytes per
// vertex. The shader skins the directions with the same joints as the hair.
export function prepareHair(g: T.BufferGeometry) {
  if (g.hasAttribute('hairDirection')) return
  const index = g.getIndex()
  if (!index) throw Error('Expected indexed shopper geometry')
  const uv = g.getAttribute('uv')
  const guide = g.getAttribute('uv1')
  const position = g.getAttribute('position')
  const field = new Float32Array(position.count * 3)
  const p = new T.Vector3()
  const q = new T.Vector3()
  const r = new T.Vector3()
  for (let k = 0; k < index.count; k += 3) {
    const a = index.getX(k)
    if (Math.floor(uv.getX(a) * 16) !== 1) continue
    const b = index.getX(k + 1),
      c = index.getX(k + 2)
    const u = guide.getX(a),
      v = guide.getY(a)
    const ub = guide.getX(b) - u,
      uc = guide.getX(c) - u
    const det = ub * (guide.getY(c) - v) - uc * (guide.getY(b) - v)
    if (Math.abs(det) < 1e-11) continue
    p.fromBufferAttribute(position, a)
    q.fromBufferAttribute(position, b).sub(p)
    r.fromBufferAttribute(position, c).sub(p)
    r.multiplyScalar(ub).addScaledVector(q, -uc).normalize().multiplyScalar(Math.sign(det))
    for (let j = k; j < k + 3; j++) {
      const i = index.getX(j) * 3
      field[i] += r.x
      field[i + 1] += r.y
      field[i + 2] += r.z
    }
  }
  const bytes = new Int8Array(field.length)
  for (let i = 0; i < position.count; i++) {
    if (Math.floor(uv.getX(i) * 16) !== 1) continue
    p.fromArray(field, i * 3)
    if (p.lengthSq() < 1e-8) p.set(0, -1, 0)
    p.normalize().multiplyScalar(127)
    bytes[i * 3] = Math.round(p.x)
    bytes[i * 3 + 1] = Math.round(p.y)
    bytes[i * 3 + 2] = Math.round(p.z)
  }
  g.setAttribute('hairDirection', new T.BufferAttribute(bytes, 3, true))
}

// Local angles in radians. The underdamped second joint is driven by the
// first, so the ends continue to move briefly when the wearer stops.
class Joint {
  angle = new T.Vector3()
  private speed = new T.Vector3()
  private force = new T.Vector3()
  reset() {
    this.angle.setScalar(0)
    this.speed.setScalar(0)
  }
  advance(dt: number, target: T.Vector3, frequency: number, damping: number) {
    this.force
      .subVectors(target, this.angle)
      .multiplyScalar(frequency * frequency)
      .addScaledVector(this.speed, -2 * damping * frequency)
    this.speed.addScaledVector(this.force, dt)
    this.angle.addScaledVector(this.speed, dt)
  }
}

/** Two damped joints below a fixed scalp. No per-frame mesh changes. */
export class HairMotion {
  readonly base = new Joint()
  readonly tip = new Joint()
  private target = new T.Vector3()
  private lastTime = NaN
  private heading = 0
  private readonly length: number
  private readonly tied: boolean
  private readonly spring: number
  private readonly high: boolean
  private readonly contact = new T.Vector3()
  private readonly bent = new T.Vector3()
  constructor(
    id: number,
    style: number,
    private readonly pack = true,
  ) {
    this.high = id === 11
    this.tied = id === 7 || id === 11
    this.length = this.tied ? (id === 7 ? 0.86 : 1) : id === 15 ? 0.62 : id === 5 ? 0.5 : 0.32
    this.spring = (this.tied ? 13.7 : this.length < 0.4 ? 22 : 16.6) + style * 0.93
  }
  reset() {
    this.lastTime = NaN
    this.base.reset()
    this.tip.reset()
  }
  advance(time: number, heading: number, cycle: number, walking: number, turn: number) {
    const elapsed = time - this.lastTime
    if (elapsed === 0) return
    const delta = heading - this.heading
    this.heading = heading
    this.lastTime = time
    // Re-entering the frustum or scrubbing a replay should not kick the
    // hair sideways. Heading wraps at +/-pi, including on a curved path.
    if (!(elapsed > 0 && elapsed <= 0.2)) {
      this.base.reset()
      this.tip.reset()
      return
    }
    const spin = Math.tanh(Math.atan2(Math.sin(delta), Math.cos(delta)) / (elapsed * 2.25))
    const step = Math.sin(cycle + 0.76)
    this.target
      .set(
        0.036 * Math.cos(2 * cycle - 0.98) * walking + 0.016 * spin * spin,
        -0.115 * spin + 0.024 * walking * step,
        0.081 * step * walking + 0.101 * spin - 0.031 * turn,
      )
      .multiplyScalar(this.length)
    const steps = Math.ceil(elapsed * 120 - 1e-7) || 1
    const dt = elapsed / steps
    for (let i = 0; i < steps; i++) {
      this.base.advance(dt, this.target, this.spring, 0.72)
      this.tip.advance(dt, this.base.angle, this.spring * 0.749, this.tied ? 0.55 : 0.71)
    }
  }
  private blocked(base: T.Bone, tip: T.Bone) {
    // Cross sections measured along the ponytail in the bind pose. Bring
    // them into torso space, independent of body scale and world heading.
    const head = base.parent!
    const p = this.contact
    for (let i = 0; i < (this.high ? 4 : 2); i++) {
      if (this.high) p.set(0.016 - 0.004 * i, 1.394 + 0.038 * i, -0.2 + 0.014 * i)
      else p.set(-0.009 + 0.012 * i, 1.375 + 0.051 * i, -0.162 + 0.01 * i)
      p.y -= 1.495
      p.z -= 0.028
      p.sub(base.position).sub(tip.position)
      this.bent.copy(p).applyQuaternion(tip.quaternion)
      p.lerp(this.bent, this.high ? 1 - i * 0.314 : 1 - i * 0.27).add(tip.position)
      p.applyQuaternion(base.quaternion).add(base.position).applyQuaternion(head.quaternion)
      p.y += 1.495
      p.z += 0.028
      // Padded ellipses approximate the shoulders, pack and top handle.
      // All the dimensions here include the radius of the hair bundle.
      const shoulder = p.x / 0.223
      const body = 0.155 * Math.sqrt(Math.max(0, 1 - shoulder * shoulder))
      if (-p.z < body && p.y < 1.471) return true
      if (this.high && this.pack && p.y < 1.49) {
        const lateral = Math.abs(p.x) / 0.154
        const top = Math.max(0, (p.y - 1.35) / 0.134)
        const room = 1 - lateral ** 2.7 - top * top
        if (room > 0 && -p.z < 0.148 + 0.101 * Math.pow(room, 0.43)) return true
      }
    }
    return false
  }
  apply(base: T.Bone, tip: T.Bone, pitch: number, yaw: number, roll: number) {
    // Gravity is evaluated against the final pose, including a phone or
    // seated conversation. Keep the root of the ponytail inside its tie.
    const gravity = Math.max(-0.34, Math.min(0.52, pitch)) * this.length
    const twist = Math.max(-0.8, Math.min(0.8, yaw))
    const a = this.base.angle,
      b = this.tip.angle
    base.rotation.set(
      a.x - 0.72 * gravity,
      a.y - (this.tied ? 0.18 : 0.27) * this.length * twist,
      a.z - this.length * roll * 0.67,
      'YXZ',
    )
    tip.rotation.set(
      b.x * 0.69 - gravity * 0.31,
      b.y * 0.71 - 0.115 * this.length * twist,
      b.z * 0.93 - this.length * roll * 0.37,
      'YXZ',
    )
    if (this.tied && this.blocked(base, tip)) {
      // Smallest pitch that frees both sections. No permanent lift on the
      // actors that carry no pack. Ten halvings mean < 0.25 mm at the end.
      let low = base.rotation.x,
        high = low + 0.68
      for (let i = 0; i < 10; i++) {
        const mid = (low + high) * 0.5
        base.rotation.x = mid
        if (this.blocked(base, tip)) low = mid
        else high = mid
      }
      base.rotation.x = high
    }
  }
}
