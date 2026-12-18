import { clamp, levelsOf, type Pose, type Vec } from './mall'

// The hall pose remains on the navigation mesh. Inside the shaft the wearer
// walks in a bounded local frame, with positive depth pointing into the car.
export type LiftPort = Vec & { key: string; face: number; name: string }
export class LiftVisit {
  wait = 2.8
  open = 0
  hold = 14
  closing = false
  depth = 0
  side = 0
  crossing = false
  arrived = false
  readonly dx: number
  readonly dz: number
  constructor(
    readonly port: LiftPort,
    readonly direction: number,
  ) {
    this.dx = -Math.sin(port.face)
    this.dz = -Math.cos(port.face)
  }
  get inside() {
    return this.crossing && this.depth >= 2.6
  }
  get ready() {
    return this.open === 1 && !this.closing
  }
  position(floor: number, depth = this.depth, side = this.side): Pose {
    return {
      floor,
      x: this.port.x + depth * this.dx - side * this.dz,
      z: this.port.z + depth * this.dz + side * this.dx,
    }
  }
  update(dt: number, at: Pose) {
    if (this.wait > 0) this.wait = Math.max(0, this.wait - dt)
    else if (this.closing) this.open = Math.max(0, this.open - dt / 1.25)
    else if (this.open < 1) this.open = Math.min(1, this.open + dt / 1.25)
    else if (!this.crossing) {
      const x = at.x - this.port.x,
        z = at.z - this.port.z
      if (x * this.dx + z * this.dz > 0.95 && Math.abs(-x * this.dz + z * this.dx) < 1.12)
        this.hold = Math.max(this.hold, 2)
      else this.hold -= dt
      if (this.hold <= 0) this.closing = true
    }
    return this.closing && this.open === 0
  }
  step(at: Pose, x: number, z: number) {
    if (!this.ready) return false
    const forward = x * this.dx + z * this.dz,
      lateral = -x * this.dz + z * this.dx
    if (!this.crossing) {
      const a = at.x - this.port.x,
        b = at.z - this.port.z
      const depth = a * this.dx + b * this.dz,
        side = -a * this.dz + b * this.dx
      if (forward <= 0 || depth + forward < 1.25 || Math.abs(side + lateral) > 0.77) return false
      this.depth = depth
      this.side = side
      this.crossing = true
    }
    const next = this.depth + forward
    const outer = next < 2.42 || this.depth < 2.42
    const limit = outer && Math.abs(this.side) <= 0.77 ? 0.77 : 1.28
    this.side = clamp(this.side + lateral, -limit, limit)
    this.depth = clamp(next, Math.abs(this.side) > 0.77 ? 2.42 : 0, 3.56)
    return true
  }
  canSelect(from: number, to: number) {
    return this.ready && this.inside && to !== from && levelsOf(from).includes(to)
  }
}
