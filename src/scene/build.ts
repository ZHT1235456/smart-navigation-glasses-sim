import * as T from 'three'
import { linen, cushion } from './upholstery'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { Random } from '../core/localization'
import { shrub, bloom, venation, branch, bark } from './foliage'
import type { Finishes, Finish as Surface } from './finishes'

type Kind =
  | 'seat'
  | 'backrest'
  | 'trunk'
  | 'arch'
  | 'fillet'
  | 'box'
  | 'round'
  | 'ball'
  | 'bead'
  | 'leaf'
  | 'tube'
  | 'rod'
  | 'drum'
  | 'return'
  | 'pot'
  | 'ring'
  | 'flat'
  | 'crown'
  | 'bloom'
  | 'shirt'
  | 'screen'
type Finish =
  'linen' | 'bark' | 'matte' | 'glass' | 'glow' | 'metal' | 'shade' | 'plant' | 'petal' | 'display' | Surface
type Entry = { matrix: T.Matrix4; color: T.Color }
const shapes: Partial<Record<Kind, T.BufferGeometry>> = {}
const distant: Partial<Record<Kind, T.BufferGeometry>> = {}
function lowGeometry(kind: Kind) {
  switch (kind) {
    case 'seat':
    case 'backrest':
      return cushion(kind === 'backrest', true)
    case 'trunk':
      return branch(true)
    case 'ball':
      return new T.SphereGeometry(0.5, 8, 5)
    case 'bead':
      return new T.OctahedronGeometry(0.527)
    case 'bloom':
      return bloom(true)
    case 'leaf':
      return shrub(false, true)
    case 'crown':
      return shrub(true, true)
    case 'rod':
      return new T.CylinderGeometry(0.5, 0.5, 1, 6)
    case 'drum':
      return new T.CylinderGeometry(0.5, 0.5, 1, 36)
    case 'tube':
      return new T.CylinderGeometry(0.5, 0.5, 1, 14)
    case 'ring':
      return new T.TorusGeometry(0.476, 0.024, 4, 28)
    case 'round':
      return new T.BoxGeometry()
    case 'shirt':
      return new T.BoxGeometry(0.79, 0.93, 0.13)
  }
}

