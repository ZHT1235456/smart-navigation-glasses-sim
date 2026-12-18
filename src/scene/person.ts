import * as T from 'three'
import { HairMotion, prepareHair } from './hair'
import { blinkAt, restGaze, focusOffset, responseAt } from './expression'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { gait, CYCLE, seatedLeg } from './gait'
import { Random } from '../core/localization'
import { loadPortraits, skinMaterial } from './skin'

export const COSTUMES = 16
const cache: Promise<T.Group>[] = []
const loader = new GLTFLoader()
export function shopperTemplate(i: number) {
  return (cache[i] ??= Promise.all([loader.loadAsync('/people/shopper' + i + '.glb'), loadPortraits(i)]).then(
    ([data]) => data.scene,
  ))
}
const outfits = [
  ['45464c', 'faf2db', '2e3542', 'e3d4bb', '834d37'],
  ['a84d32', 'faf4e0', '283446', 'fcf6ea', '75362a'],
  ['c3a87f', 'fdf6ea', '373035', '694734', '422721'],
  ['627963', 'f9e9d1', 'c7bba4', 'e9e4d7', '695343'],
  ['38567a', 'fcf3e3', 'b5a088', '644339', '613c2c'],
  ['c3796d', 'fff9eb', '48627e', 'f8f0e1', '7c432c'],
  ['d5cbbc', 'f1eadb', '383637', 'f8ebdd', '3c3423'],
  ['674951', 'e7d5bd', 'e8d7ba', '673a29', '744d37'],
  ['79644c', 'efeeec', '43424d', 'c5b89c', '393231'],
  ['e4dad0', 'fff7e9', '697994', 'ece3d6', 'a65d3e'],
  ['496f7a', 'fbe9ce', '292c35', 'c5bca2', '384345'],
  ['cb8a3d', 'f6e9c7', '383840', 'f8f3e7', '5d4336'],
  ['e7d2b2', '46494b', '56616d', '5e4331', '3e3633'],
  ['788797', 'f5eee4', '453b38', 'f8f3ed', '784332'],
  ['3a3a43', 'eee5d8', 'a89b8e', '322722', '473029'],
  ['a37662', 'f1e4d2', '423e43', 'f2e8d4', '592c20'],
  ['2b394d', 'd0d9e5', '232c38', '45342e', '784c37'],
  ['e3bcac', 'faf1e9', '805c5c', 'fff5e9', '684332'],
  ['79534e', 'e7cfb7', '485970', 'f4dbc0', '564332'],
  ['808981', 'eedeb6', '614739', 'eee7dd', '472e27'],
  ['efeadf', '5f5047', 'b4a594', 'ddd4bd', '653928'],
  ['656d7b', 'fbe6c5', '414048', 'cab788', '705043'],
  ['8681a3', 'f1eee6', '515465', 'ede5d6', '763d3a'],
  ['9e4834', 'e3d9cb', '272f37', 'e2c9b2', '39343a'],
]
function wardrobe(index: number, seed: number, id: number, gaze: T.Vector3) {
  const rnd = new Random(seed)
  const pick = (s: string[]) => s[Math.floor(rnd.next() * s.length)]
  const [coat, tee, pants, shoes, bag] = outfits[index % outfits.length]
  const colors = [
    pick(['f8d4b9', 'f6cfb5', 'edbfa4', 'f3c7aa', 'fedac2', 'eabda0', 'f5cdb5', 'ffd9be']),
    id === 14
      ? '76706c'
      : id === 13
        ? '5d5755'
        : id === 8 || id === 12
          ? '3c3839'
          : pick(['211e20', '212124', '1e1b1d', '322623', '29211e', '3b2923', '231e20', '2e2425']),
    tee,
    coat,
    pants,
    shoes,
    'fff6e5',
    '231c21',
    'd6a15c',
    [0, 3, 6, 8, 11].includes(id)
      ? pick(['353a47', 'a66e49', '585e4c', '48586b', '85505a', 'c2a175', '543937'])
      : bag,
    pick(['d3a46d', 'a76b43', 'b18c68', 'c5806e']),
    'bc5b57',
    'e99e8d',
    '342322',
    pick(['d4ae79', 'fae6c9', 'f2ece3', 'b6b6a7', 'c98c67']),
    '846449',
  ]
  const map = new T.DataTexture(
    Uint8Array.from(colors.flatMap((s) => [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16)).concat(255))),
    16,
    1,
  )
  map.colorSpace = T.SRGBColorSpace
  map.needsUpdate = true
  return skinMaterial(map, id, gaze)
}

