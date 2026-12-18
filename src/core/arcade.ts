import { clamp, dist, heading, byId, type Place, type Vec, type Pose } from './mall'
import { transform, decks } from './layout'
import { visible } from './geometry'
import { Random } from './localization'

export type GameType = 'claw' | 'match'
export interface Machine {
  kind: GameType
  door: Place
  center: Pose
  eye: Pose
  space: Vec
  yaw: number
  face: number
}
export const arcades: Machine[][] = decks.map((d, floor) =>
  d.blocks.flatMap((b) => {
    if (b.type !== 'claw' && b.type !== 'match') return []
    const door = byId.get(floor + '-' + b.type)!
    const center = { floor, x: b.x, z: b.z }
    const eye = { floor, ...transform(b, b.face, 0, 2.54) }
    const space = transform(b, b.face, 0, 1.65)
    return [{ kind: b.type, door, center, eye, space, yaw: heading(eye, b), face: b.face }]
  }),
)
export function nearMachine(p: Pose) {
  return (arcades[p.floor] ?? [])
    .filter((m) => dist(p, m.door) < 1.86 && visible(p, m.eye))
    .sort((a, b) => dist(a.door, p) - dist(b.door, p))[0]
}
export const dolls = ['月芽兔', '蜜柑猫', '糯米熊', '小蓝鲸', '蛋黄啾', '莓果狐'] as const
export type PlayCue = 'flip' | 'match' | 'miss' | 'drop' | 'catch' | 'win' | 'move' | 'start'
export interface Toy extends Vec {
  kind: number
  won: boolean
}
export interface Tile {
  kind: number
  found: boolean
  face: number
}
export const ease = (x: number) => {
  const t = clamp(x, 0, 1)
  return t * t * (3 - 2 * t)
}
export const blend = (a: number, b: number, t: number) => a + (b - a) * ease(t)
export const bin = { x: -0.755, z: 0.347 }
export function tiles(seed: number) {
  const r = new Random(seed)
  const ids = dolls.flatMap((_, i) => [i, i])
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(r.next() * (i + 1))
    ;[ids[i], ids[j]] = [ids[j], ids[i]]
  }
  return ids.map((kind) => ({ kind, found: false, face: 0 }))
}
export function toyShelf(seed: number): Toy[] {
  const r = new Random(seed)
  const order = tiles(seed * 13 + 831)
  return order.slice(0, 10).map(({ kind }, i) => {
    const row = i < 4 ? 0 : i < 7 ? 1 : 2
    const column = i - [0, 4, 7][row]
    const x = column * 0.433 + [-0.65, -0.47, -0.36][row]
    return {
      x: x + (r.next() - 0.5) * 0.073,
      z: (row - 1) * 0.393 + (r.next() - 0.5) * 0.055,
      won: false,
      kind,
    }
  })
}
export type Phase = 'aim' | 'lower' | 'grip' | 'lift' | 'deliver' | 'release' | 'reset' | 'ended'
const timings = { lower: 0.9, grip: 0.45, lift: 0.88, deliver: 1.1, release: 0.66, reset: 0.75 }
export interface GrabPose extends Vec {
  y: number
  closed: number
  held: number
  toy: Vec & { y: number; tilt: number }
}
const HOME = 1.913
const LOW = 1.205
const PAD = 0.847
/** A skill game. A grab is decided once, at the end of the downward
 * stroke, from the footprint and reach. No random win or loss roll. */
export class ArcadeRound {
  phase: Phase = 'aim'
  elapsed = 0
  clock = 0
  target: Vec = { x: 0, z: 0 }
  cursor = 0
  hover = -1
  moves = 0
  caught = -1
  private reach?: Toy
  prize: number[] = []
  /** Index of a story mark picked up during this round. */
  earned?: number
  cards: Tile[]
  toys: Toy[]
  faceUp: number[] = []
  mismatch = 0
  combo = 0
  bestCombo = 0
  held = new Set<string>()
  onCue: (event: PlayCue) => void = () => {}
  onPrize: (kind: number) => void = () => {}
  onFinish: () => void = () => {}
  constructor(
    readonly machine: Machine,
    readonly seed: number,
  ) {
    this.cards = tiles(seed)
    this.toys = toyShelf(seed)
  }
  get done() {
    return this.phase === 'ended'
  }
  get hits() {
    return this.machine.kind === 'claw' ? this.prize.length : this.cards.filter((t) => t.found).length / 2
  }
  get score() {
    if (this.machine.kind === 'claw') return 100 * this.hits + this.bestCombo * 25
    return Math.max(
      0,
      this.hits * 100 + this.bestCombo * 25 - Math.max(0, this.moves - 6) * 5 - Math.floor(this.clock),
    )
  }
  get aligned() {
    let distance = 0.153,
      at = -1
    this.toys.forEach((p, i) => {
      const d = dist(p, this.target)
      if (!p.won && d < distance) {
        distance = d
        at = i
      }
    })
    return at
  }

