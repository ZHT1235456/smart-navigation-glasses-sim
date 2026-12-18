import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { Build, paint, disposeTree } from './build'
import { ArcadeRound, dolls, bin, ease, type Machine } from '../core/arcade'
import { dist, type Vec } from '../core/mall'
import type { Block } from '../core/layout'

const honey = '#f8bd57',
  ivory = '#fff6df',
  ink = '#382a33',
  coral = '#ed8068'
import { coats, colors, drawMascot } from './mascot'

export function cabinet(b: Build, r: Block) {
  const catchGame = r.type === 'claw'
  const base = catchGame ? '#e47865' : '#6c8abe'
  const edge = catchGame ? '#b74042' : '#414e86'
  const lit = catchGame ? '#ffedb7' : '#c7f3ff'
  const title = catchGame ? '星团抓娃娃' : '记忆翻牌'
  const lightbox = paint(1024, 200, (c) => {
    const g = c.createLinearGradient(0, 0, 1024, 40)
    g.addColorStop(0, base)
    g.addColorStop(0.5, edge)
    g.addColorStop(1, base)
    c.fillStyle = g
    c.fillRect(0, 0, 1024, 200)
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillStyle = ivory
    c.font = '900 103px "Microsoft YaHei", sans-serif'
    c.fillText(title, 512, 83)
    c.font = 'bold 26px Arial'
    c.fillStyle = lit
    c.fillText(catchGame ? 'S T A R   C A T C H E R' : 'M E M O R Y   P A I R S', 512, 164)
    for (const x of [87, 934]) {
      c.beginPath()
      for (let i = 0; i < 10; i++) {
        const radius = i % 2 ? 27 : 54
        const a = Math.PI * (i * 0.2 - 0.5)
        c.lineTo(x + Math.cos(a) * radius, 100 + Math.sin(a) * radius)
      }
      c.fillStyle = honey
      c.fill()
      for (let i = 0; i < 3; i++) {
        c.beginPath()
        c.arc(x + (x > 512 ? -96 : 96), 72 + 28 * i, 5, 0, Math.PI * 2)
        c.fillStyle = ivory
        c.fill()
      }
    }
  })
  b.shade(0, 0.01, 3.2, 2.5, 0.048)
  b.form('round', 0, 0.18, 0, 2.16, 0.265, 1.423, edge, 'lacquer')
  b.form('round', 0, 0.442, 0, 2.18, 0.565, 1.46, base, 'lacquer')
  b.form('round', 0, 0.653, 0, 2.186, 0.087, 1.488, ivory)
  b.form('round', 0, 0.707, 0, 2.19, 0.044, 1.49, lit, 'glow')
  b.form('round', 0, 1.44, -0.667, 2.1, 1.77, 0.142, edge, 'lacquer')
  b.form('round', 0, 2.38, 0, 2.2, 0.432, 1.524, ivory, 'lacquer')
  b.form('round', 0, 2.14, 0, 2.182, 0.113, 1.525, base, 'lacquer')
  b.form('round', 0, 2.59, 0, 2.106, 0.088, 1.446, base, 'lacquer')
  for (const s of [-1, 1]) {
    b.panel(0, 2.377, s * 0.766, 2.054, 0.36, lightbox, s === 1 ? 0 : Math.PI)
    for (const end of [-1, 1]) {
      b.form('round', s * 1.024, 1.431, end * 0.677, 0.105, 1.513, 0.131, base, 'lacquer')
      b.form('round', s * 1.024, 1.432, end * 0.75, 0.035, 1.451, 0.02, lit, 'glow')
    }
    b.box(s * 1.035, 1.431, 0, 0.011, 1.45, 1.34, catchGame ? '#c6e3f1' : edge, catchGame ? 'glass' : 'matte')
    b.box(s * 0.83, 2.047, 0, 0.075, 0.038, 1.34, lit, 'glow')
  }
  const sky = paint(840, 616, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 616)
    g.addColorStop(0, catchGame ? '#526498' : '#2a3557')
    g.addColorStop(1, catchGame ? '#f6bf9d' : '#485784')
    c.fillStyle = g
    c.fillRect(0, 0, 840, 616)
    for (let j = 0; j < 64; j++) {
      c.fillStyle = j % 2 ? '#ffead8' : '#ffffff80'
      c.beginPath()
      c.arc((j * 113) % 840, (j * j * 67) % 616, 1 + (j % 4), 0, 2 * Math.PI)
      c.fill()
    }
    for (const x of [44, 374, 691]) {
      for (let j = 0; j < 4; j++) {
        c.beginPath()
        c.fillStyle = '#ffe8d4'
        c.arc(x + j * 47, 600 + 45 * Math.cos(j * 1.54 + x), 75, 0, 2 * Math.PI)
        c.fill()
      }
    }
    if (catchGame) {
      c.fillStyle = '#fff3ba'
      c.beginPath()
      c.arc(681, 154, 86, 0, Math.PI * 2)
      c.fill()
    }
  })
  b.panel(0, 1.396, -0.583, 2, 1.411, sky)
  for (let i = -9; i <= 9; i++) b.ball(i * 0.105, 2.143, 0.769, 0.039, 0.039, 0.02, i % 2 ? lit : honey)
  if (catchGame) {
    b.box(0, 1.42, 0.691, 1.999, 1.393, 0.006, '#fffbe9', 'glass')
    for (const s of [-1, 1]) {
      b.box(0, 2.057, s * 0.518, 1.937, 0.044, 0.05, '#83829b', 'metal')
      b.form('round', bin.x + s * 0.214, 0.766, bin.z, 0.023, 0.134, 0.486, ivory)
      b.form('round', bin.x, 0.765, bin.z + s * 0.23, 0.445, 0.134, 0.02, ivory)
    }
    b.box(bin.x, 0.735, bin.z, 0.417, 0.025, 0.452, ink)
    b.form('round', bin.x, 0.398, 0.737, 0.442, 0.289, 0.04, ivory)
    b.form('round', bin.x, 0.398, 0.761, 0.401, 0.252, 0.015, edge)
    b.form('round', bin.x, 0.386, 0.776, 0.37, 0.201, 0.012, ink)
    b.form('round', 0.226, 0.724, 0.755, 1.252, 0.113, 0.382, ivory, 'lacquer')
    b.tube(0.013, 0.845, 0.844, 0.02, 0.148, ink, 'metal')
    b.tube(0.013, 0.789, 0.844, 0.081, 0.03, ink)
    b.ball(0.013, 0.932, 0.844, 0.119, 0.119, 0.119, coral)
    b.tube(0.543, 0.787, 0.821, 0.095, 0.044, ink)
    b.tube(0.543, 0.811, 0.821, 0.084, 0.05, honey, 'glow')
    b.tube(0.543, 0.842, 0.821, 0.056, 0.017, coral)
  } else {
    b.box(0, 1.397, 0.43, 2.02, 1.393, 0.098, edge)
    b.panel(0, 1.395, 0.482, 1.983, 1.363, sky)
  }
  const label = paint(512, 116, (c) => {
    c.fillStyle = edge
    c.fillRect(0, 0, 512, 116)
    c.font = 'bold 50px "Microsoft YaHei", sans-serif'
    c.fillStyle = ivory
    c.textAlign = 'center'
    c.fillText(catchGame ? '每 局 五 爪' : '找 出 六 对', 256, 77)
  })
  b.panel(catchGame ? 0.194 : 0, 0.417, 0.739, 0.85, 0.196, label)
  for (let i = -6; i <= 6; i++) b.ball(i * 0.151, 0.189, 0.738, 0.032, 0.032, 0.022, ivory)
}

