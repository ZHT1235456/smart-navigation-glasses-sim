import { clamp, levelsOf, wrap } from './mall'
import { LiftVisit, type LiftPort } from './lift'

// One independent rider per shaft. The occupant and the car survive a floor
// rebuild. The hall and the rider use the same door fraction when sharing.
export class LiftPassenger {
  readonly frame: LiftVisit
  depth = -0.55
  side = 3.8
  yaw: number
  walked = 0
  pace = 0
  open = 0
  state: 'approach' | 'enter' | 'ride' | 'exit' | 'leave' = 'approach'
  private remaining = 0
  private direction = 1
  get nextDirection() {
    return levelsOf(this.floor).includes(this.floor + this.direction) ? this.direction : -this.direction
  }
  private shared?: LiftVisit
  constructor(
    readonly port: LiftPort,
    public floor: number,
  ) {
    this.frame = new LiftVisit(port, 1)
    this.yaw = -port.face - Math.PI / 2
    if (port.key === 'liftEast') this.side = 5.2
  }
  get position() {
    return this.frame.position(this.floor, this.depth, this.side)
  }
  get aboard() {
    return this.depth >= 3.25
  }
  private walk(depth: number, side: number, dt: number, face: number) {
    const x = side - this.side,
      z = depth - this.depth,
      d = Math.hypot(x, z)
    const amount = Math.min(d, dt * 1.28)
    this.pace = dt ? amount / dt / 1.28 : 0
    if (d > 0) {
      this.side += (amount * x) / d
      this.depth += (amount * z) / d
      this.walked += amount
    }
    const target = d > 0.09 ? Math.atan2(x, z) - this.port.face : face
    this.yaw += clamp(wrap(target - this.yaw), -dt * 3.7, dt * 3.7)
    return d <= amount
  }
  join(car: LiftVisit, floor: number) {
    if (this.floor !== floor || this.state === 'ride') {
      // The incoming car brings its passenger from the other landing.
      this.floor = floor
      this.depth = 3.35
      this.side = 1.09
      this.open = 0
      this.yaw = Math.PI - this.port.face
    }
    car.open = this.open
    if (car.open > 0) car.wait = 0
    this.shared = car
    this.state = this.depth > 0 ? 'enter' : 'approach'
  }
  step(dt: number, car?: LiftVisit, floor = this.floor) {
    const inward = -this.port.face,
      outward = Math.PI + inward
    if (car) {
      if (this.shared !== car) this.join(car, floor)
      this.floor = floor
      this.open = car.open
      if (car.arrived && this.state === 'enter') this.state = 'exit'
    } else if (this.shared) {
      this.shared = undefined
      if (this.aboard) this.state = 'enter'
    }
    this.pace = 0
    if (this.state === 'approach') {
      if (this.walk(-0.4, 0.73, dt, inward)) this.state = 'enter'
    } else if (this.state === 'enter') {
      if (!car && !this.aboard) this.open = Math.min(1, this.open + dt / 1.25)
      if (this.open === 1 && !this.aboard) {
        const lane = this.depth < 2.45 ? 0.66 : 1.09
        this.walk(3.35, lane, dt, outward)
      } else if (this.aboard) {
        this.walk(3.35, 1.09, dt, outward)
        if (!car) {
          this.open = Math.max(0, this.open - dt / 1.25)
          if (!this.open) {
            this.state = 'ride'
            this.remaining = 5
          }
        }
      } else this.walk(this.depth, this.side, dt, inward)
    } else if (this.state === 'ride') {
      this.remaining -= dt
      if (this.remaining <= 0) {
        if (!levelsOf(this.floor).includes(this.floor + this.direction)) this.direction *= -1
        this.floor += this.direction
        this.state = 'exit'
      }
    } else if (this.state === 'exit') {
      if (!car) this.open = Math.min(1, this.open + dt / 1.25)
      if (this.open === 1) {
        if (this.side > 0.71) this.walk(2.66, 0.66, dt, outward)
        else if (this.walk(-0.5, 0.66, dt, outward)) this.state = 'leave'
      }
    } else {
      if (!car) this.open = Math.max(0, this.open - dt / 1.25)
      if (this.walk(-0.55, 4.8, dt, inward) && !car) this.state = 'approach'
    }
  }
}
