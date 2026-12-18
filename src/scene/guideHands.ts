import * as T from 'three'
import type { Escort, GuideSuit } from '../core/escort'
import { clamp, wrap, type Pose } from '../core/mall'
import { Assembly, pivot, bone, carbon, graphite, steel, frost, milk, trim, led } from './guideHull'

// Nearby motion is used only to scale a gesture, never to steer the
// wearer's camera or to change the route or its turn indication.
export type Passer = { pos: Pose; yaw: number; velocity: number }
export function gestureRoom(
  p: Pose,
  yaw: number,
  speed: number,
  side: number,
  eye: Pose,
  people: readonly Passer[],
) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw)
  // The envelope follows the swept fingertips in the guide's frame.
  // Sample the relative motion as well, to lower the hand before a
  // crossing rather than on the first frame that overlaps.
  function clearance(q: Pose, vx = 0, vz = 0) {
    const dx = q.x - p.x,
      dz = q.z - p.z
    if (q.floor !== p.floor || dx * dx + dz * dz > 10) return 1
    const across = -side * (c * dx + s * dz),
      ahead = s * dx - c * dz
    const lateral = -side * (c * vx + s * vz),
      forward = s * vx - c * vz - speed
    let space = 1
    for (let j = 0; j <= 2; j++) {
      const x = across + 0.21 * j * lateral,
        z = ahead + 0.21 * j * forward
      const d = Math.hypot(Math.max(0, 0.27 - x, x - 0.99), Math.max(0, -0.31 - z, z - 0.49))
      space = Math.min(space, clamp((d - 0.31) / 0.34, 0, 1))
    }
    return space
  }
  let room = clearance(eye)
  for (const other of people) {
    if (room === 0) break
    if (Math.abs(other.pos.x - p.x) > 3.2 || Math.abs(other.pos.z - p.z) > 3.2) continue
    room = Math.min(
      room,
      clearance(other.pos, Math.sin(other.yaw) * other.velocity, -Math.cos(other.yaw) * other.velocity),
    )
  }
  return room
}

function joint(a: Assembly, y: number, radius: number) {
  a.add(new T.SphereGeometry(radius, 10, 7), 0, y, 0, graphite)
}

// The palm faces inwards at rest. Its long axis and the direction of
// each straight finger are -Y. The thumb sits on the +Z edge of the palm.
function palm(hand: T.Group, side: number, suit: GuideSuit) {
  const a = new Assembly(suit)
  a.ball(0, 0.004, 0, 0.031, 0.027, 0.031, graphite)
  a.box(0, -0.047, 0.002, 0.049, 0.092, 0.094, 0.018, carbon)
  a.box(side * 0.016, -0.046, 0.001, 0.024, 0.078, 0.089, 0.01, milk)
  a.plate(
    side,
    trim,
    [
      [29, -22, -32],
      [29, -38, -36],
      [30, -66, 0],
      [29, -38, 36],
      [29, -22, 32],
      [29, -43, 0],
    ],
    1,
    1,
    0,
  )
  a.disk(0.03 * side, -0.041, 0, 0.018, 0.005, graphite, 'x')
  a.disk(0.034 * side, -0.041, 0, 0.012, 0.003, led, 'x', true)
  // Separated rubber pads and a recessed light make a raised palm
  // distinguishable from the backs of the knuckles in the dark gallery.
  a.box(-side * 0.024, -0.071, 0, 0.01, 0.027, 0.086, 0.005, steel)
  a.box(-side * 0.022, -0.035, -0.028, 0.009, 0.042, 0.024, 0.004, bone)
  a.disk(-side * 0.026, -0.042, 0.003, 0.015, 0.004, trim, 'x')
  a.disk(-side * 0.029, -0.042, 0.003, 0.012, 0.003, carbon, 'x')
  a.disk(-side * 0.031, -0.042, 0.003, 0.007, 0.002, led, 'x', true)
  a.build(hand)
}

