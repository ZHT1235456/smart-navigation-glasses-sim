import * as T from 'three'
import { decks } from '../core/layout'
import { atria } from './galleries'
import { Build, paint } from './build'

type Court = (typeof atria)[number]
const tau = 2 * Math.PI

// The soffit swells over the concourse and narrows between the two courts.
// Both the timberwork and the recessed fittings use this same profile.
function reach(court: Court, a: number) {
  const west = court.x < 0
  return 2.13 + 1.11 * Math.sin(2 * a + (west ? 0.33 : 2.74)) + 0.274 * Math.cos(3 * a - 0.19)
}
export function underCove(x: number, z: number, margin = 0) {
  return atria.some((c) => {
    const dx = x - c.x,
      dz = z - c.z
    const a = Math.atan2(dz / c.rz, dx / c.rx)
    const r = 0.84 + reach(c, a) + margin
    return (dx / (c.rx + r)) ** 2 + (dz / (c.rz + r)) ** 2 < 1
  })
}

type Point = [number, number, number]
type CrossSection = [number, number, number, string][]
// Sweep a coloured section along each ellipse. Stitch the end of each
// run into the first section. The sweep needs one mesh for both courts.
class Bands {
  private position: number[] = []
  private tint: number[] = []
  private index: number[] = []
  private uv: number[] = []
  add(point: (a: number, d: number, i: number) => Point, profile: CrossSection, segments = 168) {
    const start = this.position.length / 3
    const colors = profile.map(([, , , tone]) => new T.Color(tone))
    const n = profile.length
    for (let j = 0; j <= segments; j++) {
      const angle = (tau * (j % segments)) / segments
      for (let i = 0; i < n; i++) {
        const [distance, height, depth] = profile[i]
        const [x, y, z] = point(angle, distance, i)
        this.position.push(x, y + height + depth * Math.sin(angle * 2 + 0.68), z)
        this.uv.push(0.5 + x / 126, 0.5 - z / 94)
        const c = colors[i]
        this.tint.push(c.r, c.g, c.b)
        if (i && j) {
          const k = start + j * n + i
          this.index.push(k - n - 1, k - 1, k, k - n - 1, k, k - n)
        }
      }
    }
  }
  build() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.position, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.tint, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    g.setIndex(this.index)
    g.computeVertexNormals()
    return g
  }
}
export function ceilingCoves(b: Build) {
  const bands = new Bands()
  for (const c of atria) {
    // Offset is a fraction of the local width. The shallow concave strip
    // between the outer reveal and the wood carries reflected amber light.
    const at = (a: number, d: number): Point => {
      const offset = 0.744 + reach(c, a) * d
      return [c.x + (c.rx + offset) * Math.cos(a), 4.977, c.z + (c.rz + offset) * Math.sin(a)]
    }
    bands.add(at, [
      [0, -0.006, 0, '#c7bbaa'],
      [0.047, -0.026, 0, '#fff4d3'],
      [0.066, -0.028, 0, '#fff9e2'],
      [0.074, -0.032, 0, '#fceaca'],
      [0.083, 0.012, 0, '#836549'],
      [0.827, 0.013, 0, '#76563d'],
      [0.836, -0.068, 0.028, '#d4a674'],
      [0.845, -0.096, 0.027, '#fff8d9'],
      [0.878, -0.097, 0.027, '#fffce8'],
      [0.886, -0.057, 0.025, '#f5dca6'],
      [0.922, -0.052, 0.02, '#ead8bd'],
      [0.986, 0.006, 0.002, '#d6c7b2'],
      [1, -0.013, 0, '#aa845d'],
      [1.017, -0.013, 0, '#c8a375'],
      [1.019, 0.032, 0, '#77614c'],
    ])
    const slats = c.x < 0 ? 10 : 9
    for (let i = 0; i < slats; i++) {
      const u = (i + 0.5) / slats
      const pos = 0.084 + (0.749 * i) / slats,
        width = 0.515 / slats
      const depth = -0.069 - 0.109 * Math.sin(Math.PI * u),
        swell = 0.038 * Math.sin(Math.PI * u)
      const honey = ['#c08f62', '#c89868', '#c39667', '#d0a576'][i % 4]
      bands.add(at, [
        [pos + 0.003, 0.018, 0, '#583a2b'],
        [pos, depth + 0.02, swell, '#966a4c'],
        [pos + 0.005, depth, swell, '#e0b383'],
        [pos + width, depth, swell, honey],
        [pos + width + 0.005, depth + 0.007, swell, '#b48762'],
        [pos + width, 0.017, 0, '#725239'],
      ])
    }
    // Small flush lamps follow the inner metallic reveal.
    for (let j = 0; j < 26; j++) {
      const a = (j * tau) / 26
      const [x, , z] = at(a, 0.029)
      b.tube(x, 4.94, z, 0.071, 0.04, '#957755', 'metal')
      b.tube(x, 4.916, z, 0.057, 0.018, '#fff9e0', 'glow')
    }
  }
  const mesh = new T.Mesh(bands.build(), new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }))
  mesh.name = 'Bent timber coves'
  b.group.add(mesh)
}

