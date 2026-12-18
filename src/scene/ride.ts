import * as T from 'three'
import { Build, disposeTree, paint } from './build'
import { clamp, closestPortal, level, type Pose } from '../core/mall'

function metalPanel(base: string, dark: string, bright: string, seed: number) {
  return paint(336, 768, (c) => {
    const g = c.createLinearGradient(0, 0, 336, 80)
    for (const [u, v] of [
      [0, dark],
      [0.18, base],
      [0.48, bright],
      [0.59, base],
      [0.91, dark],
      [1, base],
    ] as const)
      g.addColorStop(u, v)
    c.fillStyle = g
    c.fillRect(0, 0, 336, 768)
    for (let j = 0; j < 2100; j++) {
      c.fillStyle = j % 2 ? '#2c17090d' : '#fff6dc20'
      const p = Math.abs(Math.sin((j + seed) * 762.7129))
      c.fillRect(((p * 22277) % 1) * 336, ((p * 1127) % 1) * 768 - 106, 0.65, 91 + p * 160)
    }
    const light = c.createLinearGradient(0, 0, 0, 768)
    light.addColorStop(0, '#ffffe3a7')
    light.addColorStop(0.24, '#fff1be1e')
    light.addColorStop(0.48, '#fffbed00')
    light.addColorStop(1, '#3824095c')
    c.fillStyle = light
    c.fillRect(0, 0, 336, 768)
  })
}

const smooth = (u: number) => u * u * (3 - 2 * u)
const count = 39
export const rise = 5.67
export const dimensions = (west: boolean) => (west ? { start: 7.21, run: 10.4 } : { start: 9.37, run: 11.74 })

// The upper return flight lands on the north edge of the 4F bridge west
// of centre. The east pair descends to a separate cantilevered landing.
// Travel itself uses the pair on the lower floor.
export function returnFlight(west: boolean) {
  const { start, run } = dimensions(west)
  const head = start - 0.593
  const foot = west ? -1.43 : start - run
  return { head, foot, length: head - foot, end: foot - (west ? 1.313 : 1.653), half: 2.276 }
}
export function aperture(west: boolean) {
  const { head, end, half } = returnFlight(west)
  return west
    ? { left: -13 - half, right: -13 + half, back: -head, front: -end }
    : { left: 17 + end, right: 17 + head, back: 1 - half, front: 1 + half }
}