function detailRadius(kind: Kind) {
  switch (kind) {
    case 'bead':
    case 'bloom':
      return 5
    case 'seat':
    case 'backrest':
      return 9
    case 'leaf':
      return 7
    case 'crown':
    case 'trunk':
    case 'rod':
      return 9
    case 'ball':
      return 10
    case 'round':
    case 'tube':
    case 'ring':
      return 14
    default:
      return 19
  }
}
// One LOD decision per small batch, using the nearest point of its bounds.
// Both variants share the same instance matrices and material. Hysteresis
// prevents a change on every step near a distance boundary.
export class BatchDetail {
  private entries: {
    batch: T.InstancedMesh
    near: T.BufferGeometry
    far: T.BufferGeometry
    box: T.Box3
    range: number
    isNear: boolean
  }[] = []
  load(...groups: T.Group[]) {
    this.entries.length = 0
    for (const group of groups)
      group.traverse((obj) => {
        if (!(obj instanceof T.InstancedMesh)) return
        const kind = obj.userData.shape as Kind
        if (!kind) return
        const far = (distant[kind] ??= lowGeometry(kind))
        if (!far) return
        obj.computeBoundingBox()
        obj.computeBoundingSphere()
        const range = detailRadius(kind)
        // Gallery scenery can be translated several storeys below the wearer.
        obj.updateWorldMatrix(true, false)
        const box = obj.boundingBox!.clone().applyMatrix4(obj.matrixWorld)
        this.entries.push({ batch: obj, near: obj.geometry, far, box, range, isNear: true })
      })
  }
  update(eye: T.Vector3) {
    for (const entry of this.entries) {
      const { batch, near, far, box, range } = entry
      const d = box.distanceToPoint(eye)
      if (d > range + 1) entry.isNear = false
      else if (d < range) entry.isNear = true
      batch.geometry = entry.isNear ? near : far
    }
  }
  // A floor reflection is blurred at 512×288. The renderer collects its
  // own draw list during the nested pass; the main eyes keep their LOD.
  reflection(active: boolean) {
    for (const e of this.entries) if (e.isNear) e.batch.geometry = active ? e.far : e.near
  }
}
function jersey() {
  const s = new T.Shape()
  s.moveTo(-0.13, 0.47)
  s.bezierCurveTo(-0.11, 0.34, 0.11, 0.34, 0.13, 0.47)
  for (const [x, y] of [
    [0.335, 0.395],
    [0.51, 0.076],
    [0.352, -0.009],
    [0.282, 0.13],
    [0.291, -0.461],
    [0.207, -0.473],
    [0.04, -0.458],
    [-0.147, -0.47],
    [-0.29, -0.459],
    [-0.28, 0.137],
    [-0.358, -0.012],
    [-0.507, 0.075],
    [-0.332, 0.395],
  ])
    s.lineTo(x, y)
  s.closePath()
  const g = new T.ExtrudeGeometry(s, {
    curveSegments: 6,
    depth: 0.074,
    bevelSize: 0.019,
    bevelThickness: 0.021,
    bevelSegments: 1,
  })
  g.translate(0, 0, -0.037)
  const p = g.getAttribute('position')
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i)
    p.setZ(i, p.getZ(i) + (0.52 - y) * (0.021 * Math.cos(31 * x) + 0.011 * Math.cos(21 * x + 3 * y)))
  }
  g.computeVertexNormals()
  return g
}
function wallpaper() {
  return paint(224, 384, (c) => {
    const base = c.createLinearGradient(0, 24, 194, 342)
    base.addColorStop(0, '#342e64')
    base.addColorStop(0.6, '#f0deff')
    base.addColorStop(1, '#48457b')
    c.fillStyle = base
    c.fillRect(0, 0, 224, 384)
    for (let i = 0; i < 4; i++) {
      c.save()
      c.translate(116, 241 - i * 5)
      c.rotate(-0.65 + 0.29 * i)
      const g = c.createRadialGradient(0, -18, 13, 0, 0, 149)
      g.addColorStop(0, '#fdf3ff22')
      g.addColorStop(1, i % 2 ? '#292b71' : '#edefff')
      c.fillStyle = g
      c.beginPath()
      c.ellipse(0, 0, 176 - i * 9, 60, 0, 0, Math.PI * 2)
      c.fill()
      c.restore()
    }
    c.fillStyle = '#faf9ff'
    c.fillRect(83, 364, 58, 3)
    c.textAlign = 'center'
    c.font = '500 45px Arial, sans-serif'
    c.fillText('10 28', 112, 98)
    c.beginPath()
    c.arc(112, 14, 6, 0, Math.PI * 2)
    c.fillStyle = '#211d30'
    c.fill()
  })
}
function moulding(fine: boolean) {
  const s = new T.Shape()
  s.absellipse(0, 0, 0.5, 1, 0, Math.PI, false, 0)
  s.absellipse(0, 0, 0.5 - (fine ? 0.007 : 0.026), 1 - (fine ? 0.042 : 0.146), Math.PI, 0, true, 0)
  s.closePath()
  return new T.ExtrudeGeometry(s, { depth: 1, curveSegments: 26, bevelEnabled: false }).translate(0, 0, -0.5)
}
const geometry = (kind: Kind) => {
  if (shapes[kind]) return shapes[kind]!
  const geo =
    kind === 'seat' || kind === 'backrest'
      ? cushion(kind === 'backrest')
      : kind === 'bead'
        ? new T.SphereGeometry(0.5, 7, 4)
        : kind === 'trunk'
          ? branch()
          : kind === 'return'
            ? new T.TorusGeometry(0.446, 0.053, 10, 25, Math.PI).rotateZ(-Math.PI / 2)
            : kind === 'drum'
              ? new T.CylinderGeometry(0.5, 0.5, 1, 80)
              : kind === 'shirt'
                ? jersey()
                : kind === 'screen'
                  ? new T.PlaneGeometry()
                  : kind === 'rod'
                    ? new T.CylinderGeometry(0.5, 0.5, 1, 10)
                    : kind === 'arch' || kind === 'fillet'
                      ? moulding(kind === 'fillet')
                      : kind === 'round'
                        ? new RoundedBoxGeometry(1, 1, 1, 1, 0.09)
                        : kind === 'leaf'
                          ? shrub()
                          : kind === 'crown'
                            ? shrub(true)
                            : kind === 'bloom'
                              ? bloom()
                              : kind === 'ball'
                                ? new T.SphereGeometry(0.5, 12, 8)
                                : kind === 'tube'
                                  ? new T.CylinderGeometry(0.5, 0.5, 1, 24)
                                  : kind === 'pot'
                                    ? new T.CylinderGeometry(0.5, 0.36, 1, 16)
                                    : kind === 'ring'
                                      ? new T.TorusGeometry(0.476, 0.024, 6, 44)
                                      : kind === 'flat'
                                        ? new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
                                        : new T.BoxGeometry()
  shapes[kind] = geo
  return geo
}
export function paint(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d')!)
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}
const radial = () =>
  paint(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
    g.addColorStop(0, '#ffffffef')
    g.addColorStop(0.52, '#ffffff92')
    g.addColorStop(1, '#ffffff00')
    c.fillStyle = g
    c.fillRect(0, 0, 128, 128)
  })