export function stoneBorders(b: Build, stone: T.Texture) {
  const ribbons = new Bands()
  for (const c of atria) {
    const west = c.x < 0
    const rx = west ? 10.1 : 9.9,
      rz = west ? 7.95 : 7.3
    const at = (a: number, d: number): Point => [
      c.x + (rx + d) * Math.cos(a),
      0.006,
      c.z + (rz + d) * Math.sin(a),
    ]
    // Narrow inlays and book-matched darker stone sit nearly flush with
    // the tiles. The warm AR route is kept on top of every physical strip.
    const edge = west ? '#bfae9d' : '#b5b8ad'
    const belt = west ? '#e5dacf' : '#dfe4da'
    ribbons.add(at, [
      [0.04, 0, 0, '#938472'],
      [0.277, 0, 0, edge],
      [0.304, 0, 0, '#a58157'],
      [0.339, 0, 0, '#e2bc80'],
      [0.344, 0, 0, '#857450'],
      [0.361, 0, 0, edge],
      [0.676, 0, 0, belt],
      [0.896, 0, 0, belt],
      [0.907, 0, 0, '#7a674c'],
      [0.943, 0, 0, '#ecc591'],
      [0.951, 0, 0, edge],
      [1.038, 0, 0, edge],
      [1.042, 0, 0, '#876c49'],
      [1.078, 0, 0, '#eac295'],
    ])
    for (let i = 0; i < 56; i++) {
      const angle = (tau * i) / 56
      const [x, , z] = at(angle, 0.681)
      const t = Math.atan2(-(rz + 0.681) * Math.cos(angle), -(rx + 0.681) * Math.sin(angle))
      b.box(x, 0.009, z, 0.009, 0.004, 0.634, '#998e81', 'metal', t)
      if (i % 4 === 2) {
        b.box(x, 0.012, z, 0.146, 0.004, 0.146, '#9f875d', 'brass', t + Math.PI / 4)
        b.box(x, 0.015, z, 0.094, 0.003, 0.094, '#f4e4cd', 'matte', t + Math.PI / 4)
      }
    }
  }
  const mesh = new T.Mesh(
    ribbons.build(),
    new T.MeshPhongMaterial({
      map: stone,
      vertexColors: true,
      side: T.DoubleSide,
      specular: 0x40372d,
      shininess: 42,
    }),
  )
  mesh.name = 'Atrium stone and metal inlays'
  mesh.receiveShadow = true
  b.group.add(mesh)
}