const rotation = new T.Euler()
const aux = new T.Quaternion()
const lightVariants = new WeakMap<T.BufferGeometry, T.BufferGeometry>()
const shoulder = new T.Vector3(),
  wristTarget = new T.Vector3(),
  pole = new T.Vector3(),
  upper = new T.Vector3(),
  lower = new T.Vector3()
const along = new T.Vector3(),
  neutral = new T.Vector3(),
  qUpper = new T.Quaternion(),
  qFore = new T.Quaternion()
const handPose = new T.Quaternion(),
  palmNormal = new T.Vector3(),
  fingers = new T.Vector3(),
  thumb = new T.Vector3()
const basis = new T.Matrix4()
const faceTarget = new T.Vector3()
// Solve the shoulder and elbow around a pole outside the ribs. The wrist
// stays on the lap as the torso leans, breathes or turns to a neighbour.
function reachTo(b: Record<string, T.Bone>, side: number, amount: number) {
  const key = side > 0 ? 'L' : 'R'
  const arm = b['Arm' + key],
    fore = b['Elbow' + key],
    palm = b['Palm' + key]
  shoulder.copy(arm.position).applyQuaternion(b.Spine.quaternion).add(b.Spine.position)
  along.subVectors(wristTarget, shoulder)
  const reach = along.length(),
    l = fore.position.length(),
    r = palm.position.length()
  along.normalize()
  pole.addScaledVector(along, -pole.dot(along)).normalize()
  const center = (l * l - r * r + reach * reach) / (2 * reach)
  upper
    .copy(along)
    .multiplyScalar(center)
    .addScaledVector(pole, Math.sqrt(Math.max(0, l * l - center * center)))
  lower.subVectors(wristTarget, shoulder).sub(upper).normalize()
  qUpper.setFromUnitVectors(neutral.copy(fore.position).normalize(), upper.normalize())
  qFore.setFromUnitVectors(neutral.copy(palm.position).normalize(), lower)
  arm.quaternion.slerp(aux.copy(b.Spine.quaternion).invert().multiply(qUpper), amount)
  fore.quaternion.slerp(aux.copy(qUpper).invert().multiply(qFore), amount)
  palm.quaternion.slerp(aux.copy(qFore).invert().multiply(handPose), amount)
}
function onLap(b: Record<string, T.Bone>, side: number, style: number, amount: number, time: number) {
  const folded = style > 0.16
  const bend = (style + 0.17) * side
  wristTarget.set(
    side * (folded ? 0.077 : 0.123 + 0.012 * style),
    0.102 + Math.max(0, bend) * 0.009 + (folded && side > 0 ? 0.044 : 0),
    0.3 + (folded ? 0.024 : 0.052) * bend + 0.004 * Math.sin(time * 1.1),
  )
  pole.set(side * (folded ? 0.17 : 0.25), -1, -0.67)
  handPose
    .setFromEuler(rotation.set(-1.488, -side * (folded ? 1.12 : 0.07), 0, 'YXZ'))
    .multiply(aux.setFromAxisAngle(neutral.set(0, 1, 0), -side * (folded ? 1.12 : 1.31)))
  reachTo(b, side, amount)
}
function checkPhone(b: Record<string, T.Bone>, phone: number, style: number, move: number, lean: number) {
  const tilt = 0.59 + 0.068 * style + 0.047 * move
  wristTarget.set(-0.128 + 0.013 * style, 0.294 + 0.021 * move + 0.026 * style, 0.322 + 0.247 * lean)
  pole.set(-0.39, -1, -0.58)
  // The palm is inside the case, facing up and towards the reader. Use
  // a wrist frame in body space so the previous pose can't flip the screen.
  palmNormal.set(0.084, Math.sin(tilt), -Math.cos(tilt)).normalize()
  fingers.set(-1, -0.29, -0.15)
  thumb.crossVectors(palmNormal, fingers).normalize()
  fingers.crossVectors(thumb, palmNormal)
  handPose.setFromRotationMatrix(basis.makeBasis(palmNormal, fingers, thumb))
  reachTo(b, -1, phone)
}
// The backpack, buckles and zip have their own palette slots. Share all
// the original attributes and change only the index for a lighter outfit.
function withoutPack(g: T.BufferGeometry) {
  const cached = lightVariants.get(g)
  if (cached) return cached
  const result = new T.BufferGeometry()
  for (const [name, a] of Object.entries(g.attributes)) result.setAttribute(name, a)
  const uv = g.getAttribute('uv'),
    p = g.getAttribute('position')
  const faces: number[] = []
  const index = g.index!
  for (let k = 0; k < index.count; k += 3) {
    const i = index.getX(k)
    const slot = Math.floor(uv.getX(i) * 16)
    const y = p.getY(i)
    if (
      slot === 9 ||
      ((slot === 7 || slot === 8 || slot === 10) &&
        y > 1.04 &&
        y < 1.36 &&
        (p.getZ(i) < -0.17 || Math.abs(p.getX(i)) > 0.107))
    )
      continue
    faces.push(i, index.getX(k + 1), index.getX(k + 2))
  }
  result.setIndex(faces)
  lightVariants.set(g, result)
  return result
}

