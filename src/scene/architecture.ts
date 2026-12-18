import * as T from 'three'
import { ceilingCoves, stoneBorders, litStone, floorIllumination, underCove } from './concourse'
import { seasonal, southGate, washroom, mural } from './entrances'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { Build, paint, type BatchDetail } from './build'
import { bridgeAperture, overheadBridge } from './balustrade'
import { decks, type BayWall } from '../core/layout'
import { lowerCeiling } from './lowerHall'
import { level, THEMES } from '../core/mall'
import { atria, galleryDeck, upperArcade, levelsAbove, roofHeight, haloHeight } from './galleries'

const foil = '#bc9459',
  cream = '#fff9e9',
  lit = '#fff3ca'
export function paving(floor: number, width = 126): T.BufferGeometry {
  if (floor <= 1) return new T.PlaneGeometry(width, 94)
  const shape = new T.Shape()
  shape.moveTo(-width / 2, -47)
  shape.lineTo(-width / 2, 47)
  shape.lineTo(width / 2, 47)
  shape.lineTo(width / 2, -47)
  shape.closePath()
  // Cut each panel on the actual exclusion polygon. The two halves of
  // the west void leave a continuous load-bearing rim under the bridge.
  for (const block of decks[floor].blocks) {
    if (block.type !== 'voidW' && block.type !== 'voidE') continue
    const path = new T.Path(block.poly.map((p) => new T.Vector2(p.x, -p.z)))
    path.closePath()
    shape.holes.push(path)
  }
  if (decks[floor].bridge) {
    const { left, right, front, back } = bridgeAperture
    const path = new T.Path()
    path.moveTo(left, -front)
    path.lineTo(right, -front)
    path.lineTo(right, -back)
    path.lineTo(left, -back)
    path.closePath()
    shape.holes.push(path)
  }
  const geometry = new T.ShapeGeometry(shape)
  const pos = geometry.getAttribute('position'),
    uv = geometry.getAttribute('uv')
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / width + 0.5, pos.getY(i) / 94 + 0.5)
  return geometry
}
export function makeReflector(details: BatchDetail, reflectCrowd: (enabled: boolean) => void) {
  const glass = new Reflector(new T.PlaneGeometry(124, 94), {
    textureWidth: 512,
    textureHeight: 288,
    clipBias: 0.002,
    multisample: 0,
    color: 0x858585,
  })
  const mat = glass.material as T.ShaderMaterial
  mat.transparent = true
  mat.depthWrite = false
  mat.fragmentShader = mat.fragmentShader
    .replace(
      'vec4 base = texture2DProj( tDiffuse, vUv );',
      `
    vec2 q = vUv.xy/vUv.w;
    // Four bilinear samples approximate a 3 by 3 low-pass filter.
    vec2 d=vec2(.00146,.00517);
    vec4 base=(texture2D(tDiffuse,q+d)+texture2D(tDiffuse,q-d)
              +texture2D(tDiffuse,q+d*vec2(-1.,1.))+texture2D(tDiffuse,q+d*vec2(1.,-1.)))*.25;
  `,
    )
    .replace('blendOverlay( base.rgb, color ), 1.0', 'blendOverlay( base.rgb, color ), 0.21')
  glass.rotation.x = -Math.PI / 2
  glass.position.y = 0.031
  // A blurred reflection can be reprojected on the ground for a few frames.
  // Refresh on a sharp turn, major translation, a floor switch or resize.
  const refresh = glass.onBeforeRender
  const lastPosition = new T.Vector3(),
    lastRotation = new T.Quaternion()
  let lastTime = -Infinity
  glass.onBeforeRender = function (...args) {
    const camera = args[2],
      now = performance.now()
    if (
      !glass.forceUpdate &&
      now - lastTime < 67 &&
      lastPosition.distanceToSquared(camera.position) < 0.03 &&
      lastRotation.angleTo(camera.quaternion) < 0.045
    )
      return
    lastPosition.copy(camera.position)
    lastRotation.copy(camera.quaternion)
    lastTime = now
    details.reflection(true)
    try {
      reflectCrowd(true)
      refresh.apply(glass, args)
    } finally {
      reflectCrowd(false)
      details.reflection(false)
    }
    glass.forceUpdate = false
  }
  glass.renderOrder = -5
  return glass
}
export function baseFloor(b: Build, f: number) {
  const tex = paint(1024, 1024, (c) => {
    for (let x = 0; x < 4; x++)
      for (let j = 0; j < 4; j++) {
        const v = 198 + Math.floor(9 * b.random())
        const g = c.createLinearGradient(x * 256, j * 256, x * 256 + 170, j * 256 + 230)
        g.addColorStop(0, 'rgb(' + v + ',' + (v - 2) + ',' + (v - 7) + ')')
        g.addColorStop(1, 'rgb(' + (v + 8) + ',' + (v + 5) + ',' + (v - 1) + ')')
        c.fillStyle = g
        c.fillRect(x * 256, j * 256, 256, 256)
        c.strokeStyle = '#aaa79f'
        c.lineWidth = 2
        c.strokeRect(x * 256, j * 256, 256, 256)
        c.strokeStyle = '#f1ede1'
        c.lineWidth = 0.8
        c.strokeRect(x * 256 + 1, j * 256 + 1, 254, 254)
      }
    for (let i = 0; i < 88000; i++) {
      c.fillStyle = b.random() < 0.5 ? '#61584d28' : '#fffffe3a'
      c.fillRect(b.random() * 1024, b.random() * 1024, b.random() * 2.4, 1.25)
    }
    for (let i = 0; i < 50; i++) {
      let x = b.random() * 1024,
        y = b.random() * 1024
      c.beginPath()
      c.moveTo(x, y)
      for (let j = 0; j < 20; j++) {
        x += b.random() * 19 - 2
        y += b.random() * 9 - 3
        c.lineTo(x, y)
      }
      c.strokeStyle = i % 2 ? '#fff8ec30' : '#9e8a7617'
      c.stroke()
    }
  })
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.repeat.set(23, 17)
  const floor = new T.Mesh(paving(f), litStone(tex, floorIllumination(f)))
  floor.geometry.setAttribute('uv1', floor.geometry.getAttribute('uv'))
  stoneBorders(b, tex)
  floor.rotation.x = -Math.PI / 2
  floor.receiveShadow = true
  b.group.add(floor)
}
// Fluted ceramic panels return the detail of the timber coves back to
// the rooflight on the only storey without an upper shop gallery.
function fluting(west: boolean) {
  const tex = paint(1536, 384, (c) => {
    const field = c.createLinearGradient(0, 0, 0, 384)
    field.addColorStop(0, '#b3916e')
    field.addColorStop(0.29, west ? '#f9e4c8' : '#ece1c9')
    field.addColorStop(0.66, '#e0c4a0')
    field.addColorStop(0.89, '#cfb190')
    field.addColorStop(1, '#836040')
    c.fillStyle = field
    c.fillRect(0, 0, 1536, 384)
    for (let j = 0; j < 96; j++) {
      const x = j * 16
      const s = c.createLinearGradient(x, 0, x + 16, 0)
      s.addColorStop(0, '#603e288a')
      s.addColorStop(0.11, '#86563734')
      s.addColorStop(0.32, '#fff7da60')
      s.addColorStop(0.85, '#f6eccc11')
      s.addColorStop(1, '#4c302940')
      c.fillStyle = s
      c.fillRect(x, 0, 16, 384)
    }
    for (let k = 0; k < 2; k++) {
      for (let j = 0; j < 7; j++) {
        c.beginPath()
        for (let i = 0; i <= 384; i++) {
          const a = (2 * Math.PI * i) / 384
          const h = 211 + 14 * j + (k ? 51 : 28) * Math.sin(2 * a + k * 2.58) + Math.cos(3 * a) * 19
          c.lineTo(i * 4, h)
        }
        c.lineWidth = j === 0 ? 4 : 2
        c.strokeStyle = k ? '#fff5d7b0' : '#77543385'
        c.stroke()
      }
    }
    for (let j = 0; j < 6; j++) {
      const x = j * 256
      c.fillStyle = '#81512d7e'
      c.fillRect(x, 0, 5, 384)
      c.fillStyle = '#ffedc6b5'
      c.fillRect(x + 5, 0, 4, 384)
    }
  })
  tex.wrapS = T.RepeatWrapping
  tex.repeat.x = 4
  return tex
}
// A suspended annular lightbox provides a landmark visible across the void.
// The text and the illustration are fictional. Three repeats keep the
// lettering legible when looking up from any of the connecting aisles.
function halo(b: Build, f: number, x: number, z: number) {
  const west = x < 0
  const radius = west ? 3.89 : 3.56
  const h = haloHeight(f, west),
    roof = roofHeight(f)
  const cX = west ? x - 1.05 : x + 0.58
  const material = paint(2048, 256, (c) => {
    const sky = c.createLinearGradient(0, 0, 2048, 0)
    const stops = west ? ['#88475d', '#cc715b', '#7e4561'] : ['#384d76', '#657cb1', '#524877']
    for (let i = 0; i <= 4; i++) sky.addColorStop(i * 0.25, stops[i < 3 ? i : 4 - i])
    c.fillStyle = sky
    c.fillRect(0, 0, 2048, 256)
    c.lineWidth = 3
    for (let i = 0; i < 8; i++) {
      c.strokeStyle = 'rgba(255,231,171,' + (0.7 - 0.075 * i) + ')'
      c.beginPath()
      c.moveTo(0, 214 + i * 8)
      c.bezierCurveTo(340, 192 - i * 15, 214, -52 - i * 3, 543, 75 + i * 23)
      c.bezierCurveTo(984, 246 + i * 18, 1286, 375, 1558, 119 + i * 12)
      c.bezierCurveTo(1772, -91 + i * 36, 1800, 238, 2048, 214 + i * 8)
      c.stroke()
    }
    for (let i = 0; i < 48; i++) {
      const x = (i * 181) % 2048,
        y = ((i * 157) % 191) + 30
      if (x > 508 && x < 1540) continue
      const r = i % 5 === 0 ? 19 : 6
      c.beginPath()
      for (let j = 0; j < 8; j++) {
        const a = j * 0.25 * Math.PI,
          q = j % 2 ? r * 0.26 : r
        c.lineTo(x + q * Math.cos(a), y + q * Math.sin(a))
      }
      c.fillStyle = i % 2 ? '#ffdead' : '#fff9ed'
      c.fill()
    }
    c.fillStyle = '#fff7dd'
    c.textAlign = 'center'
    c.font = '600 100px "Microsoft YaHei", sans-serif'
    c.fillText(west ? '云  屿  环  廊' : '遗  失  的  星  图', 1024, 135)
    c.fillStyle = '#ffdfb9'
    c.font = '600 39px "Microsoft YaHei", sans-serif'
    c.fillText(
      west ? level(f) + '     /     ' + THEMES[f] + '     ·     西庭' : '寻宝故事    /    东庭',
      1024,
      205,
    )
  })
  material.wrapS = T.RepeatWrapping
  material.repeat.x = 3
  const board = new T.Mesh(
    new T.CylinderGeometry(radius, radius, 0.982, 112, 1, true),
    new T.MeshBasicMaterial({ map: material }),
  )
  board.position.set(cX, h, z)
  board.rotation.y = west ? 0.27 : -0.22
  b.group.add(board)
  const backing = new T.Mesh(
    new T.CylinderGeometry(radius - 0.044, radius - 0.044, 0.965, 112, 1, true),
    new T.MeshLambertMaterial({ color: 0xb68c67, side: T.BackSide }),
  )
  backing.position.copy(board.position)
  b.group.add(backing)
  for (const sign of [-1, 1]) {
    for (const [delta, thick, mat] of [
      [0.493, 0.068, foil],
      [0.561, 0.035, lit],
    ] as const) {
      const y = h + sign * delta
      const ring = new T.Mesh(
        new T.TorusGeometry(radius - 0.015, thick, 8, 112),
        mat === lit
          ? new T.MeshBasicMaterial({ color: lit })
          : new T.MeshPhongMaterial({ color: mat, shininess: 66 }),
      )
      ring.rotation.x = Math.PI / 2
      ring.position.set(cX, y, z)
      b.group.add(ring)
    }
  }
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4
    const px = cX + Math.cos(a) * radius,
      pz = z + Math.sin(a) * radius
    b.tube(px, (roof + h + 0.56) / 2, pz, 0.016, roof - h - 0.56, '#796754', 'metal')
    b.tube(px, h + 0.658, pz, 0.048, 0.26, foil, 'brass')
  }
}
function canopy(b: Build, x: number, z: number, rx: number, rz: number, roof: number) {
  const sky = paint(512, 512, (c) => {
    const g = c.createLinearGradient(0, 0, 200, 512)
    g.addColorStop(0, '#95d5fb')
    g.addColorStop(0.52, '#c3e7ff')
    g.addColorStop(1, '#f5ffff')
    c.fillStyle = g
    c.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 40; i++) {
      const cloud = c.createRadialGradient(280, 260, 2, 280, 260, 120)
      cloud.addColorStop(0, '#ffffff39')
      cloud.addColorStop(1, '#ffffff00')
      c.save()
      c.translate(b.random() * 700 - 350, b.random() * 710 - 300)
      c.fillStyle = cloud
      c.fillRect(0, 0, 512, 512)
      c.restore()
    }
  })
  b.panel(x, roof + 0.28, z, (rx + 4.4) * 2, (rz + 4.4) * 2, sky, 0, Math.PI / 2)
  const edge = roof < 9 ? 0.06 : 3.98
  for (let j = -7; j <= 7; j++) {
    const k = j / 7.4,
      span = 2.025 * Math.sqrt(1 - k * k)
    b.box(x + k * (rx + edge), roof + 0.02, z, 0.15, 0.36, (rz + edge) * span, cream)
    b.box(x, roof - 0.07, z + k * (rz + edge), (rx + edge) * span, 0.18, 0.13, cream)
  }
  const lip = new T.Mesh(
    new T.CylinderGeometry(1, 1, 1.15, 96, 1, true),
    new T.MeshLambertMaterial({ color: 0xe6cfb1, side: T.BackSide }),
  )
  lip.scale.set(rx + edge - 0.12, 1, rz + edge - 0.12)
  lip.position.set(x, roof - 0.264, z)
  b.group.add(lip)
}