// The same six little mascots appear as plush toys and as card illustrations.
function plush(id: number) {
  const b = new Build(45 + id)
  const coat = coats[id],
    accent = colors[id]
  const ball = (x: number, y: number, z: number, w: number, h: number, d: number, color = coat, tilt = 0) =>
    b.form('ball', x, y, z, w, h, d, color, 'matte', 0, 0, tilt)
  ball(0, 0.005, 0, 0.237, 0.244, 0.21)
  ball(0, -0.004, 0.074, 0.163, 0.173, 0.082, ivory)
  ball(0, 0.127, 0.004, 0.317, 0.259, 0.262)
  for (const s of [-1, 1]) {
    if (id === 0) {
      ball(s * 0.074, 0.266, 0, 0.073, 0.174, 0.063, coat, -s * 0.27)
      ball(s * 0.074, 0.274, 0.028, 0.038, 0.126, 0.022, '#f5a6ae', -s * 0.27)
    } else if (id === 2) {
      ball(s * 0.118, 0.221, 0, 0.119, 0.108, 0.086)
      ball(s * 0.118, 0.221, 0.036, 0.068, 0.064, 0.021, '#f0bc94')
    } else if (id === 1 || id === 5) {
      ball(s * 0.102, 0.221, 0.013, 0.101, 0.139, 0.089, coat, -0.35 * s)
      ball(s * 0.102, 0.228, 0.041, 0.065, 0.094, 0.047, '#ffc5b2', -0.35 * s)
    } else if (id === 3) {
      ball(s * 0.054, 0.275, 0, 0.137, 0.058, 0.047, accent, s * 0.4)
    } else ball(0.016 * s, 0.253, 0.013, 0.034, 0.083, 0.032, accent, -0.42 * s)
    ball(s * 0.055, 0.13, 0.128, 0.025, 0.031, 0.014, ink)
    ball(s * 0.055 - 0.003, 0.136, 0.136, 0.008, 0.009, 0.004, ivory)
    ball(s * 0.085, 0.107, 0.115, 0.037, 0.018, 0.015, '#ff9895')
    ball(s * 0.073, -0.074, 0.047, 0.095, 0.083, 0.117, id === 4 ? accent : coat)
    ball(s * 0.117, 0.005, 0.036, 0.084, 0.113, 0.077, id === 3 ? accent : coat, -s * 0.739)
    ball(s * 0.028, 0.035, 0.108, 0.072, 0.044, 0.028, accent, s * 0.29)
  }
  ball(0, 0.096, 0.128, 0.075, 0.051, 0.031, ivory)
  ball(0, 0.111, 0.148, 0.028, 0.016, 0.013, id === 4 ? '#ed813f' : ink)
  ball(0, 0.034, 0.119, 0.028, 0.029, 0.02, honey)
  const result = b.finish()
  result.traverse((e) => {
    e.castShadow = false
  })
  return result
}
function card(id: number) {
  return paint(256, 234, (c) => {
    c.fillStyle = id < 0 ? '#556eaa' : '#fff5e3'
    c.fillRect(0, 0, 256, 234)
    c.lineWidth = 5
    c.strokeStyle = id < 0 ? '#98c2ec' : colors[id]
    c.beginPath()
    c.roundRect(10, 10, 236, 214, 20)
    c.stroke()
    c.save()
    c.translate(128, 104)
    drawMascot(c, id)
    if (id < 0) {
      c.restore()
      return
    }
    c.fillStyle = ink
    c.textAlign = 'center'
    c.font = 'bold 28px "Microsoft YaHei", sans-serif'
    c.fillText(dolls[id], 0, 100)
    c.restore()
  })
}
function grabber() {
  const group = new T.Group()
  const metal = new T.MeshPhongMaterial({ color: 0x797888, specular: 0xd7ddef, shininess: 30 })
  const steel = new T.MeshPhongMaterial({ color: 0xddd9dc, specular: 0xffffff, shininess: 31 })
  const head = new T.Mesh(new T.CylinderGeometry(0.089, 0.074, 0.139, 24), steel)
  const band = new T.Mesh(
    new T.CylinderGeometry(0.093, 0.093, 0.036, 24),
    new T.MeshPhongMaterial({ color: 0xe35f4c }),
  )
  group.add(head, band)
  const claws: T.Group[] = []
  for (let i = 0; i < 3; i++) {
    const holder = new T.Group(),
      finger = new T.Group()
    group.add(holder)
    holder.add(finger)
    holder.rotation.y = (i * Math.PI * 2) / 3 + 0.51
    finger.position.set(0.056, -0.046, 0)
    const rail = new T.CatmullRomCurve3([
      new T.Vector3(),
      new T.Vector3(0.105, -0.096, 0),
      new T.Vector3(0.126, -0.22, 0),
      new T.Vector3(0.032, -0.313, 0),
    ])
    const beam = new T.Mesh(new T.TubeGeometry(rail, 16, 0.013, 8, false), metal)
    const tip = new T.Mesh(new T.SphereGeometry(0.022, 10, 8), steel)
    tip.position.copy(rail.getPoint(1))
    finger.add(beam, tip)
    claws.push(finger)
  }
  return { group, claws }
}