export class Person {
  readonly root: T.Object3D
  private bones: Record<string, T.Bone> = {}
  private close: T.SkinnedMesh
  private far: T.SkinnedMesh
  private mat: T.MeshPhongMaterial
  private lid = new T.Vector3()
  private brow = new T.Vector3()
  private smile = new T.Vector3()
  private gaze = new T.Vector3()
  private blinkPeriod: number
  private nearby = false
  private reflected = false
  private baseSmile = 0
  private carrying: boolean
  private style: number
  private shoulderPhase: number
  private swing: number
  private posture: number
  private readonly hair?: HairMotion
  private handset?: T.Group
  private handedness: number
  constructor(
    source: T.Group,
    id: number,
    costume: number,
    seed: number,
    scale: number,
    width: number,
    light = false,
  ) {
    this.root = clone(source)
    // Three visits the bones of hidden skinned meshes during every world
    // transform pass. Resume from the current pose on the first visible frame.
    const update = this.root.updateMatrixWorld
    this.root.updateMatrixWorld = function (force) {
      if (this.visible) update.call(this, force)
    }
    this.root.scale.set(scale * width, scale, scale)
    const r = new Random(seed + id * 1873)
    this.style = 2 * r.next() - 1
    this.shoulderPhase = 0.064 + r.next() * 0.174
    this.swing = 0.174 + r.next() * 0.128
    this.posture = 0.004 + r.next() * 0.027 + (id >= 12 ? 0.023 : 0)
    this.handedness = r.next() * 2 - 1
    this.mat = wardrobe(costume, seed, id, this.gaze)
    this.blinkPeriod = 3.11 + ((seed % 151) / 151) * 2.4
    this.close = this.root.getObjectByName('P' + id + '_Near') as T.SkinnedMesh
    this.far = this.root.getObjectByName('P' + id + '_Far') as T.SkinnedMesh
    this.carrying = [1, 2, 5, 7, 10, 13, 15].includes(id)
    for (const part of [this.close, this.far]) {
      prepareHair(part.geometry)
      if (light && [0, 3, 6, 8, 11].includes(id)) part.geometry = withoutPack(part.geometry)
      part.material = this.mat
      part.receiveShadow = true
      part.boundingSphere = new T.Sphere(new T.Vector3(0, 0.9, 0), 1.2)
    }
    for (const bone of this.close.skeleton.bones)
      this.bones[bone.name.slice(bone.name.indexOf('_') + 1)] = bone
    if (this.bones.TressTip) this.hair = new HairMotion(id, this.style, id === 11 && !light)
    this.lid.copy(this.bones.Lid.position)
    this.brow.copy(this.bones.Brow.position)
    this.smile.copy(this.bones.Smile.position)
  }
  reflection(active: boolean) {
    if (active) {
      if (!this.root.visible || !this.close.visible) return
    } else if (!this.reflected) return
    this.close.visible = !active
    this.far.visible = active
    this.reflected = active
  }
  setExpression(blink: number, x: number, y: number, smile: number, eyebrow = 0, tilt = 0) {
    const b = this.bones
    const curve = blink * (1 - blink)
    b.Lid.position.set(this.lid.x, this.lid.y - 0.012 * blink, this.lid.z + 0.0055 * curve + 0.0007 * blink)
    b.LowerLid.position.set(this.lid.x, this.lid.y + 0.004 * blink, this.lid.z + 0.00165 * blink)
    b.Smile.position.set(this.smile.x, this.smile.y + 0.00233 * smile, this.smile.z - 0.00057 * smile)
    b.Smile.scale.x = 1 + 0.037 * smile
    b.Smile.rotation.z = 0.011 * smile * this.style
    b.Brow.position.y = this.brow.y + 0.00215 * eyebrow
    b.Brow.rotation.z = 0.013 * tilt
    this.gaze.set(x, y, blink)
  }
  animate(
    distance: number,
    time: number,
    phase: number,
    walking: number,
    glance: number,
    stride = CYCLE,
    turn = 0,
  ) {
    const near = distance < (this.close.visible ? 10.3 : 9.3)
    this.nearby = distance < 8.7
    const b = this.bones
    if (!near && this.close.visible) {
      this.setExpression(0, 0, 0, 0)
      this.hair?.reset()
      b.Tress.quaternion.identity()
      b.TressTip?.quaternion.identity()
    }
    this.close.visible = near
    this.far.visible = !near
    const cycle = phase * Math.PI * 2
    const twist = Math.cos(cycle - this.shoulderPhase) * walking
    const breath = Math.sin(time * (1.68 + this.style * 0.17))
    const shift = Math.sin(time * 0.67) * (1 - walking)
    const legs = gait(phase, walking, stride, this.style)
    const lean = 0.023 * turn
    b.Hips.position.set(legs.sway, legs.height, 0)
    b.Hips.rotation.set(0, legs.yaw, legs.roll, 'YXZ')
    b.Spine.rotation.set(
      this.posture + 0.029 * walking + 0.006 * breath,
      -legs.yaw - twist * (0.075 + 0.013 * this.style) - turn * 0.046 + shift * 0.04,
      -legs.roll * 0.63 + lean + shift * 0.023,
      'YXZ',
    )
    b.Head.rotation.set(
      -this.posture * 0.52 +
        Math.sin(time * 1.1) * 0.018 +
        walking * (0.012 * Math.cos(2 * cycle - 0.49) - 0.013),
      glance + twist * 0.066 - shift * 0.036,
      0.015 * Math.sin(time * 1.18) - b.Spine.rotation.z - legs.roll + 0.39 * lean,
      'YXZ',
    )
    if (near) {
      const blink = blinkAt(time, this.blinkPeriod, this.style)
      if (this.nearby) {
        const rest = restGaze(time, this.style)
        const x = 0.79 * rest.x + 1.23 * Math.tanh(glance * 1.61 - turn * 0.149)
        const y = 0.19 + 0.36 * rest.y + walking * 0.23
        this.baseSmile = 0.13 * Math.sin(time * 0.91 + this.style) * (0.5 - 0.3 * walking)
        this.setExpression(blink, x, y, this.baseSmile)
      } else this.setExpression(blink, 0, 0, 0)
      if (this.hair) {
        const heading = this.root.rotation.y + b.Hips.rotation.y + b.Spine.rotation.y + b.Head.rotation.y
        this.hair.advance(time, heading, cycle, walking, turn)
        this.poseHair()
      }
    }
    for (const s of [-1, 1]) {
      const side = s === 1 ? 'L' : 'R'
      const leg = s > 0 ? legs.left : legs.right
      // Solve in actor space. Remove the pelvis rotation from the hip and
      // remove the whole chain from the ankle, preserving the shoe pivot.
      const hip = b['Thigh' + side]
      const knee = b['Shin' + side]
      const foot = b['Foot' + side]
      hip.quaternion
        .copy(b.Hips.quaternion)
        .invert()
        .multiply(aux.setFromEuler(rotation.set(leg.thigh, 0, leg.lateral, 'ZXY')))
      knee.rotation.x = leg.knee
      foot.quaternion
        .setFromEuler(rotation.set(leg.thigh + leg.knee, 0, leg.lateral, 'ZXY'))
        .invert()
        .multiply(aux.setFromEuler(rotation.set(leg.foot.pitch, leg.foot.angle, 0, 'YXZ')))

      const loaded = s > 0 && this.carrying
      const wave = -s * Math.cos(cycle - this.shoulderPhase - 0.06) * walking
      const arm = b['Arm' + side]
      const elbow = b['Elbow' + side]
      const palm = b['Palm' + side]
      const amplitude = loaded ? 0.078 : this.swing * (1 + s * this.handedness * 0.09)
      arm.rotation.set(
        0.084 + amplitude * wave + 0.017 * breath + (loaded ? -0.006 : 0.04) * walking,
        s * (-0.067 - 0.025 * wave),
        s * ((loaded ? 0.061 : -0.035) + 0.021 * wave ** 2) - legs.roll * 0.34,
      )
      elbow.rotation.set(
        loaded
          ? -0.127 - 0.023 * walking
          : -0.19 - 0.14 * walking + 0.126 * wave + 0.015 * Math.sin(cycle + s * 0.8) * walking,
        0,
        0,
      )
      palm.rotation.set(loaded ? -0.12 : 0.045 - 0.039 * wave, loaded ? -0.16 : 0.106 * s, -0.024 * s)
      if (loaded) {
        // Keep the bag under the gripping fingers, with a delayed pendulum.
        b.LoadL.quaternion
          .copy(b.Hips.quaternion)
          .multiply(b.Spine.quaternion)
          .multiply(arm.quaternion)
          .multiply(elbow.quaternion)
          .multiply(palm.quaternion)
          .invert()
          .multiply(
            aux.setFromEuler(
              rotation.set(
                -0.073 * Math.cos(cycle - 0.79) * walking,
                -0.048 + 0.04 * twist,
                0.067 - lean,
                'YXZ',
              ),
            ),
          )
      }
    }
    return legs
  }
  private poseHair() {
    const b = this.bones
    const head = b.Head.rotation
    this.hair?.apply(
      b.Tress,
      b.TressTip,
      head.x + b.Spine.rotation.x,
      head.y,
      head.z + b.Spine.rotation.z + b.Hips.rotation.z,
    )
  }
  social(
    time: number,
    sit: number,
    phone: number,
    talk: number,
    attention: number,
    near: boolean,
    elevation = 0,
    viewer?: { x: number; z: number; y?: number },
  ) {
    const b = this.bones
    const s = this.style
    const wave = Math.sin(time * 3.14 + s)
    const voice = Math.sin(time * 4.13 + 0.41 * Math.cos(time * 1.1))
    const nod = Math.sin(time * 3.7 + 0.37 * Math.sin(time * 2.1))
    const response = attention > 0.001 ? responseAt(time, s) : undefined
    const lean = Math.sin(Math.PI * sit) * 0.34 + sit * (0.047 + 0.082 * s) + 0.072 * phone
    b.Spine.rotation.x += lean
    b.Spine.rotation.y += sit * b.Head.rotation.y * 0.22 + 0.058 * talk * voice
    b.Head.rotation.x +=
      0.033 * nod * talk * (1 - 0.81 * attention) + 0.46 * phone - 0.38 * lean + 0.055 * sit
    if (response) {
      b.Head.rotation.x += attention * (0.088 * response.nod + 0.026 * response.turn)
      b.Head.rotation.y += attention * 0.069 * response.side * response.turn
      b.Head.rotation.z += attention * (0.035 * s + 0.024 * Math.sin(1.09 * time + s))
    }
    b.Head.rotation.x += attention * (elevation - lean - 0.049 * sit)
    b.Head.rotation.y = b.Head.rotation.y * (1 - 0.92 * phone) + phone * (-0.07 + 0.017 * wave)
    if (this.hair && this.close.visible) this.poseHair()
    if (sit > 0) {
      b.Hips.rotation.set(0, 0, 0)
      for (const side of [1, -1]) {
        const key = side > 0 ? 'L' : 'R'
        const leg = seatedLeg(sit, this.root.scale.y, s, side)
        b.Hips.position.set(0, leg.hipY, 0)
        b['Thigh' + key].rotation.set(leg.thigh, 0, leg.lateral, 'ZXY')
        b['Shin' + key].rotation.x = leg.knee
        b['Foot' + key].quaternion
          .setFromEuler(rotation.set(leg.thigh + leg.knee, 0, leg.lateral, 'ZXY'))
          .invert()
          .multiply(aux.setFromEuler(rotation.set(0, side * 0.081, 0)))
        onLap(b, side, s, sit, time)
      }
    }
    if (this.nearby) {
      let x = this.gaze.x,
        y = this.gaze.y
      if (phone > 0.001) {
        x += (-0.92 - x) * phone
        y += (1.68 - y) * phone
      }
      if (viewer && response) {
        // Transform the wearer's live position to the posing head. This
        // accounts for eye height, slouch, standing up, nods and turns.
        faceTarget.set(viewer.x, viewer.y ?? 1.61, viewer.z)
        b.Head.worldToLocal(faceTarget).sub(this.lid)
        faceTarget.z = Math.max(0.13, faceTarget.z - 0.008)
        const aim = focusOffset(
          Math.atan2(faceTarget.x, faceTarget.z),
          Math.atan2(-faceTarget.y, Math.hypot(faceTarget.x, faceTarget.z)),
        )
        const sideways = response.away * (1.86 * response.side + 0.26 * s)
        const below = response.away * (1.32 - 0.66 * Math.abs(response.side))
        x += attention * (aim.x * 0.95 + sideways - 0.69 * response.turn * response.side - x)
        y += attention * (aim.y * 0.94 + below - y)
        x = Math.min(3.06, Math.max(-3.06, x))
        y = Math.min(1.91, Math.max(-1.91, y))
      }
      // A small lift at the start of a conversation, followed by short
      // reactions as eye contact is re-established, instead of a fixed smile.
      const arrival = attention * (1 - attention) * 4
      const react = attention * (response?.acknowledge ?? 0)
      const eyebrow = 0.86 * arrival + 0.58 * react + 0.11 * voice * talk
      const warmth =
        attention * (0.29 + 0.193 * Math.sin(time * 1.41 + s)) + talk * (0.19 + 0.073 * nod) + 0.26 * react
      const smile = Math.min(1, this.baseSmile + warmth * (1 - phone))
      const blink = this.gaze.z
      const narrow = Math.max(0, smile) * 0.091 + Math.max(0, y) * 0.035
      this.setExpression(blink + (1 - blink) * narrow, x, y, smile, eyebrow, eyebrow * s)
    }
    // The right hand is free even when carrying shopping on the left.
    const wrist = b.PalmR
    const gesture = talk * (1 - phone)
    if (gesture > 0.001) {
      wristTarget.set(-0.181 + 0.099 * wave, 0.284 + 0.068 * voice, 0.309 + 0.054 * nod + 0.22 * lean)
      pole.set(-0.36, -1, -0.56)
      handPose
        .setFromEuler(rotation.set(-1.928 + 0.18 * voice, 0.27 + 0.39 * wave, 0, 'YXZ'))
        .multiply(aux.setFromAxisAngle(neutral.set(0, 1, 0), -0.92 + 0.48 * nod))
      reachTo(b, -1, Math.min(1, gesture * 1.08))
    }
    if (phone > 0.001) checkPhone(b, phone, s, wave, lean)
    if (this.handset) this.handset.visible = false
    if (near && phone > 0.09) {
      if (!this.handset) {
        const item = new T.Group()
        const body = new T.Mesh(
          new T.BoxGeometry(0.078, 0.156, 0.011),
          new T.MeshPhongMaterial({ color: 0x25282e }),
        )
        const glass = new T.Mesh(
          new T.PlaneGeometry(0.07, 0.143),
          new T.MeshBasicMaterial({ color: 0xfff1d8 }),
        )
        glass.position.z = 0.006
        const lens = new T.Mesh(
          new T.BoxGeometry(0.023, 0.028, 0.003),
          new T.MeshBasicMaterial({ color: 0x15161c }),
        )
        lens.position.set(0.019, -0.059, -0.006)
        item.add(body, glass, lens)
        item.position.set(0.025, -0.09, 0.03)
        item.quaternion.set(0.5, 0.5, 0.5, 0.5)
        item.rotateZ(0.22)
        wrist.add(item)
        this.handset = item
      }
      this.handset.visible = true
      this.handset.scale.setScalar(Math.min(1, phone * 4))
    }
  }
  dispose() {
    this.handset?.children.forEach((obj) => {
      if (obj instanceof T.Mesh) {
        obj.geometry.dispose()
        obj.material.dispose()
      }
    })
    this.root.removeFromParent()
    this.close.skeleton.dispose()
    if (this.close.skeleton !== this.far.skeleton) this.far.skeleton.dispose()
    this.mat.map?.dispose()
    this.mat.dispose()
  }
}