// Grooves run parallel to travel on the treads and up the risers. Fade
// to the average metal colour once a groove falls below a screen pixel.
function stepMaterial() {
  const material = new T.MeshPhongMaterial({ specular: 0x595c5c, shininess: 34 })
  material.onBeforeCompile = (s) => {
    s.vertexShader =
      'varying vec3 vTread; varying float vTop;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
       #include <begin_vertex>
       vTread = position;
       vTop = normal.y;
    `,
      )
    s.fragmentShader =
      'varying vec3 vTread; varying float vTop;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `
       #include <color_fragment>
       float across=abs(vTread.z);
       float rib=(vTread.z+.5)*147.;
       float ridge=1.-smoothstep(.154,.387,abs(fract(rib)-.5));
       float grooves=mix(ridge,.5,smoothstep(.31,.89,fwidth(rib)));
       float along=mix(vTread.y,vTread.x,step(.72,vTop))+.5;
       float inset=smoothstep(.005,.122,along);
       vec3 metal=diffuseColor.rgb*(.64+.89*grooves)*(.67+.33*inset);
       float side=step(.466,across)*(1.-step(.484,across))*step(.7,vTop);
       metal=mix(metal,vec3(.73,.45,.053)*(.61+.46*grooves),side);
       float painted=step(.36,diffuseColor.r);
       diffuseColor.rgb=mix(metal,diffuseColor.rgb,painted);
    `,
      )
  }
  return material
}

// Two atria, each with a separate ascending and descending belt. One batch
// per belt includes both the metal tread and the narrow painted nosing.
export class Treads {
  readonly group = new T.Group()
  private geometry = new T.BoxGeometry(1, 1, 1)
  private material = stepMaterial()
  private belts: { west: boolean; lane: number; mesh: T.InstancedMesh }[] = []
  private m = new T.Matrix4()
  private previous = -1
  private descending = false
  constructor() {
    for (const west of [true, false])
      for (const lane of [-1, 1]) {
        const mesh = new T.InstancedMesh(this.geometry, this.material, 2 * (count + 1))
        mesh.position.set(west ? -13 : 17, 0, west ? 0 : 1)
        mesh.rotation.y = west ? Math.PI / 2 : 0
        mesh.receiveShadow = true
        mesh.boundingSphere = new T.Sphere(new T.Vector3(2, 2.8, 0), 9.3)
        mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
        for (let i = 0; i <= count; i++) {
          mesh.setColorAt(2 * i, new T.Color(0x666b71))
          mesh.setColorAt(2 * i + 1, new T.Color(0xe8b54f))
        }
        this.belts.push({ west, lane, mesh })
        this.group.add(mesh)
      }
  }
  update(floor: number, time: number) {
    const top = floor === 5
    if (time === this.previous && top === this.descending) return
    this.previous = time
    this.descending = top
    for (const { mesh, west, lane } of this.belts) {
      const normal = dimensions(west),
        lower = returnFlight(west)
      const run = top ? lower.length : normal.run
      const start = top ? lower.head : normal.start
      mesh.boundingSphere!.center.y = top ? -2.83 : 2.83
      const pitch = run / count
      const travel = (time * count) / 10
      const phase = lane === (top ? 1 : -1) ? travel - Math.floor(travel) : 1 - (travel - Math.floor(travel))
      for (let i = 0; i <= count; i++) {
        const t = i + phase
        const x = start - (t - 0.5) * pitch
        const y = (top ? -rise : rise) * Math.min(1, t / count)
        const z = lane * 1.155
        this.m.makeScale(pitch + 0.008, 0.259, 1.913).setPosition(x, y - 0.13, z)
        mesh.setMatrixAt(2 * i, this.m)
        this.m.makeScale(0.029, 0.019, 1.827).setPosition(x + pitch * 0.5 - 0.021, y + 0.003, z)
        mesh.setMatrixAt(2 * i + 1, this.m)
      }
      mesh.instanceMatrix.needsUpdate = true
    }
  }
  dispose() {
    this.group.removeFromParent()
    this.geometry.dispose()
    this.material.dispose()
    for (const { mesh } of this.belts) mesh.dispose()
  }
}
export function escalatorPose(exit: Pose, up: boolean, t: number) {
  const west = closestPortal(exit).key === 'escalatorWest'
  const progress = up ? t : 1 - t
  const lane = up ? -1.155 : 1.155
  const { start, run } = dimensions(west)
  const depth = progress * run
  return {
    x: west ? -13 + lane : 17 + start - depth,
    y: 1.69 + rise * progress,
    z: west ? -start + depth : 1 + lane,
    yaw: west ? (up ? Math.PI : 0) : ((up ? -1 : 1) * Math.PI) / 2,
    pitch: up ? 0.088 : -0.246,
  }
}

export class LiftInterior {
  private scene = new T.Scene()
  private doors: T.Mesh[] = []
  private signs: T.Mesh[] = []
  constructor(sea = false) {
    const b = new Build(318)
    this.scene.background = new T.Color('#ded1c1')
    const sun = new T.DirectionalLight(0xfff2d5, 1.6)
    sun.position.set(-0.71, 3.2, 1.2)
    this.scene.add(sun, new T.HemisphereLight(0xfffcef, 0xe7dccc, 2.08))
    const bronze = '#b5986e',
      trim = '#665747',
      light = '#fff5d0'
    b.box(0, 1.38, -1.71, 3, 2.78, 0.09, '#dcc7a3')
    b.box(0, -0.032, 0, 2.7, 0.055, 3.4, '#ccbeab')
    b.box(0, 2.73, 0, 2.7, 0.07, 3.4, '#f6eee0')
    for (let i = -3; i <= 3; i++) b.box(i * 0.31, 2.672, -0.15, 0.21, 0.036, 2.38, light, 'glow')
    b.box(0, 2.428, -1.313, 2.69, 0.551, 0.089, bronze, 'metal')
    b.box(0, 2.396, -1.237, 0.808, 0.298, 0.038, '#423b37')
    b.box(0, 2.675, -1.204, 2.46, 0.02, 0.161, light, 'glow')
    b.box(0, 2.149, -1.253, 1.773, 0.044, 0.137, trim)
    b.box(0, 2.136, -1.202, 1.736, 0.014, 0.028, light, 'glow')
    b.panel(
      0,
      1.135,
      -1.665,
      2.582,
      2.236,
      paint(768, 636, (c) => {
        c.fillStyle = '#e1cbb0'
        c.fillRect(0, 0, 768, 636)
        for (let i = 0; i < 9; i++) {
          c.fillStyle = i % 2 ? '#a88870' : '#c4a383'
          c.fillRect(i * 96, 0, 35, 636)
        }
        c.fillStyle = '#6f4529'
        c.fillRect(110, 166, 548, 178)
        c.fillStyle = '#fff4dc'
        c.textAlign = 'center'
        c.font = 'bold 51px "Microsoft YaHei"'
        c.fillText(sea ? '澜 汀 水 族 馆' : '云 屿 环 廊', 384, 248)
        c.font = '23px Arial'
        c.fillText(sea ? 'T I D A L   H A L L' : 'I S L E    A R C', 384, 298)
        c.fillStyle = '#f9e4c1'
        c.fillRect(0, 516, 768, 120)
      }),
    )
    for (const side of [-1, 1]) {
      this.doors.push(
        b.panel(
          side * 0.404,
          1.069,
          -1.354,
          0.801,
          2.136,
          metalPanel('#b5a99a', '#827872', '#dccbb2', side * 42),
        ),
      )
      b.panel(side * 1.081, 1.35, -1.221, 0.523, 2.7, metalPanel('#a28b70', '#74634d', '#c7ac85', 584 + side))
      b.box(side * 0.837, 1.07, -1.265, 0.049, 2.14, 0.153, trim)
      b.box(side * 0.864, 1.07, -1.189, 0.017, 2.144, 0.022, light, 'glow')
      b.at(1.335 * side, 0, (-side * Math.PI) / 2, () => {
        b.box(0, 1.345, 0, 3.42, 2.69, 0.087, '#996949')
        for (let j = -11; j <= 11; j++) b.box(j * 0.145, 1.35, 0.041, 0.021, 2.7, 0.023, '#714e35')
        b.box(0, 2.57, 0.066, 3.16, 0.061, 0.08, light, 'glow')
        b.box(0, 1.46, 0.071, 3.1, 1.85, 0.047, '#996c4f')
        b.box(0, 0.86, 0.154, 2.41, 0.068, 0.071, bronze, 'metal')
        for (const s of [-1, 1]) b.box(s * 0.99, 0.86, 0.103, 0.045, 0.05, 0.085, trim)
      })
      const controls = paint(224, 834, (c) => {
        c.fillStyle = '#443b36'
        c.fillRect(0, 0, 224, 834)
        c.strokeStyle = '#dac7a7'
        c.lineWidth = 2
        c.strokeRect(9, 9, 206, 816)
        c.textAlign = 'center'
        c.fillStyle = '#fff2d7'
        c.font = 'bold 29px Arial'
        c.fillText(sea ? 'TIDAL' : 'ISLE ARC', 112, 67)
        c.font = '17px "Microsoft YaHei"'
        c.fillText(sea ? '澜 汀 水 族 馆' : '云 屿 环 廊', 112, 104)
        for (let f = 0; f < (sea ? 2 : 6); f++) {
          const i = (sea ? 1 : 5) - f,
            x = 66 + (i % 2) * 92,
            y = 218 + Math.floor(i / 2) * 138
          c.beginPath()
          c.arc(x, y, 33, 0, Math.PI * 2)
          c.stroke()
          c.font = 'bold 25px Arial'
          c.fillText(level(sea ? f + 6 : f), x, y + 8)
        }
        c.fillStyle = '#d6c3a6'
        c.fillRect(38, 595, 148, 2)
        c.font = '21px "Microsoft YaHei"'
        c.fillText('◀ ▶    ▶ ◀', 112, 671)
        c.font = '18px "Microsoft YaHei"'
        c.fillText('请留意脚下', 112, 765)
      })
      b.panel(side * 1.069, 1.34, -1.195, 0.278, 1.076, controls)
    }
    for (let floor = 0; floor < (sea ? 2 : 6); floor++) {
      const tex = paint(396, 144, (c) => {
        c.fillStyle = '#332e2d'
        c.fillRect(0, 0, 396, 144)
        c.fillStyle = '#ffe8b5'
        c.font = 'bold 90px Arial'
        c.textAlign = 'center'
        c.fillText(level(sea ? floor + 6 : floor), 194, 104)
      })
      this.signs.push(b.panel(0, 2.395, -1.211, 0.776, 0.264, tex))
    }
    this.scene.add(b.finish())
  }
  render(
    renderer: T.WebGLRenderer,
    camera: T.PerspectiveCamera,
    from: number,
    to: number,
    left: number,
    total: number,
  ) {
    const open = 1 - smooth(clamp(Math.min(left, total - left) / 2.4, 0, 1))
    this.doors.forEach((mesh, i) => {
      mesh.position.x = (i === 0 ? -1 : 1) * (0.404 + open * 0.79)
    })
    const t = clamp((total - left - 3) / (total - 6), 0, 1)
    const at = Math.round(from + (to - from) * smooth(t))
    this.signs.forEach((m, i) => {
      m.visible = i === (at >= 6 ? at - 6 : at)
    })
    camera.position.set(0, 1.61 + Math.sin(Math.PI * 2 * t) * 0.009, 0.59)
    camera.rotation.set(0.022, 0, 0, 'YXZ')
    camera.updateMatrixWorld()
    renderer.render(this.scene, camera)
  }
  dispose() {
    disposeTree(this.scene)
  }
}
