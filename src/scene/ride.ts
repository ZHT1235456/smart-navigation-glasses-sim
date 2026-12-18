import { plan } from '../core/route'
import type { Simulator } from '../core/simulator'
import type { LiftPort } from '../core/lift'
import * as T from 'three'
import { Build, paint } from './build'
import { clamp, closestPortal, dist, heading, level, levelsOf, type Pose } from '../core/mall'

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
  group: T.Group
  private doors: T.Mesh[] = []
  private keys: { mesh: T.Mesh; hall: boolean; value: number }[] = []
  private displays: { floor: number; mesh: T.Mesh }[] = []
  constructor(
    readonly port: LiftPort,
    floor: number,
  ) {
    const b = new Build(518)
    const sea = floor >= 6,
      trim = sea ? '#90d5de' : '#d7ac77',
      accent = sea ? '#c5fcff' : '#fff1ca',
      dark = sea ? '#132c43' : '#453630'
    const wall = sea ? '#20415a' : '#875a40'
    const levels = levelsOf(floor)
    const label = (text: string, size = 76) =>
      paint(384, 144, (c) => {
        c.fillStyle = '#141b21'
        c.fillRect(0, 0, 384, 144)
        c.fillStyle = accent
        c.textAlign = 'center'
        c.font = 'bold ' + size + 'px Arial, Microsoft YaHei'
        c.fillText(text, 192, 98)
      })
    const key = (x: number, y: number, z: number, hall: boolean, value: number) => {
      const icon = hall ? (value > 0 ? '▲' : '▼') : level(value)
      const tex = paint(192, 192, (c) => {
        const rim = c.createLinearGradient(38, 12, 141, 181)
        for (const [at, color] of [
          [0, '#fff9e8'],
          [0.23, trim],
          [0.52, '#635a52'],
          [0.73, accent],
          [1, trim],
        ] as const)
          rim.addColorStop(at, color)
        c.fillStyle = rim
        c.beginPath()
        c.arc(96, 96, 90, 0, 2 * Math.PI)
        c.fill()
        const face = c.createLinearGradient(0, 17, 0, 172)
        face.addColorStop(0, '#42474b')
        face.addColorStop(0.65, '#1b2026')
        face.addColorStop(1, '#0a1014')
        c.fillStyle = face
        c.beginPath()
        c.arc(96, 96, 84, 0, 2 * Math.PI)
        c.fill()
        c.lineWidth = 3
        c.strokeStyle = trim
        c.beginPath()
        c.arc(96, 96, 80, 0, 2 * Math.PI)
        c.stroke()
        c.fillStyle = '#fff'
        c.font = 'bold 66px Arial'
        c.textAlign = 'center'
        c.fillText(icon, 96, 118)
      })
      const mesh = b.panel(x, y, z, 0.25, 0.25, tex)
      mesh.material.alphaTest = 0.5
      this.keys.push({ mesh, hall, value })
    }
    // The exterior sill and both faces of the car door share one opening.
    b.box(0, 0.018, -3.5, 3.57, 0.036, 3.6, '#c0b4a2', 'marble')
    b.box(0, 2.8, -3.54, 3.62, 0.14, 3.46, dark)
    b.box(0, 2.716, -3.52, 2.77, 0.025, 2.55, accent, 'glow')
    b.box(0, 1.4, -5.25, 3.62, 2.8, 0.1, wall, 'oak')
    b.box(0, 1.4, -5.17, 1.08, 2.65, 0.11, trim, 'brass')
    b.box(0, 1.4, -5.09, 1, 2.58, 0.08, '#192026', 'metal')
    b.box(0, 2.91, -2.08, 2.53, 0.41, 0.31, dark)
    for (const side of [-1, 1]) {
      b.box(side * 1.17, 1.38, -2.08, 0.14, 2.76, 0.31, trim, 'brass')
      b.box(side * 1.095, 1.38, -1.91, 0.026, 2.72, 0.035, accent, 'glow')
      b.box(side * 1.46, 1.37, -2.27, 0.75, 2.74, 0.075, dark, 'metal')
      b.box(side * 1.78, 1.37, -3.68, 0.12, 2.74, 3.19, wall, 'oak')
      b.box(side * 1.68, 1.68, -3.72, 0.04, 1.57, 2.72, sea ? '#47738b' : '#c39f7e', 'satin')
      b.box(side * 1.58, 0.91, -3.72, 0.083, 0.073, 2.62, trim, 'brass')
      for (let i = 0; i < 8; i++)
        b.box(side * (0.67 + 0.135 * i), 1.37, -5.16, 0.042, 2.74, 0.07, trim, 'brass')
      const door = b.panel(
        side * 0.555,
        1.36,
        -2.13,
        1.106,
        2.72,
        metalPanel(sea ? '#7497a7' : '#b5a99a', '#706c69', sea ? '#bde4f7' : '#dccbb2', side * 42),
      )
      door.material.side = T.DoubleSide
      this.doors.push(door)
    }
    for (let i = 0; i < 4; i++) b.box(0, 0.041, -1.92 - i * 0.064, 2.21, 0.012, 0.023, dark, 'metal')
    b.box(1.51, 1.39, -1.92, 0.38, 0.83, 0.11, trim, 'brass')
    b.box(1.51, 1.39, -1.84, 0.32, 0.77, 0.064, '#192026', 'metal')
    for (const sign of [1, -1])
      if (levels.includes(floor + sign)) key(1.51, 1.39 + sign * 0.16, -1.8, true, sign)
    for (const f of levels) {
      const index = levels.length - 1 - levels.indexOf(f)
      key(index % 2 ? 0.193 : -0.193, sea ? 1.49 : 1.15 + Math.floor(index / 2) * 0.34, -5.035, false, f)
      for (const [y, z] of [
        [2.9, -1.912],
        [2.27, -5.035],
      ])
        this.displays.push({ floor: f, mesh: b.panel(0, y, z, 0.82, 0.31, label(level(f))) })
    }
    b.panel(0, 0.68, -5.036, 0.85, 0.31, label(sea ? '潮 汐 直 梯' : '云 屿 环 廊', 49))
    this.group = b.finish()
    this.group.position.set(port.x, 0, port.z)
    this.group.rotation.y = port.face
  }
  update(s: Simulator) {
    const visit = s.lift?.port.key === this.port.key ? s.lift : undefined
    const guest = s.settings.crowd
      ? s.passengers.find((p) => p.port.key === this.port.key && p.floor === s.truth.floor)
      : undefined
    const open = visit?.open ?? guest?.open ?? 0
    const trip = visit?.crossing ? s.transfer : null
    const t = trip ? clamp((trip.total - trip.left - 1.3) / (trip.total - 2), 0, 1) : 0
    const at = trip ? Math.round(s.truth.floor + (trip.to.floor - s.truth.floor) * smooth(t)) : s.truth.floor
    const waiting = visit && visit.wait > 1.1
    for (const d of this.displays)
      d.mesh.visible = d.floor === (waiting ? s.truth.floor + visit.direction : at)
    this.doors.forEach((m, i) => (m.position.x = (i ? 1 : -1) * (0.555 + smooth(open) * 1.11)))
    for (const k of this.keys) {
      const lit = k.hall
        ? visit && !visit.crossing && visit.direction === k.value
        : trip?.to.floor === k.value
      ;(k.mesh.material as T.MeshBasicMaterial).color.set(
        lit ? '#70ffcb' : !k.hall && k.value === at ? '#777777' : '#ffffff',
      )
    }
  }
  press(s: Simulator, ray: T.Raycaster) {
    if (s.landing?.key !== this.port.key || s.transfer) return false
    for (const k of this.keys) {
      if (k.hall === !!s.lift?.crossing || !ray.intersectObject(k.mesh, false).length) continue
      return k.hall ? s.callLift(k.value) : s.pressFloor(k.value)
    }
    return false
  }
}