// A low-frequency light field in walkable metres. Bake soft window light,
// pools below the downlights and contact shade once per floor switch.
export function floorIllumination(f: number) {
  const texture = paint(2048, 1536, (c) => {
    c.fillStyle = '#c2c0bd'
    c.fillRect(0, 0, 2048, 1536)
    c.translate(1024, 768)
    c.scale(2048 / 126, 1536 / 94)
    const patch = (x: number, z: number, r: number, color: string) => {
      const g = c.createRadialGradient(x, z, 0.03, x, z, r)
      g.addColorStop(0, color)
      g.addColorStop(1, color.slice(0, 7) + '00')
      c.fillStyle = g
      c.fillRect(x - r, z - r, 2 * r, 2 * r)
    }
    for (let i = -12; i <= 12; i++)
      for (let j = -7; j <= 7; j++) {
        const x = 4.25 * i,
          z = 4.25 * j
        if (!underCove(x, z, 0.16)) patch(x, z, 2.79, '#fff5d87b')
      }
    for (const a of atria) {
      c.save()
      c.translate(a.x + 1.89, a.z - 1.57)
      c.scale(1, a.rz / a.rx)
      const r = a.rx
      const day = c.createRadialGradient(0, 0, 0.02, 0, 0, 1.58 * r)
      for (const [i, v] of [
        [0, '#fffef7'],
        [0.53, '#fffefb'],
        [0.76, '#fdfdf9cb'],
        [1, '#edefff00'],
      ] as const)
        day.addColorStop(i, v)
      c.fillStyle = day
      c.fillRect(-2 * r, -2 * r, 4 * r, 4 * r)
      c.save()
      c.beginPath()
      c.arc(0, 0, r * 1.16, 0, tau)
      c.clip()
      c.transform(1, 0.031, -0.077, 1, 0, 0)
      for (let j = -8; j <= 8; j++) {
        for (const w of [0.094, 0.189, 0.291]) {
          c.fillStyle = '#5547350d'
          c.fillRect((j * r) / 6.21 - w / 2, -2 * r, w, 4 * r)
          c.fillRect(-2 * r, (j * r) / 6.21 - w / 2, 4 * r, w)
        }
      }
      c.restore()
      c.restore()
    }
    for (const wall of decks[f].walls) {
      const light = wall.role === 'window' || (wall.role === 'gate' && f !== 0)
      c.save()
      c.translate(wall.x, wall.z)
      c.rotate(-wall.face)
      const h = light ? 6.34 : 2.34
      const g = c.createLinearGradient(0, 0, 0, h)
      g.addColorStop(0, '#5e4734b1')
      g.addColorStop(0.13, light ? '#ecf7ffca' : '#fce7bd7d')
      g.addColorStop(1, '#fff3d700')
      c.fillStyle = g
      c.fillRect(-wall.span / 2, 0, wall.span, h)
      c.restore()
    }
    for (const r of decks[f].blocks) {
      if (r.type.startsWith('void')) continue
      c.save()
      c.translate(r.x, r.z)
      c.rotate(-r.face)
      const w = r.w / 2,
        h = r.d / 2
      for (let i = 0; i < 11; i++) {
        const d = 0.045 + 0.084 * i
        c.fillStyle = '#48352912'
        c.beginPath()
        c.roundRect(-w - d, -h - d, 2 * (w + d), 2 * (h + d), Math.min(w, h) * 0.28 + d)
        c.fill()
      }
      c.restore()
    }
  })
  texture.colorSpace = T.NoColorSpace
  texture.anisotropy = 1
  texture.channel = 1
  return texture
}

export function litStone(tex: T.Texture, illumination: T.Texture) {
  const material = new T.MeshPhongMaterial({
    map: tex,
    aoMap: illumination,
    specular: 0x272624,
    shininess: 31,
  })
  material.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <aomap_fragment>', '').replace(
      '#include <opaque_fragment>',
      `
        vec3 wash=texture2D(aoMap,vAoMapUv).rgb;
        outgoingLight *= .33+.836*wash;
        #include <opaque_fragment>
      `,
    )
  }
  return material
}
