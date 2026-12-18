import { GuideSteps, ankle, femur, tibia, hipOffset, size, span } from './guideSteps'
import { Cape } from './guideCape'
import * as T from 'three'
import { clamp, dist, wrap, type Pose } from '../core/mall'
import type { Escort, GuideSuit } from '../core/escort'
import { disposeTree, paint } from './build'
import {
  Assembly,
  pivot,
  carbon,
  graphite,
  milk,
  pearl,
  steel,
  trim,
  bone,
  led,
  pi,
  motor,
} from './guideHull'
import { helmet, torso } from './guideArmor'
import { gauntlet, boot, cuisse, sabaton } from './guideCrest'
import { shade } from './guideOcclusion'
import { shoulderWing } from './guideFauna'
import { GuideHand, gestureRoom, type Passer } from './guideHands'

function arm(chest: T.Group, side: number, suit: GuideSuit) {
  const upper = pivot(chest, 0.235 * side, 0.269)
  const wing = pivot(chest, 0.235 * side, 0.269)
  const feather = new Assembly(suit)
  shoulderWing(feather, side)
  shade(feather, 'shoulder', side)
  feather.build(wing)
  const a = new Assembly(suit)
  a.ball(0, 0, 0, 0.081, 0.085, 0.085, graphite)
  a.shell(
    graphite,
    [-0.26, 0.039, 0.04],
    [-0.234, 0.055, 0.056],
    [-0.187, 0.06, 0.061],
    [-0.148, 0.052, 0.056],
    [-0.124, 0.053, 0.055],
    [-0.037, 0.062, 0.065],
  )
  a.disk(0, -0.137, 0, 0.055, 0.006, trim)
  a.disk(0, -0.106, 0, 0.059, 0.044, bone)
  a.ball(side * 0.029, -0.196, 0.021, 0.034, 0.05, 0.039, bone)
  // The elbow pivot is fixed to the upper arm. Pronating the forearm
  // cannot spin this transverse hinge out of the bending plane.
  motor(a, 0, -0.286, 0.053, side)
  a.ball(0, -0.286, 0, 0.044, 0.052, 0.052, graphite)
  a.build(upper)
  const fore = pivot(upper, 0, -0.286)
  const f = new Assembly(suit)
  gauntlet(f)
  f.build(fore)
  const hand = pivot(fore, 0, -0.256)
  const glove = new GuideHand(hand, side, suit)
  return { upper, fore, hand, glove, wing, side }
}
function leg(hips: T.Group, side: number, suit: GuideSuit) {
  const thigh = pivot(hips, hipOffset * side, 0)
  const a = new Assembly(suit)
  motor(a, 0.027 * side, 0, 0.074, side)
  a.disk(0, -0.105, 0, 0.057, 0.117, graphite)
  a.shell(
    bone,
    [-0.327, 0.042, 0.048],
    [-0.292, 0.058, 0.06],
    [-0.171, 0.076, 0.079],
    [-0.104, 0.076, 0.082],
    [-0.081, 0.068, 0.074],
    [-0.069, 0.047, 0.045],
  )
  a.plate(
    side,
    graphite,
    [
      [-28, -271, 61],
      [28, -300, 57],
      [67, -182, 54],
      [52, -94, 74],
      [-55, -135, 69],
    ],
    2,
    5,
  )
  a.plate(
    side,
    milk,
    [
      [-35, -211, 81],
      [14, -268, 72],
      [55, -165, 74],
      [43, -106, 86],
      [-35, -137, 88],
    ],
    4,
    5,
  )
  a.plate(
    side,
    graphite,
    [
      [-46, -243, -64],
      [31, -301, -65],
      [64, -159, -63],
      [53, -85, -79],
      [-52, -124, -78],
    ],
    3,
    3,
    -1,
  )
  a.plate(
    side,
    steel,
    [
      [-37, -183, -89],
      [18, -258, -78],
      [50, -161, -75],
      [36, -102, -88],
      [-34, -133, -91],
    ],
    3,
    4,
    -1,
  )
  a.plate(
    side,
    trim,
    [
      [-21, -252, 70],
      [27, -294, 62],
      [32, -274, 67],
      [-13, -242, 74],
    ],
    1,
  )
  for (let j = 0; j < 3; j++) a.box(side * 0.068, -0.146 - j * 0.015, 0.026, 0.01, 0.006, 0.031, 0.002, steel)
  if (suit !== 'alloy') cuisse(a, side)
  a.extendShaft(0.098, 0.284, femur - 0.381)
  a.build(thigh)
  const shin = pivot(thigh, 0, -femur)
  const b = new Assembly(suit)
  motor(b, 0.009 * side, 0, 0.067, side)
  b.box(0, -0.008, 0.047, 0.1, 0.124, 0.049, 0.021, pearl, -0.11)
  b.shell(
    milk,
    [-0.333, 0.046, 0.05],
    [-0.3, 0.05, 0.056],
    [-0.135, 0.064, 0.071, -0.008],
    [-0.09, 0.061, 0.067],
    [-0.057, 0.052, 0.05],
    [-0.053, 0.038, 0.038],
  )
  b.plate(
    side,
    steel,
    [
      [-47, -113, 60],
      [-13, -254, 59],
      [45, -175, 55],
      [57, -68, 56],
    ],
    2,
    4,
  )
  b.plate(
    side,
    pearl,
    [
      [-52, -36, 66],
      [4, -115, 74],
      [51, -70, 67],
      [49, 3, 76],
      [-26, 39, 75],
    ],
    2,
    5,
  )
  b.plate(
    side,
    graphite,
    [
      [-48, -215, -65],
      [12, -296, -65],
      [56, -141, -74],
      [40, -75, -79],
      [-32, -90, -81],
    ],
    2,
    6,
    -1,
  )
  b.plate(
    side,
    trim,
    [
      [-19, -116, -92],
      [40, -140, -86],
      [42, -127, -86],
      [-20, -103, -91],
    ],
    1,
    1,
    -1,
  )
  b.box(0, -0.183, 0.079, 0.013, 0.175, 0.009, 0.004, graphite, -0.046)
  b.box(0, -0.138, 0.084, 0.006, 0.043, 0.004, 0.002, led, -0.052, 0, 0, true)
  b.disk(0, -0.339, 0, 0.042, 0.051, carbon)
  b.disk(0, -0.325, 0, 0.051, 0.009, steel)
  if (suit !== 'alloy') boot(b, side)
  b.extendShaft(0.088, 0.289, tibia - 0.379)
  b.build(shin)
  const foot = pivot(shin, 0, -tibia)
  const shoe = new Assembly(suit)
  shoe.ball(0, -0.004, 0, 0.045, 0.044, 0.046, graphite)
  shoe.box(0, -0.059, 0.043, 0.136, 0.059, 0.264, 0.023, steel)
  shoe.box(0, -0.083, 0.043, 0.139, 0.023, 0.269, 0.009, carbon)
  shoe.box(0, -0.036, 0.065, 0.133, 0.061, 0.222, 0.023, bone, 0.132)
  shoe.box(0, -0.027, 0.12, 0.125, 0.034, 0.095, 0.015, milk, 0.13)
  shoe.box(0, -0.027, -0.048, 0.128, 0.067, 0.076, 0.018, milk)
  shoe.box(0, -0.042, -0.088, 0.076, 0.007, 0.004, 0.002, trim)
  shoe.box(0, -0.059, 0.166, 0.122, 0.021, 0.029, 0.009, graphite)
  shoe.box(0, -0.023, 0.064, 0.111, 0.032, 0.125, 0.014, milk, 0.14)
  shoe.box(0, -0.013, 0.068, 0.091, 0.029, 0.057, 0.01, graphite, 0.25)
  shoe.box(0, -0.049, -0.083, 0.091, 0.043, 0.023, 0.009, graphite)
  shoe.box(0, -0.045, -0.096, 0.068, 0.007, 0.003, 0.001, led, 0, 0, 0, true)
  shoe.box(0, -0.014, 0.104, 0.083, 0.006, 0.01, 0.002, trim, 0.27)
  if (suit !== 'alloy') sabaton(shoe, side)
  shoe.build(foot)
  return { thigh, shin, foot, side }
}
export class GuideBody {
  group = new T.Group()
  private hips = pivot(this.group)
  private body: ReturnType<typeof torso>
  private cape: Cape
  private chest: T.Group
  private head: T.Group
  private arms: ReturnType<typeof arm>[]
  private legs: ReturnType<typeof leg>[]
  private coreGlow = new T.Mesh(
    new T.PlaneGeometry(0.266, 0.092),
    new T.MeshBasicMaterial({
      map: paint(192, 80, (c) => {
        c.translate(96, 40)
        c.scale(1, 0.39)
        const g = c.createRadialGradient(0, 0, 1, 0, 0, 96)
        g.addColorStop(0, 'rgba(193,244,255,.58)')
        g.addColorStop(0.48, 'rgba(193,244,255,.37)')
        g.addColorStop(1, 'rgba(193,244,255,0)')
        c.fillStyle = g
        c.fillRect(-96, -100, 192, 200)
      }),
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  private contacts: T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>[] = []
  private readonly gait = new GuideSteps()
  private readonly soleOrientation = new T.Euler(0, 0, 0, 'YXZ')
  private readonly soleRotation = new T.Quaternion()
  constructor(readonly suit: GuideSuit = 'alloy') {
    this.body = torso(this.hips, suit)
    this.chest = this.body.chest
    this.head = helmet(this.chest, suit)
    this.arms = [arm(this.chest, -1, suit), arm(this.chest, 1, suit)]
    this.legs = [leg(this.hips, -1, suit), leg(this.hips, 1, suit)]
    this.cape = new Cape(this.hips, suit)
    this.group.scale.setScalar(size)
    this.coreGlow.position.set(0, 0.132, 0.169)
    this.coreGlow.material.color.set(suit === 'falcon' ? '#ffae30' : '#42f4ff')
    this.head.add(this.coreGlow)
    const drop = paint(96, 96, (c) => {
      const g = c.createRadialGradient(48, 48, 3, 48, 48, 47)
      g.addColorStop(0, '#201624bb')
      g.addColorStop(0.5, '#271a2444')
      g.addColorStop(1, '#311d2200')
      c.fillStyle = g
      c.fillRect(0, 0, 96, 96)
    })
    const shadow = new T.Mesh(
      new T.PlaneGeometry(0.95, 0.8),
      new T.MeshBasicMaterial({ map: drop, transparent: true, depthWrite: false }),
    )
    shadow.rotation.x = -pi * 0.5
    shadow.position.y = 0.013
    shadow.material.opacity = 0.63
    this.group.add(shadow)
    for (const _ of this.legs) {
      const contact = new T.Mesh(
        new T.PlaneGeometry(0.323, 0.497),
        new T.MeshBasicMaterial({ map: drop, transparent: true, depthWrite: false }),
      )
      contact.rotation.order = 'YXZ'
      contact.rotation.x = -pi * 0.5
      this.contacts.push(contact)
      this.group.add(contact)
    }
  }
  update(bot: Escort, eye: Pose, dt: number, people: readonly Passer[] = []) {
    const p = bot.pose,
      root = this.group
    root.visible = !!p && p.floor === eye.floor && dist(eye, p) > 0.6
    if (!p || !root.visible) {
      this.gait.reset()
      return
    }
    root.position.set(p.x, 0, p.z)
    root.rotation.y = pi - bot.yaw
    const age = bot.clock
    this.gait.update(bot)
    const k = this.gait.walking
    const swing = this.gait.sway
    const lean = 0.016 * swing
    const twist = 0.073 * swing
    const c = Math.cos(twist),
      s = Math.sin(twist)
    // Lower the pelvis at double support and bound it by the reach of
    // both legs, so the heel can stay planted on a fast turn.
    let y = span + 0.09 - k * (0.009 + 0.037 * this.gait.doubleSupport) + 0.0014 * Math.sin(age * 2.3)
    for (const { side } of this.legs) {
      const f = this.gait.feet[side > 0 ? 1 : 0]
      const x = f.x - lean - side * hipOffset * c,
        z = f.z + side * hipOffset * s
      const cap = Math.sqrt(Math.max(0.765 ** 2, (span - 0.003) ** 2 - x * x - z * z)) + ankle + f.lift
      // Ease into full extension to avoid a snapping knee at heel strike.
      const margin = k * 0.009
      const overlap = Math.max(0, margin - Math.abs(y - cap))
      y = Math.min(y, cap) - (overlap * overlap) / (4 * margin + 1e-8)
    }
    this.hips.position.set(lean, y, 0)
    this.coreGlow.material.opacity = 0.64 + 0.14 * Math.sin(age * 2.1)
    const rest = (1 - k) * Math.sin(age * 1.37)
    this.hips.rotation.y = twist
    this.chest.rotation.set(
      0.053 * k + 0.009 * rest,
      -0.162 * swing + 0.023 * rest,
      -0.023 * swing + 0.006 * rest,
    )
    const yaw = wrap(bot.yaw - bot.look)
    this.head.rotation.set(
      0.04 + 0.01 * k + 0.024 * Math.sin(age * 1.32) + bot.nod * 0.123,
      clamp(yaw, -1.51, 1.51) + 0.089 * swing - 0.023 * rest,
      0.023 * Math.sin(age * 1.12) - 0.058 * Math.sin(yaw),
      'YXZ',
    )
    // In rear view local +x projects left. The guide shows the next
    // bend before turning and settles back to straight after the corner.
    const turn = bot.turnSide
    const dial = this.body.signal
    this.body.standby.visible = bot.role === 'wait'
    dial.visible = !this.body.standby.visible
    dial.rotation.z += (turn * pi * 0.5 - dial.rotation.z) * (1 - Math.exp(-dt * 13))
    const ink = (dial.children[0] as T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>).material
    ink.color.set(turn || bot.role === 'wait' ? '#ff974c' : '#6bfaff')
    const pulse = turn ? 0.9 + 0.1 * Math.cos(age * 10) : 0.955 + 0.045 * Math.sin(age * 2.51)
    dial.scale.setScalar(pulse)
    // Targets are specified in body space. Untwist the pelvis, point
    // each knee partway towards its boot, then solve the two bone lengths.
    for (const { side, thigh, shin, foot } of this.legs) {
      const f = this.gait.feet[side > 0 ? 1 : 0]
      const x = (f.x - lean) * c - f.z * s - side * hipOffset,
        z = (f.x - lean) * s + f.z * c
      const toe = wrap(f.yaw - twist)
      const aim = clamp(toe * 0.36, -0.38, 0.38)
      const lateral = x * Math.cos(aim) - z * Math.sin(aim)
      const forward = x * Math.sin(aim) + z * Math.cos(aim)
      const down = y - ankle - f.lift
      const height = Math.hypot(lateral, down)
      const reach = Math.min(span - 0.00002, Math.hypot(height, forward))
      const knee = Math.acos(clamp((reach ** 2 - femur ** 2 - tibia ** 2) / (2 * femur * tibia), -1, 1))
      const hip =
        -Math.atan2(forward, height) - Math.atan2(tibia * Math.sin(knee), femur + tibia * Math.cos(knee))
      thigh.rotation.set(hip, aim, Math.atan2(lateral, down), 'YZX')
      shin.rotation.x = knee
      this.soleRotation.setFromEuler(this.soleOrientation.set(f.pitch, toe, 0, 'YXZ'))
      foot.quaternion.copy(thigh.quaternion).multiply(shin.quaternion).invert().multiply(this.soleRotation)
      // A footprint shadow tracks each actual ankle through the chain.
      // Keep it parallel to the floor and soften it on the upswing.
      const pad = this.contacts[side > 0 ? 1 : 0]
      pad.position
        .set(0, -0.086, 0.042)
        .applyQuaternion(foot.quaternion)
        .add(foot.position)
        .applyQuaternion(shin.quaternion)
        .add(shin.position)
        .applyQuaternion(thigh.quaternion)
        .add(thigh.position)
        .applyQuaternion(this.hips.quaternion)
        .add(this.hips.position)
      const clearance = clamp((pad.position.y - 0.01) * 8, 0, 1)
      pad.position.y = 0.014
      pad.rotation.y = f.yaw
      pad.material.opacity = 1 - clearance * 0.82
      pad.scale.setScalar(1 + clearance * 0.58)
    }
    for (const { upper, fore, glove, wing, side } of this.arms) {
      const room = gestureRoom(p, bot.yaw, bot.speed, side, eye, people)
      glove.update(bot, upper, fore, wing, k, swing, rest, dt, room)
    }
    this.cape.update(bot, this.chest, this.legs, this.arms, dt)
  }
  dispose() {
    disposeTree(this.group)
  }
}