function rim(
  b: Build,
  x: number,
  z: number,
  rx: number,
  rz: number,
  y: number,
  upper: boolean,
  bridge: boolean,
) {
  const n = 52
  for (let i = 0; i < n; i++) {
    const t = ((i + 0.5) * Math.PI * 2) / n
    const a = Math.cos(t),
      h = Math.sin(t)
    const tangent = Math.atan2(-rz * a, -rx * h)
    const len = (Math.hypot(rx * h, rz * a) * Math.PI * 2) / n + 0.064
    b.at(x + rx * a, z + rz * h, tangent, () => {
      b.box(0, y - 0.32, 0, len, 0.69, 0.41, '#fbf6eb', 'marble')
      b.box(0, y - 0.3, 0.221, len, 0.078, 0.058, lit, 'glow')
      b.box(0, y - 0.7, 0.06, len, 0.062, 0.515, foil, 'brass')
      b.box(0, y + 0.024, 0.05, len, 0.106, 0.58, cream)
      const landing = x < 0 ? h > 0 && Math.abs(x + rx * a + 13) < 3.17 : a < 0 && Math.abs(rz * h) < 3.06
      if ((upper && landing) || (bridge && Math.abs(rz * h - 1) < 2.061)) return
      b.box(0, y + 0.66, 0, len, 1.2, 0.035, '#82adbf', 'glass')
      b.box(0, y + 1.266, 0, len, 0.068, 0.082, '#917458', 'metal')
      if (i % 2 === 0) b.box(0, y + 0.65, 0, 0.062, 1.27, 0.09, '#aa9b85', 'metal')
      if (upper && i % 5 < 3) {
        b.box(0, y + 0.27, 0.11, len, 0.35, 0.42, '#82715f')
        for (let m = 0; m < 4; m++) {
          const w = 0.3 + 0.33 * b.random()
          b.form(
            'leaf',
            ((m - 1.5) * len) / 4,
            y + 0.5,
            0.13,
            w,
            0.45,
            w,
            b.choice(['#9cb363', '#5c8855', '#628f61']),
            'matte',
            m,
          )
          if (m % 2 === 0) b.form('leaf', ((m - 1.5) * len) / 4, y + 0.16, 0.35, 0.19, 0.63, 0.26, '#6a975a')
        }
      }
    })
  }
}
// A world-aligned ceiling texture bakes a pool of warm light around each
// recessed fitting. This avoids hundreds of dynamic point lights.
function coffer(b: Build) {
  const tex = paint(2048, 1536, (c) => {
    c.fillStyle = '#e2ded7'
    c.fillRect(0, 0, 2048, 1536)
    c.translate(1024, 768)
    c.scale(2048 / 136, 1536 / 100)
    for (let i = -13; i <= 13; i++)
      for (let j = -9; j <= 9; j++) {
        const x = i * 4.25,
          z = j * 4.25
        if (atria.some((a) => ((x - a.x) / a.rx) ** 2 + ((z - a.z) / a.rz) ** 2 < 1)) continue
        const light = c.createRadialGradient(x, z, 0.03, x, z, 2.81)
        light.addColorStop(0, '#fff5cdec')
        light.addColorStop(0.14, '#fffae8ac')
        light.addColorStop(0.5, '#fffaf453')
        light.addColorStop(1, '#fff9ee00')
        c.fillStyle = light
        c.fillRect(x - 2.82, z - 2.82, 5.64, 5.64)
      }
    for (const a of atria)
      for (let j = 0; j < 18; j++) {
        const r = j * 0.21
        c.strokeStyle = 'rgba(255,251,232,' + (0.12 * (18 - j)) / 18 + ')'
        c.lineWidth = 0.91
        c.beginPath()
        c.ellipse(a.x, a.z, a.rx + r, a.rz + r, 0, 0, 2 * Math.PI)
        c.stroke()
      }
    c.strokeStyle = '#6c583326'
    c.lineWidth = 0.042
    c.beginPath()
    for (let i = -12; i <= 12; i++) {
      c.moveTo((i + 0.5) * 4.25, -40)
      c.lineTo((i + 0.5) * 4.25, 40)
    }
    for (let j = -8; j <= 8; j++) {
      c.moveTo(-62, (j + 0.5) * 4.25)
      c.lineTo(62, (j + 0.5) * 4.25)
    }
    c.stroke()
    for (let i = 0; i < 9500; i++) {
      c.fillStyle = '#c39c6516'
      c.fillRect(104 * (b.random() - 0.5), 74 * (b.random() - 0.5), 0.11, 0.09)
    }
  })
  return tex
}
function lightTrim(b: Build, x: number, z: number, rx: number, rz: number) {
  const n = 72
  for (let i = 0; i < n; i++) {
    const t = (2 * Math.PI * (i + 0.5)) / n
    for (const [d, h, w, color, light] of [
      [0.37, 4.938, 0.47, '#cfbfad', false],
      [0.59, 4.9, 0.058, '#ffedc4', true],
      [0.93, 4.991, 0.075, '#baa486', false],
    ] as const) {
      const a = rx + d,
        r = rz + d,
        c = Math.cos(t),
        s = Math.sin(t)
      const len = Math.hypot(a * s, r * c) * ((Math.PI * 2) / n) + 0.028
      b.box(
        x + a * c,
        h,
        z + r * s,
        len,
        0.078,
        w,
        color,
        light ? 'glow' : 'matte',
        Math.atan2(-r * c, -a * s),
      )
    }
  }
}
// One continuous soffit with actual cut-outs. The rounded rails are stacked
// on the next two levels and receive soft daylight from the glazed roof.
export function ceiling(b: Build, f: number) {
  ceilingCoves(b)
  const outer = new T.Shape()
  outer.moveTo(-68, -50)
  outer.lineTo(68, -50)
  outer.lineTo(68, 50)
  outer.lineTo(-68, 50)
  outer.closePath()
  for (const a of atria) {
    const hole = new T.Path()
    hole.absellipse(a.x, -a.z, a.rx, a.rz, 0, Math.PI * 2, true)
    outer.holes.push(hole)
  }
  const soffit = new T.Mesh(
    new T.ShapeGeometry(outer, 52),
    new T.MeshBasicMaterial({ map: coffer(b), side: T.DoubleSide }),
  )
  const uv = soffit.geometry.getAttribute('uv')
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 136 + 0.5, uv.getY(i) / 100 + 0.5)
  soffit.rotation.x = -Math.PI / 2
  soffit.position.y = 5.02
  b.group.add(soffit)
  for (const { x, z, rx, rz } of atria) {
    canopy(b, x, z, rx, rz, roofHeight(f))
    if (!levelsAbove(f)) {
      const roof = roofHeight(f)
      const collar = new T.Mesh(
        new T.CylinderGeometry(1, 1, roof - 4.98, 96, 1, true),
        new T.MeshLambertMaterial({ map: fluting(x < 0), side: T.BackSide }),
      )
      collar.scale.set(rx + 0.1, 1, rz + 0.1)
      collar.position.set(x, (roof + 5) / 2, z)
      b.group.add(collar)
      for (let i = 0; i < 24; i++) {
        const angle = (2 * Math.PI * i) / 24
        const u = x + Math.sin(angle) * rx,
          v = z + Math.cos(angle) * rz
        const y = 6.53 + 0.183 * Math.sin(4 * angle)
        b.tube(u, y, v, 0.071, 1.771, foil, 'brass')
        b.tube(u, y, v, 0.076, 1.451, lit, 'glow')
      }
      for (const [dy, color] of [
        [0.13, foil],
        [0.24, lit],
        [0.41, cream],
        [0.62, lit],
        [0.77, foil],
        [3.136, foil],
        [3.216, lit],
        [3.321, foil],
      ] as const) {
        const band = new T.Mesh(
          new T.CylinderGeometry(1, 1, dy === 0.41 ? 0.28 : 0.065, 96, 1, true),
          new T.MeshBasicMaterial({ color, side: T.BackSide }),
        )
        band.scale.set(rx, 1, rz)
        band.position.set(x, roof - dy, z)
        b.group.add(band)
      }
    }
    if (f === 0) lowerCeiling(b, x < 0)
    if (f > 0) halo(b, f, x, z)
    lightTrim(b, x, z, rx, rz)
    for (let j = 0; j < levelsAbove(f); j++) {
      const h = 5.68 + 5.8 * j
      const bridge = x < 0 && j === 0 && decks[f + 1].bridge
      if (bridge) overheadBridge(b, h)
      rim(b, x, z, rx + 0.5 * j, rz + 0.6 * j, h, j === 0, bridge)
      b.group.add(galleryDeck(x, z, rx + 0.5 * j, rz + 0.6 * j, h))
      const curtain = upperArcade(f + j + 1, x < 0, b.finishes!.balconies)
      curtain.scale.set(rx + 4, 1, rz + 4)
      curtain.position.set(x, h + 2.249, z)
      b.group.add(curtain)
      const trim = new T.Mesh(
        new T.CylinderGeometry(1, 1, 1.61, 96, 1, true),
        new T.MeshLambertMaterial({ color: 0xf3e8d6, side: T.BackSide }),
      )
      trim.scale.set(rx + 4.04, 1, rz + 4.04)
      trim.position.set(x, h + 5.15, z)
      b.group.add(trim)
      for (let k = 0; k < 12; k++) {
        const t = (k * Math.PI) / 6
        const cx = x + Math.cos(t) * (rx + 2.8),
          cz = z + Math.sin(t) * (rz + 2.8)
        if (j === 0 && (x < 0 ? cz > 0 && Math.abs(cx + 13) < 2.86 : cx < 17 && Math.abs(cz - 1) < 3.04))
          continue
        b.tube(cx, h + 2.85, cz, 0.28, 5.76, cream)
        b.tube(cx, h + 0.21, cz, 0.34, 0.42, '#ac8665', 'brass')
        b.tube(cx, h + 4.17, cz, 0.32, 0.081, lit, 'glow')
      }
    }
  }
  for (let i = -12; i <= 12; i++)
    for (let j = -7; j <= 7; j++) {
      const x = i * 4.25,
        z = j * 4.25
      if (underCove(x, z, 0.165)) continue
      if (Math.abs(i) % 3 === 1 && j % 2 === 0 && Math.abs(x) > 5 && !underCove(x + 1.17, z, 0.765)) {
        b.box(x + 1.17, 4.995, z, 1.26, 0.035, 0.446, '#c8beb1')
        for (let k = -2; k <= 2; k++) b.box(x + 1.17, 4.972, z + k * 0.07, 1.134, 0.023, 0.027, '#766d69')
      }
      b.tube(x, 4.987, z, 0.167, 0.059, '#d3c4ac')
      b.tube(x, 4.949, z, 0.128, 0.028, '#fffdf2', 'glow')
    }
  for (const wall of decks[f].walls) {
    const t = wall.face
    b.at(wall.x, wall.z, t, () => {
      b.box(0, 4.612, -0.23, wall.span + 0.28, 0.841, 0.6, '#f4efe4', 'marble')
      b.box(0, 4.309, 0.124, wall.span, 0.076, 0.131, '#fffad3', 'glow')
      b.box(0, 4.776, 0.4, wall.span, 0.239, 0.88, '#faf8f4', 'lacquer')
      for (let i = 0; i < 3; i++) b.box(0, 4.89, 1 + i * 0.095, wall.span, 0.09, 0.046, '#ae957c', 'brass')
      b.box(0, 0.012, 0.62, wall.span, 0.015, 0.073, '#928970')
      b.box(0, 0.009, 0.8, wall.span, 0.013, 0.032, '#ac9f75')
    })
  }
}