export class MachineView {
  group = new T.Group()
  private active?: ArcadeRound
  private display: ArcadeRound
  private objects: T.Object3D[] = []
  private pieces = new T.Group()
  private grab?: ReturnType<typeof grabber>
  private wire?: T.Mesh
  private cross?: T.Mesh
  private led = new T.MeshBasicMaterial({ color: 0xffdc82 })
  private highlight?: T.Mesh
  constructor(readonly machine: Machine) {
    const m = machine
    this.group.rotation.y = m.face
    this.group.position.set(m.center.x, 0, m.center.z)
    this.group.add(this.pieces)
    this.display = new ArcadeRound(m, 11023 + m.door.floor)
    if (m.kind === 'claw') {
      this.grab = grabber()
      this.group.add(this.grab.group)
      this.wire = new T.Mesh(
        new T.CylinderGeometry(0.009, 0.009, 1, 12),
        new T.MeshPhongMaterial({ color: 0x363441 }),
      )
      this.cross = new T.Mesh(
        new T.BoxGeometry(0.055, 0.038, 1.198),
        new T.MeshPhongMaterial({ color: 0x9095a8 }),
      )
      this.highlight = new T.Mesh(new T.TorusGeometry(0.169, 0.011, 8, 50), this.led)
      this.highlight.rotation.x = -Math.PI / 2
      this.group.add(this.highlight, this.wire, this.cross)
    } else {
      this.highlight = new T.Mesh(new RoundedBoxGeometry(0.468, 0.436, 0.027, 3, 0.025), this.led)
      this.group.add(this.highlight)
    }
    this.setup(this.display)
    this.update(0, m.eye)
  }
  private setup(round: ArcadeRound) {
    disposeTree(this.pieces)
    this.pieces = new T.Group()
    this.group.add(this.pieces)
    if (this.machine.kind === 'claw') {
      this.objects = round.toys.map((toy) => {
        const p = plush(toy.kind)
        this.pieces.add(p)
        return p
      })
    } else {
      const covers = [-1, ...dolls.map((_, i) => i)].map(card)
      const geo = new RoundedBoxGeometry(0.433, 0.397, 0.043, 3, 0.021)
      const backing = new T.MeshPhongMaterial({ color: 0xffedc6 })
      const plane = new T.PlaneGeometry(0.415, 0.38)
      const mats = covers.map((map) => new T.MeshBasicMaterial({ map }))
      this.objects = round.cards.map((tile, i) => {
        const item = new T.Mesh(geo, backing)
        const back = new T.Mesh(plane, mats[0])
        const face = new T.Mesh(plane, mats[tile.kind + 1])
        back.position.z = 0.023
        face.position.z = -0.023
        face.rotation.y = Math.PI
        item.add(back, face)
        item.position.set(((i % 4) - 1.5) * 0.472, 1.417 + (1 - Math.floor(i / 4)) * 0.441, 0.576)
        this.pieces.add(item)
        return item
      })
    }
  }
  update(time: number, eye: Vec, game?: ArcadeRound) {
    if (game?.machine !== this.machine) game = undefined
    if (this.active !== game) {
      this.active = game
      this.setup(game ?? this.display)
    }
    this.group.visible = !!game || dist(this.machine.center, eye) < 32
    if (!this.group.visible) return
    const round = game ?? this.display
    this.highlight!.visible = !!game && !round.done
    if (this.machine.kind === 'match') {
      this.objects.forEach((o, i) => {
        const card = round.cards[i]
        const t = game ? ease(card.face) : ease(0.5 + Math.cos(0.92 * time - i * 0.44) * 1.92)
        o.rotation.y = Math.PI * t
        o.position.z = 0.576 + Math.sin(t * Math.PI) * 0.125
        const scale = card.found ? 0.897 : 1
        o.scale.setScalar(scale)
        if (i === round.cursor) this.highlight!.position.set(o.position.x, o.position.y, 0.551)
      })
      return
    }
    const g = this.grab!,
      wire = this.wire!,
      cross = this.cross!
    if (!game) round.setAim(0.41 * Math.sin(time * 0.58), 0.16 * Math.cos(time * 0.68))
    const p = round.pose()
    g.group.position.set(p.x, p.y, p.z)
    g.group.rotation.z = p.toy.tilt * -0.24
    for (const finger of g.claws) finger.rotation.z = 0.254 - p.closed * 0.603
    wire.position.set(p.x, (2.036 + p.y) / 2, p.z)
    wire.scale.y = 2.036 - p.y
    cross.position.set(p.x, 2.023, 0)
    const target = round.aligned
    this.led.color.set(target < 0 ? 0xff784a : 0x70ffdc)
    this.highlight!.visible = !!game && round.phase === 'aim'
    this.highlight!.position.set(round.target.x, 1.093 + 0.011 * Math.sin(time * 4), round.target.z)
    this.objects.forEach((o, i) => {
      const toy = round.toys[i]
      const held = p.held === i
      o.visible = !toy.won
      if (held) o.position.set(p.toy.x, p.toy.y, p.toy.z)
      else o.position.set(toy.x, 0.847, toy.z)
      o.rotation.set(-0.06, Math.sin(i * 35) * 0.42, held ? p.toy.tilt : Math.sin(93 * i) * 0.116)
    })
  }
  pick(ray: T.Ray) {
    const local = ray.clone().applyMatrix4(this.group.matrixWorld.clone().invert())
    if (this.machine.kind === 'claw') {
      // Cursor rays and the moving ring use the same height as the toy faces.
      const p = local.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), -1.093), new T.Vector3())
      if (p && Math.abs(p.x) < 1.1 && Math.abs(p.z) < 0.88) return { x: p.x, z: p.z, tile: -1 }
    } else {
      const p = local.intersectPlane(new T.Plane(new T.Vector3(0, 0, 1), -0.598), new T.Vector3())
      if (p) {
        const index = this.objects.findIndex(
          (o) => Math.abs(o.position.x - p.x) < 0.236 && Math.abs(o.position.y - p.y) < 0.22,
        )
        if (index >= 0) return { x: p.x, z: p.z, tile: index }
      }
    }
  }
  dispose() {
    disposeTree(this.group)
  }
}