export const letters = (title: string, subtitle: string, bg: string, fg = '#ffffff', size = 108) =>
  paint(1024, 192, (c) => {
    c.fillStyle = bg
    c.fillRect(0, 0, 1024, 192)
    c.fillStyle = fg
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = 'bold ' + size + 'px "Microsoft YaHei", Arial, sans-serif'
    c.fillText(title, 512, subtitle ? 72 : 101, 941)
    if (subtitle) {
      c.font = 'bold 38px "Microsoft YaHei",Arial,sans-serif'
      c.fillText(subtitle.split('').join(' '), 512, 152, 920)
    }
  })

// Static furniture shares geometry, material and GPU draw calls per batch.
// All local bays face +z. Rotation happens once when their transforms are baked.
export class Build {
  group = new T.Group()
  private origin = new T.Matrix4()
  private batches = new Map<string, Entry[]>()
  private rng: Random
  constructor(
    seed = 73,
    readonly finishes?: Finishes,
  ) {
    this.rng = new Random(seed)
  }
  random = () => this.rng.next()
  choice<T>(items: T[]): T {
    return items[Math.floor(this.random() * items.length)]
  }
  at(x: number, z: number, theta: number, fn: () => void) {
    const parent = this.origin
    this.origin = parent.clone().multiply(new T.Matrix4().makeRotationY(theta).setPosition(x, 0, z))
    fn()
    this.origin = parent
  }
  private push(type: Kind, mat: Finish, color: string, m: T.Matrix4) {
    // Wire stems, seam details and display supports subtend a few pixels.
    // Reserve the full cylinder mesh for larger round pillars and plinths.
    if (type === 'tube' && Math.hypot(m.elements[0], m.elements[1], m.elements[2]) < 0.105) type = 'rod'
    if (type === 'tube' && Math.hypot(m.elements[0], m.elements[1], m.elements[2]) > 2.1) type = 'drum'
    if (
      type === 'ball' &&
      Math.max(
        Math.hypot(m.elements[0], m.elements[1], m.elements[2]),
        Math.hypot(m.elements[4], m.elements[5], m.elements[6]),
      ) < 0.118
    )
      type = 'bead'
    const leafy = type === 'leaf' || type === 'crown' || type === 'bloom'
    const matrix = this.origin.clone().multiply(m)
    const zone = leafy
      ? 12
      : type === 'seat' ||
          type === 'backrest' ||
          type === 'ball' ||
          type === 'bead' ||
          type === 'trunk' ||
          type === 'rod' ||
          type === 'drum' ||
          type === 'tube' ||
          type === 'round' ||
          type === 'shirt' ||
          type === 'ring'
        ? 38
        : 0
    const cell = zone
      ? '-' + Math.floor(matrix.elements[12] / zone) + '/' + Math.floor(matrix.elements[14] / zone)
      : ''
    const k = type + '-' + (type === 'bloom' ? 'petal' : leafy ? 'plant' : mat) + cell
    if (!this.batches.has(k)) this.batches.set(k, [])
    this.batches.get(k)!.push({ matrix, color: new T.Color(color) })
  }
  form(
    type: Kind,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: string,
    mat: Finish = 'matte',
    ry = 0,
    rx = 0,
    rz = 0,
  ) {
    const m = new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz, 'YXZ'))
    m.scale(new T.Vector3(w, h, d))
    m.setPosition(x, y, z)
    this.push(type, mat, color, m)
  }
  box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: string,
    mat: Finish = 'matte',
    rot = 0,
  ) {
    this.form('box', x, y, z, w, h, d, color, mat, rot)
  }
  round(x: number, y: number, z: number, w: number, h: number, d: number, color: string, rot = 0) {
    this.form('round', x, y, z, w, h, d, color, 'matte', rot)
  }
  tube(x: number, y: number, z: number, r: number, h: number, color: string, mat: Finish = 'matte') {
    this.form('tube', x, y, z, r * 2, h, r * 2, color, mat)
  }
  ball(x: number, y: number, z: number, w: number, h: number, d: number, color: string) {
    this.form('ball', x, y, z, w, h, d, color)
  }
  beam(a: number[], b: number[], r: number, c: string, mat: Finish = 'matte', flat = false) {
    const u = new T.Vector3().fromArray(a),
      v = new T.Vector3().fromArray(b)
    const delta = v.clone().sub(u)
    const size = new T.Vector3(r, delta.length(), r)
    const rotation = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), delta.normalize())
    this.push(
      mat === 'bark' ? 'trunk' : flat ? 'box' : 'tube',
      mat,
      c,
      new T.Matrix4().compose(u.lerp(v, 0.5), rotation, size),
    )
  }
  shade(x: number, z: number, w: number, d: number, y = 0.012) {
    this.form('flat', x, y, z, w, 1, d, '#443634', 'shade')
  }
  panel(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    tex: T.Texture,
    rot = 0,
    tilt = 0,
    lit = false,
  ) {
    const material = lit ? new T.MeshLambertMaterial({ map: tex }) : new T.MeshBasicMaterial({ map: tex })
    const plane = new T.Mesh(new T.PlaneGeometry(w, h), material)
    plane.rotation.set(tilt, rot, 0, 'YXZ')
    plane.position.set(x, y, z)
    plane.applyMatrix4(this.origin)
    plane.receiveShadow = lit
    this.group.add(plane)
    return plane
  }
  // Angular coordinates keep the distant skyline behind the glazing when the
  // viewer steps sideways. The window bars themselves stay in world space.
  windowView(w: number, h: number, y: number, z: number, floor: number, index: number) {
    if (!this.finishes) return
    const panel = this.panel(0, y, z, w, h, this.finishes.exterior)
    panel.material.onBeforeCompile = (shader) => {
      shader.uniforms.outlook = {
        value: new T.Vector2(0.5 + 0.095 * Math.sin(index * 127.17), 0.39 + floor * 0.046),
      }
      shader.vertexShader =
        'varying vec3 outsideRay;\n' +
        shader.vertexShader.replace(
          '#include <project_vertex>',
          `
        #include <project_vertex>
        vec3 ray=(modelMatrix*vec4(position,1.)).xyz-cameraPosition;
        outsideRay=vec3(dot(ray,modelMatrix[0].xyz),ray.y,dot(ray,modelMatrix[2].xyz));
      `,
        )
      shader.fragmentShader =
        'varying vec3 outsideRay; uniform vec2 outlook;\n' +
        shader.fragmentShader.replace(
          '#include <map_fragment>',
          `
        vec3 look=normalize(outsideRay);
        float bearing=atan(look.x,max(.012,-look.z));
        float elevation=asin(clamp(look.y,-1.,1.));
        vec2 sampleUV=outlook+vec2(.248*bearing,.815*elevation);
        float y=sampleUV.y;
        sampleUV.y=clamp(y,.001,.999);
        vec3 garden=texture2D(map,sampleUV).rgb;
        garden=mix(garden,vec3(.53,.77,1.),smoothstep(.96,1.15,y));
        garden=mix(garden,vec3(.158,.274,.102),1.-smoothstep(-.16,.03,y));
        diffuseColor.rgb=mix(garden,vec3(.81,.879,.937),.172);
      `,
        )
    }
  }
  picture(x: number, y: number, z: number, w: number, h: number, id: number, rot = 0) {
    const texture = this.finishes?.gallery[Math.floor(id / 8)]
    if (!texture) return
    const frame = this.panel(x, y, z, w, h, texture, rot)
    const uv = frame.geometry.getAttribute('uv')
    const u = (id % 4) * 0.25
    const v = 1 - (Math.floor((id % 8) / 4) + 1) * 0.5
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, u + 0.005 + uv.getX(i) * 0.24, v + 0.007 + uv.getY(i) * 0.486)
    }
    frame.userData.display = id
    return frame
  }
  finish() {
    const mats: Partial<Record<Finish, T.Material>> = {}
    for (const [key, items] of this.batches) {
      const [shape, mode] = key.split('-') as [Kind, Finish]
      if (!mats[mode])
        mats[mode] =
          mode === 'linen'
            ? new T.MeshLambertMaterial({ map: paint(512, 320, linen), vertexColors: true })
            : mode === 'bark'
              ? new T.MeshLambertMaterial({ map: paint(256, 512, bark) })
              : mode === 'display'
                ? new T.MeshBasicMaterial({ map: wallpaper() })
                : mode === 'glass'
                  ? new T.MeshPhongMaterial({
                      transparent: true,
                      opacity: 0.138,
                      depthWrite: false,
                      shininess: 40,
                      side: T.DoubleSide,
                      specular: 0xeeeeff,
                    })
                  : mode === 'plant'
                    ? new T.MeshPhongMaterial({
                        map: paint(128, 256, venation),
                        vertexColors: true,
                        side: T.DoubleSide,
                        specular: 0x192014,
                        shininess: 25,
                      })
                    : mode === 'petal'
                      ? new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
                      : mode === 'metal'
                        ? new T.MeshPhongMaterial({ shininess: 35, specular: 0x666a72 })
                        : mode === 'glow'
                          ? new T.MeshBasicMaterial()
                          : mode === 'shade'
                            ? new T.MeshBasicMaterial({
                                map: radial(),
                                transparent: true,
                                opacity: 0.32,
                                depthWrite: false,
                                polygonOffset: true,
                                polygonOffsetFactor: -1,
                              })
                            : mode !== 'matte' && this.finishes
                              ? this.finishes.finish(mode)
                              : new T.MeshLambertMaterial()
      const batch = new T.InstancedMesh(geometry(shape), mats[mode], items.length)
      batch.userData.shape = shape
      items.forEach(({ matrix, color }, i) => {
        batch.setMatrixAt(i, matrix)
        batch.setColorAt(i, color)
      })
      batch.receiveShadow = batch.castShadow = !['glass', 'glazing', 'glow', 'shade', 'display'].includes(
        mode,
      )
      if (mode === 'glazing') batch.renderOrder = 2
      if (mode === 'shade') batch.renderOrder = -1
      this.group.add(batch)
    }
    this.batches.clear()
    return this.group
  }
}