export function facade(b: Build, wall: BayWall, f: number, i: number) {
  const { role, span: w } = wall
  b.at(wall.x, wall.z, wall.face, () => {
    if (role === 'wc') return washroom(b, w)
    if (role === 'gate') return southGate(b, w, f, i)
    b.box(0, 2.49, -0.25, w + 0.09, 5, 0.47, '#f4eee1', 'marble')
    if (role === 'window') {
      if (f === 0) return mural(b, w, i)
      b.windowView(w - 0.21, 4.51, 2.38, 0.013, f, i)
      b.box(0, 2.38, 0.049, w - 0.21, 4.51, 0.019, '#eff5f7', 'glazing')
      const panels = Math.max(2, Math.round(w / 1.68))
      for (let j = 0; j <= panels; j++) {
        const x = (w - 0.17) * (j / panels - 0.5)
        b.box(x, 2.4, 0.131, 0.076, 4.83, 0.143, '#72665c', 'metal')
        b.box(x, 2.4, 0.207, 0.048, 4.83, 0.018, '#bb996b', 'brass')
      }
      b.box(0, 0.938, 0.153, w, 0.058, 0.12, '#75695c', 'metal')
      b.box(0, 0.119, 0.118, w, 0.206, 0.24, '#d3c6b5', 'marble')
      b.box(0, 0.229, 0.119, w, 0.04, 0.258, '#ceab79', 'brass')
    } else {
      for (let j = 0; j < w / 0.205; j++)
        b.box(-w / 2 + 0.1 + j * 0.205, 2.398, 0.056, 0.113, 4.8, 0.139, '#b48d6b', 'oak')
      b.box(0, 2.38, 0.133, 2.49, 3.75, 0.18, '#b8956b', 'brass')
      b.box(0, 2.38, 0.227, 2.369, 3.624, 0.016, '#fffaed', 'glow')
      b.box(0, 4.318, 0.197, 2.497, 0.041, 0.119, '#ffebba', 'glow')
      b.box(0, 0.168, 0.093, w, 0.277, 0.256, '#b9987c', 'travertine')
      b.box(0, 0.347, 0.144, w, 0.038, 0.047, foil, 'brass')
      b.panel(0, 2.38, 0.237, 2.335, 3.58, seasonal(f, i))
    }
  })
}