// Keep the hinge and its distal plate rigidly batched. There is one
// transform per link, including the opposing thumb.
function link(
  parent: T.Group,
  side: number,
  x: number,
  y: number,
  z: number,
  len: number,
  w: number,
  tip = false,
) {
  const root = pivot(parent, x, y, z)
  const a = new Assembly()
  joint(a, 0, w * 0.51)
  a.box(0, -len * 0.51, 0, w * 0.94, len * 0.82, w, 0.0045, tip ? bone : frost)
  a.box(-side * w * 0.4, -len * 0.52, 0, w * 0.36, len * 0.68, w * 0.79, 0.003, graphite)
  if (tip)
    a.add(
      new T.SphereGeometry(1, 12, 8).scale(w * 0.49, w * 0.43, w * 0.48),
      -side * w * 0.06,
      -len * 0.84,
      0,
      carbon,
    )
  a.build(root)
  return root
}
function finger(hand: T.Group, side: number, i: number) {
  const length = [0.041, 0.045, 0.042, 0.034][i]
  const w = i === 3 ? 0.018 : 0.0205
  const root = link(hand, side, 0, i === 3 ? -0.083 : -0.09, 0.0375 - 0.024 * i, length, w)
  const middle = link(root, side, 0, -length, 0, length * 0.59, w * 0.94)
  const end = link(middle, side, 0, -length * 0.59, 0, length * 0.49, w * 0.91, true)
  return { root, middle, end }
}
function thumb(hand: T.Group, side: number) {
  const root = link(hand, side, -side * 0.018, -0.029, 0.037, 0.045, 0.026)
  const end = link(root, side, 0, -0.045, 0, 0.034, 0.023, true)
  return { root, end }
}

export class GuideHand {
  private readonly digits: ReturnType<typeof finger>[]
  private readonly thumb: ReturnType<typeof thumb>
  private wave = 0
  private wait = 0
  private come = 0
  private point = 0
  private show = 0
  private direction = 1
  private room = 1
  private lastTime?: number