// Time the whole circuit in tread intervals. Every ride starts on an
// integer tread, even after walking across a different floor's concourse.
type Stop = { x: number; z: number; y: number }
type Crossing = {
  a: Stop
  b: Stop
  start: number
  end: number
  travel: number
  length: number
  belt: boolean
}
const circuits = new Map<number, Crossing[]>()
function circuit(floor: number, westFirst: boolean) {
  const key = floor * 2 + Number(westFirst)
  const cached = circuits.get(key)
  if (cached) return cached
  const list: Crossing[] = []
  const top = floor === 5,
    other = top ? 4 : floor + 1,
    height = top ? -rise : rise
  let travel = 0
  const add = (a: Stop, b: Stop, belt = false) => {
    const length = dist(a, b)
    if (length < 0.001) return
    const start = list.at(-1)?.end ?? 0
    const end = start + (belt ? count : Math.max(1, Math.round((length * count) / 11.6)))
    list.push({ a, b, start, end, travel, length, belt })
    if (!belt) travel += length
  }
  const flight = (west: boolean, outbound: boolean) => {
    const normal = dimensions(west),
      lower = returnFlight(west)
    const run = top ? lower.length : normal.run
    const start = (top ? lower.head : normal.start) + (0.5 * run) / count
    const lane = (top ? 1 : -1) * (outbound ? 1 : -1) * 1.155
    const at = (axis: number, y: number) => ({
      x: west ? -13 + lane : 17 + axis,
      z: west ? -axis : 1 + lane,
      y,
    })
    return {
      base: at(start, 0),
      head: at(start - run, height),
      lobby: at(west ? 9.5 : 11.55, 0),
      bridge: at(top ? (west ? -2.64 : -10) : -12.18, height),
    }
  }
  const first = flight(westFirst, true),
    second = flight(!westFirst, false)
  const across = (a: Stop, b: Stop, f: number) => {
    const path = plan({ ...a, floor: f }, { ...b, floor: f })
    let last = a
    for (const p of path) {
      const next = { x: p.x, z: p.z, y: a.y }
      add(last, next)
      last = next
    }
    add(last, b)
  }
  add(first.base, first.head, true)
  add(first.head, first.bridge)
  across(first.bridge, second.bridge, other)
  add(second.bridge, second.head)
  add(second.head, second.base, true)
  add(second.base, second.lobby)
  across(second.lobby, first.lobby, floor)
  add(first.lobby, first.base)
  circuits.set(key, list)
  return list
}
export function riderPose(west: boolean, floor: number, time: number, slot: number, size: number) {
  const legs = circuit(floor, west)
  const period = legs[legs.length - 1].end
  const offset = Math.floor((slot * period) / size) + (west ? 9 : 17) + (slot % 3) * 2
  const t = ((time * count) / 10 + offset) % period
  const edge = legs.find((e) => t < e.end)!
  const { a, b, start, end, length, belt } = edge
  const u = (t - start) / (end - start)
  return {
    x: a.x + (b.x - a.x) * u,
    z: a.z + (b.z - a.z) * u,
    y: a.y + (b.y - a.y) * u + 0.034,
    yaw: heading(a, b),
    walk: belt ? 0 : 1,
    travel: edge.travel + (belt ? 0 : length * u),
  }
}