export function disposeTree(group: T.Object3D) {
  const seen = new Set<T.Material>()
  const textures = new Set<T.Texture>()
  group.traverse((item) => {
    if (item instanceof T.Mesh || item instanceof T.Points) {
      if (item instanceof T.InstancedMesh) item.dispose()
      else item.geometry.dispose()
      const list = Array.isArray(item.material) ? item.material : [item.material]
      list.forEach((m) => {
        if (seen.has(m)) return
        for (const tex of [m.map, 'aoMap' in m ? m.aoMap : undefined])
          if (tex && !tex.userData.shared && !textures.has(tex)) {
            textures.add(tex)
            tex.dispose()
          }
        m.dispose()
        seen.add(m)
      })
    }
  })
  group.removeFromParent()
}
export function slab(w: number, d: number, h: number, r: number, color: string) {
  const shape = new T.Shape()
  const x = w / 2,
    z = d / 2
  shape.moveTo(-x + r, -z)
  shape.lineTo(x - r, -z)
  shape.quadraticCurveTo(x, -z, x, -z + r)
  shape.lineTo(x, z - r)
  shape.quadraticCurveTo(x, z, x - r, z)
  shape.lineTo(-x + r, z)
  shape.quadraticCurveTo(-x, z, -x, z - r)
  shape.lineTo(-x, -z + r)
  shape.quadraticCurveTo(-x, -z, -x + r, -z)
  const geo = new T.ExtrudeGeometry(shape, {
    depth: h,
    bevelThickness: 0.08,
    bevelSize: 0.08,
    bevelSegments: 3,
    curveSegments: 10,
  })
  geo.rotateX(-Math.PI / 2)
  geo.translate(0, -h - 0.08, 0)
  const mesh = new T.Mesh(geo, new T.MeshLambertMaterial({ color }))
  mesh.receiveShadow = true
  return mesh
}