  constructor(
    private hand: T.Group,
    private side: number,
    suit: GuideSuit,
  ) {
    palm(hand, side, suit)
    this.digits = [0, 1, 2, 3].map((i) => finger(hand, side, i))
    this.thumb = thumb(hand, side)
  }
  update(
    bot: Escort,
    upper: T.Group,
    fore: T.Group,
    wing: T.Group,
    stride: number,
    swing: number,
    rest: number,
    dt: number,
    space: number,
  ) {
    const side = this.side
    const t = bot.clock
    const restarting = this.lastTime === undefined || t < this.lastTime
    const elapsed = restarting ? dt : Math.min(t - this.lastTime!, 0.18)
    this.lastTime = t
    const ease = 1 - Math.exp(-elapsed * 10)
    // Lower promptly, reopen gradually. A passer at the edge of reach
    // should not make the wrist repeatedly start and stop.
    this.room = restarting ? space : Math.min(space, this.room + elapsed * 1.8)
    const turn = bot.turnSide !== 0
    const presenting = bot.role === 'show'
    const away = wrap(bot.yaw - bot.pointAt)
    const selected = turn ? -bot.turnSide === side : side * away > 0
    const active = selected && (turn || presenting)
    // Keep one arm assigned through the release, even when the body
    // catches up with a turn before the fingers have relaxed.
    if (active) {
      const target = turn ? clamp(1.27 + side * away * 0.23, 1.35, 1.57) : clamp(side * away, 0.91, 1.37)
      this.direction += (target - this.direction) * ease
    }
    const wave = side < 0 && bot.waving ? clamp(Math.min(t, 2.55 - t) * 2.3, 0, 1) : 0
    // Rate limits keep the wrist from snapping down on the first frame
    // after an arrow disappears. Limit the combined pose during a handoff.
    const approach = (from: number, to: number) =>
      from + clamp((to * this.room - from) * ease, -elapsed * 2.35, elapsed * 2.85)
    this.wave = approach(this.wave, wave)
    this.wait = approach(this.wait, side === bot.handSide ? bot.halt : 0)
    this.come = approach(this.come, side === bot.handSide ? bot.invite : 0)
    this.point = approach(this.point, selected && turn ? bot.gesture : 0)
    this.show = approach(this.show, selected && presenting ? bot.gesture : 0)
    const sum = Math.max(1, this.wave + this.wait + this.come + this.point + this.show)
    const greeting = this.wave / sum,
      wait = this.wait / sum,
      invite = this.come / sum,
      point = this.point / sum,
      show = this.show / sum
    const down = clamp(1 - greeting - wait - invite - show - point, 0, 1)
    const waveBeat = Math.sin(t * 7.1)
    const beckon = 0.5 - 0.5 * Math.cos((t - 1.02) * 9.6)
    const present = Math.sin(t * 2.15)
    // Work in the elbow's bending plane. A signal reaches outside the
    // cape; at rest the elbows give way to the opposite leg.
    const reach =
      (0.1 - side * 0.38 * swing) * down -
      1.04 * greeting -
      1.115 * wait -
      (0.96 + 0.15 * beckon) * invite -
      1.36 * point -
      (0.91 + 0.07 * present) * show
    const sweep =
      (0.025 + 0.038 * rest) * down +
      1.09 * greeting +
      1.8 * wait +
      (2.18 - 0.48 * beckon) * invite +
      this.direction * (point + show)
    const spread =
      (0.128 + 0.037 * rest + 0.105 * Math.abs(swing)) * down +
      0.045 * (greeting + wait + invite) +
      0.08 * (show + point)
    upper.rotation.set(reach, side * sweep, side * spread, 'YXZ')
    const bend =
      (0.29 + 0.16 * stride + 0.035 * rest) * down +
      (1.88 - 0.115 * waveBeat) * greeting +
      1.845 * wait +
      (1.46 + 0.29 * beckon) * invite +
      0.44 * point +
      (0.87 - 0.083 * present) * show
    // The follower sees the back of a raised hand, thumb inwards. Let
    // the forearm roll about its own length and keep the wrist to flexion
    // and deviation so it cannot perform a second axial twist.
    const roll =
      -0.09 * down -
      0.53 * greeting +
      0.19 * wait +
      (0.24 - 0.18 * beckon) * invite -
      0.18 * point +
      1.35 * show
    fore.rotation.set(-bend, side * roll, side * (0.025 * down + 0.21 * waveBeat * greeting), 'XZY')
    const flick = (0.32 * waveBeat + 0.08) * greeting - 0.032 * wait - (0.08 + 0.31 * beckon) * invite
    this.hand.rotation.set(
      -0.05 * down +
        0.04 * rest * down -
        0.16 * greeting -
        0.116 * wait -
        (0.14 + 0.1 * beckon) * invite +
        0.04 * point -
        0.17 * show,
      0,
      side * (flick - 0.03 * down - 0.08 * show),
      'YXZ',
    )
    // The wing is attached to the fixed side of the shoulder bearing.
    const retract = Math.min(1, 1.35 * (wait + invite + point + show + greeting))
    wing.rotation.set(
      0.035 * swing * side,
      side * (0.043 * stride + 0.21 * retract),
      side * (0.022 * rest + 0.06 * (wait + invite + greeting) + 0.035 * (show + point) + 0.34 * retract),
    )

    const open = greeting + wait + invite + show
    for (const [i, { root, middle, end }] of this.digits.entries()) {
      const relaxed = (0.11 + 0.07 * i + 0.036 * rest + 0.022 * swing) * down
      const fold = 0.5 - 0.5 * Math.cos((t - 1.02 - 0.033 * i) * 9.6)
      const curl =
        relaxed +
        0.04 * (greeting + wait) +
        (0.08 + i * 0.055) * show +
        (0.12 + 0.84 * fold) * invite +
        (i === 0 ? 0.02 : 1.15 + 0.035 * i) * point
      const spread = [-0.179, -0.04, 0.082, 0.213][i] * (open - 0.68 * show + 0.18 * down)
      root.rotation.set(spread, 0, -side * curl, 'XZY')
      middle.rotation.z = -side * (curl * 1.13 + 0.18 * down)
      end.rotation.z = -side * (curl * 0.65 + 0.1 * down)
    }
    this.thumb.root.rotation.set(
      -0.45 - 0.63 * open + 0.32 * point,
      side * (0.51 * down + 0.92 * point),
      -side * (0.51 + 0.17 * point),
      'YXZ',
    )
    this.thumb.end.rotation.set(0.36 + 0.53 * point, 0, side * (0.08 * open - 0.36 * down - 0.28 * point))
  }
}