  setAim(x: number, z: number) {
    if (this.phase !== 'aim' || this.machine.kind !== 'claw') return
    this.target = { x: clamp(x, -0.812, 0.812), z: clamp(z, -0.492, 0.502) }
  }
  moveCursor(dx: number, dy: number) {
    if (this.done) return
    this.cursor = ((Math.floor(this.cursor / 4) + dy + 3) % 3) * 4 + (((this.cursor % 4) + dx + 4) % 4)
    this.onCue('move')
  }
  act(index = this.cursor) {
    if (this.phase !== 'aim') return
    if (this.machine.kind === 'claw') {
      this.moves++
      this.held.clear()
      this.change('lower')
      this.onCue('drop')
      return
    }
    const tile = this.cards[index]
    if (!tile || tile.found || this.faceUp.includes(index) || this.mismatch > 0) return
    this.cursor = index
    this.faceUp.push(index)
    this.onCue('flip')
    if (this.faceUp.length === 2) {
      this.moves++
      this.mismatch = 0.792
    }
  }
  private change(next: Phase) {
    this.phase = next
    this.elapsed = 0
    if (next === 'ended') {
      this.held.clear()
      this.onCue('win')
      this.onFinish()
    }
  }
  private next() {
    switch (this.phase) {
      case 'lower':
        this.caught = this.aligned
        this.reach = this.toys[this.caught]
        this.change('grip')
        break
      case 'grip':
        this.change('lift')
        this.onCue(this.reach ? 'catch' : 'miss')
        break
      case 'lift':
        if (!this.reach) this.combo = 0
        this.change(this.reach ? 'deliver' : 'reset')
        break
      case 'deliver':
        this.change('release')
        break
      case 'release':
        if (this.reach) {
          this.reach.won = true
          this.prize.push(this.reach.kind)
          this.onPrize(this.reach.kind)
          this.bestCombo = Math.max(this.bestCombo, ++this.combo)
          this.onCue('match')
        }
        this.change('reset')
        break
      case 'reset':
        this.target = { x: 0, z: 0 }
        this.reach = undefined
        this.caught = -1
        this.change(this.moves >= 5 ? 'ended' : 'aim')
    }
  }
  tick(dt: number) {
    if (this.done || dt <= 0) return
    this.clock += dt
    if (this.machine.kind === 'match') {
      this.cards.forEach((tile, i) => {
        tile.face = clamp(tile.face + (tile.found || this.faceUp.includes(i) ? 1 : -1) * dt * 4.6, 0, 1)
      })
      if (this.mismatch > 0) {
        this.mismatch = Math.max(0, this.mismatch - dt)
        if (this.mismatch === 0) {
          const [a, b] = this.faceUp.map((i) => this.cards[i])
          this.faceUp = []
          if (a.kind === b.kind) {
            a.found = b.found = true
            this.bestCombo = Math.max(this.bestCombo, ++this.combo)
            this.onCue('match')
            if (this.hits === 6) this.change('ended')
          } else {
            this.combo = 0
            this.onCue('miss')
          }
        }
      }
      return
    }
    if (this.phase === 'aim') {
      const dx = Number(this.held.has('right')) - Number(this.held.has('left'))
      const dz = Number(this.held.has('down')) - Number(this.held.has('up'))
      const speed = dt * (this.held.has('slow') ? 0.22 : 0.584)
      if (dx || dz) this.setAim(this.target.x + speed * dx, this.target.z + speed * dz)
      return
    }
    while (dt > 0 && this.phase !== 'ended' && (this.phase as Phase) !== 'aim') {
      const left = timings[this.phase] - this.elapsed
      if (dt < left) {
        this.elapsed += dt
        break
      }
      dt -= left
      this.next()
    }
  }

  pose(): GrabPose {
    const stage = this.phase
    const u = stage === 'aim' || stage === 'ended' ? 0 : this.elapsed / timings[stage]
    const reach = this.reach
    let { x, z } = this.target
    let y = HOME,
      closed = 0
    const toy = { x: reach?.x ?? x, z: reach?.z ?? z, y: PAD, tilt: 0 }
    if (stage === 'lower') y = blend(HOME, LOW, u)
    if (stage === 'grip') {
      y = LOW
      closed = ease(u)
    }
    if (stage === 'lift') {
      y = blend(LOW, HOME, u)
      closed = 1
    }
    if (stage === 'deliver') {
      x = blend(x, bin.x, u)
      z = blend(z, bin.z, u)
      closed = 1
      toy.tilt = -0.227 * Math.sin(Math.PI * 2 * u)
    }
    if (stage === 'release') {
      x = bin.x
      z = bin.z
      closed = 1 - ease(u / 0.26)
    }
    if (stage === 'reset') {
      x = blend(reach ? bin.x : x, 0, u)
      z = blend(reach ? bin.z : z, 0, u)
    }
    if (reach && stage !== 'reset') {
      const caught = stage === 'grip' ? closed : 1
      toy.x = blend(toy.x, x, caught)
      toy.z = blend(toy.z, z, caught)
      toy.y = PAD + (y - LOW)
      if (stage === 'release') {
        const t = Math.max(0, this.elapsed - 0.105)
        toy.y = Math.max(0.226, toy.y - 4.9 * t * t)
        toy.z += t * 0.28
        toy.tilt = t * 1.38
      }
    }
    return { x, y, z, closed, held: this.caught, toy }
  }
}
