import * as T from 'three'
import { Build, paint } from './build'
import { exhibits, type Gallery } from '../core/ocean'
import { transform, type Block } from '../core/layout'
import type { Wildlife } from './swimming'
import { plane, material, plankton } from './seaLight'
import { medusae } from './jellies'
import { reef } from './reefs'
import { banner, emblem, exhibitSign, figures, plaqueCode } from './seaGraphics'
const pi = Math.PI
const nickel = '#9bced1',
  bronze = '#b78c64',
  navy = '#182d43',
  dark = '#07101c',
  metal = '#3e5361'
export function glassTank(b: Build, o: Wildlife, a: Block, index: number, high: number) {
  const tall = a.habitat === 'deep' || a.habitat === 'lagoon'
  const top = tall ? 7.38 : a.habitat === 'reef' ? 4.02 : a.habitat === 'kelp' ? 4.775 : 4.39
  const box = material(o, 'back', top, a),
    skin = material(o, 'glass', top, a)
  const y = 0.181
  const { x, z, w, d } = a
  plane(o.group, material(o, 'ceiling', top, a), x, top - 0.016, z, w, d, 0, pi / 2)
  plane(o.group, material(o, 'sand', top, a), x, y, z, w, d, 0, -pi / 2)
  for (let i = 0; i < 4; i++) {
    const face = (i * pi) / 2
    const span = i % 2 ? d : w,
      depth = i % 2 ? w : d
    const p = transform(a, face, 0, depth * 0.5)
    const tunnel = (a.habitat === 'deep' && i === 1) || (a.habitat === 'lagoon' && i === 3)
    const h = tall && !(i === 0 && a.habitat === 'deep') && !tunnel ? 4.08 : top
    const width = span - 0.54
    // Push the inward-facing water surface in front of the surrounding
    // wall trim. From outside the opposing face still opens onto the fish.
    const inner = transform(p, face, 0, -0.274)
    plane(o.group, box, inner.x, top / 2, inner.z, span + 0.03, top, face + pi)
    const q = transform(p, face, 0, 0.009)
    plane(o.group, skin, q.x, (h + 0.3) / 2, q.z, width, h - 0.3, face)
    b.at(p.x, p.z, face, () => {
      // Recess the glass and seal the bottom edge in a rounded plinth.
      b.box(0, 0.175, -0.025, span, 0.35, 0.22, navy)
      b.box(0, 0.316, 0.033, span, 0.079, 0.244, metal, 'metal')
      b.box(0, 0.35, 0.072, span - 0.036, 0.019, 0.168, nickel, 'metal')
      b.box(0, 0.064, 0.099, width, 0.028, 0.019, '#78e1f8', 'glow')
      if (!tunnel) {
        b.box(0, (h + high) / 2, -0.007, span, high - h + 0.013, 0.168, navy)
        b.box(0, h, -0.006, span, 0.18, 0.336, dark)
        b.box(0, h - 0.03, 0.134, width, 0.021, 0.022, '#70cdda', 'glow')
        b.box(0, h + 0.146, 0.116, span, 0.024, 0.03, bronze, 'metal')
        b.box(0, h + 0.15, -0.01, span, 0.24, 0.182, '#263e50')
        for (const side of [-1, 1]) {
          const u = (span / 2 - 0.102) * side
          b.box(u, (h + 0.28) * 0.5, 0.009, 0.334, h - 0.256, 0.262, navy)
          b.box(u - 0.115 * side, h * 0.5, 0.137, 0.077, h, 0.05, metal, 'metal')
          b.box(u - 0.152 * side, h * 0.5, 0.15, 0.013, h, 0.019, '#91c2c7', 'glow')
          for (let j = 0.726; j < h - 0.1; j += 0.57) b.tube(u, j, 0.173, 0.012, 0.012, bronze, 'metal')
        }
        if (high - h > 1.86) {
          for (let j = -width / 2; j < width / 2; j += 0.245) {
            const y = h + 1.164 + 0.248 * Math.cos(j * 0.72 + i)
            b.box(j, (high + y) * 0.5, 0.086, 0.084, high - y, 0.096, '#315367', 'metal')
          }
        }
      }
      const rail = h < 5 && !tunnel
      if (rail) {
        b.box(0, 0.689, 0.212, width, 0.04, 0.06, nickel, 'metal')
        for (let j = -width / 2 + 0.15; j < width / 2; j += 1.13)
          b.box(j, 0.471, 0.204, 0.036, 0.452, 0.034, metal, 'metal')
      }
    })
  }
  const veil = material(o, 'air', top, a)
  if (a.habitat === 'deep' || a.habitat === 'kelp') {
    plane(o.group, veil, x, top / 2, z + 0.24, w - 0.82, top)
    plane(o.group, veil, x, top / 2, z + d * 0.32, w - 0.58, top)
  }
  reef(o, a, index + 11)
  plankton(o, a, top, index)
}
export function cylinderTank(b: Build, o: Wildlife, a: Block, index: number, high: number) {
  const { x, z } = a,
    r = a.w / 2
  const small = r < 2
  const h = small
    ? 3.21
    : a.habitat === 'swirl'
      ? 4.486
      : a.habitat === 'stars'
        ? 3.733
        : a.habitat === 'pink'
          ? 3.766
          : 3.849
  const accent =
    a.habitat === 'stars'
      ? '#cdabff'
      : a.habitat === 'moon'
        ? '#59bdff'
        : a.habitat === 'pink'
          ? '#ff98b9'
          : '#a5e7ff'
  const go = (y: number, rad: number, height: number, col: string, glow = false) =>
    b.tube(x, y, z, rad, height, col, glow ? 'glow' : 'metal')
  go(0.19, r, 0.38, navy)
  go(0.077, r + 0.018, 0.052, accent, true)
  go(0.324, r + 0.029, 0.063, metal)
  go(0.362, r + 0.027, 0.017, bronze)
  go(0.382, r + 0.021, 0.019, accent, true)
  go(h + 0.437, r, 0.892, navy)
  go(h + 0.072, r + 0.024, 0.063, metal)
  go(h, r + 0.041, 0.039, accent, true)
  go(h + 0.831, r + 0.017, 0.028, bronze)
  go(h + 0.885, r + 0.052, 0.036, accent, true)
  const top = h + 0.923
  if (small) {
    go(top + 0.052, r - 0.07, 0.113, navy)
    for (let k = 0; k < 3; k++) {
      const l = k * 2.094
      b.tube(
        x + Math.sin(l) * 0.54,
        (high + top) * 0.5,
        z + Math.cos(l) * 0.54,
        0.036,
        high - top,
        bronze,
        'metal',
      )
    }
  } else {
    go((high + top) / 2, r * 0.71, high - top, navy)
    for (let i = 0; i < 32; i++) {
      const t = (i * pi) / 16
      const y = top + 0.11 * Math.cos(t * 4)
      b.box(
        x + r * 0.778 * Math.sin(t),
        (y + high) / 2,
        z + r * 0.778 * Math.cos(t),
        0.091,
        high - y,
        0.256,
        metal,
        'metal',
        t,
      )
    }
  }
  const n = small ? 36 : 72
  const water = material(o, 'drum', h, a)
  const skin = material(o, 'glass', h, a)
  for (const mat of [water, skin]) {
    const mesh = new T.Mesh(new T.CylinderGeometry(r - 0.038, r - 0.038, h - 0.26, n, 1, true), mat)
    mesh.position.set(x, (h + 0.36) / 2, z)
    if (mat === skin) mesh.renderOrder = 4
    o.group.add(mesh)
  }
  const glow = material(o, 'halo', h, a)
  for (const ceiling of [false, true]) {
    const cap = new T.Mesh(new T.CircleGeometry(r - 0.026, n), glow)
    cap.rotation.x = ceiling ? pi * 0.5 : -pi * 0.5
    cap.position.set(x, ceiling ? h - 0.047 : 0.406, z)
    o.group.add(cap)
  }
  if (a.habitat !== 'swirl') medusae(o, a, index + 31)
  plankton(o, a, h, 85 + index)
  b.shade(x, z, r * 2.54, r * 2.54)
}
export function plaques(b: Build, floor: number) {
  for (const p of exhibits.filter((e) => e.floor === floor)) {
    const { x, y, z, w } = p.plaque,
      h = (w * 192) / 1024
    b.at(x, z, p.face, () => {
      const tube = p.id === '6-tunnel'
      if (tube) {
        for (const s of [-1, 1]) b.tube(1.41 * s, 3.966, 0, 0.024, 0.532, nickel, 'metal')
      }
      // The mounting point defines the visual anchor. Its height and its
      // offset from the suggested standing position are in the catalogue.
      const forward = -0.016
      b.box(0, y, forward - 0.048, w + 0.083, h + 0.06, 0.09, dark)
      b.box(0, y, forward, w + 0.044, h + 0.037, 0.026, '#547e8c', 'metal')
      const mesh = b.panel(0, y, forward + 0.016, w, h, exhibitSign(p))
      mesh.userData.signRegion = true
    })
  }
}
// Legible brass labels are integrated into the rail; they are intentionally
// separate from the rectangular colour-coded localisation target above.
export function caption(p: Gallery) {
  return paint(896, 360, (c) => {
    c.fillStyle = '#092036'
    c.fillRect(0, 0, 896, 360)
    emblem(c, figures[p.id], 137, 167, 194, p.color, 3.1)
    c.fillStyle = p.color
    c.font = '600 30px Arial'
    c.fillText(plaqueCode(p) + '     /     ' + p.sign, 280, 89)
    c.fillStyle = '#fff4d4'
    c.font = 'bold 51px "Microsoft YaHei"'
    c.fillText(p.subject, 280, 169)
    c.font = '30px "Microsoft YaHei"'
    c.fillStyle = '#cfe1ed'
    let line = '',
      y = 228
    for (const ch of p.note) {
      if (c.measureText(line + ch).width > 547) {
        c.fillText(line, 280, y)
        line = ''
        y += 42
      }
      line += ch
    }
    c.fillText(line, 280, y)
    c.fillStyle = p.color
    c.fillRect(31, 331, 826, 3)
  })
}
export function tunnel(b: Build, o: Wildlife, high: number) {
  const archHeight = 1.44,
    r = 3.004
  const core = material(o, 'glass', 4.46)
  core.side = T.BackSide
  const shell = new T.Mesh(new T.CylinderGeometry(r, r, 14.04, 52, 1, true, -pi / 2, pi), core)
  shell.position.set(10, archHeight, -6)
  shell.rotation.x = -pi / 2
  shell.renderOrder = 4
  o.group.add(shell)
  plane(o.group, material(o, 'ceiling', 7.38), 10, 7.364, -6, 6.01, 14.02, 0, pi / 2)
  const arch = (at: number, radius: number, thickness: number, color: string, light = false) => {
    const points = Array.from({ length: 39 }, (_, i) => [
      10 + radius * Math.cos((pi * i) / 38),
      archHeight + radius * Math.sin((pi * i) / 38),
      at,
    ])
    for (let j = 1; j < points.length; j++)
      b.beam(points[j - 1], points[j], thickness, color, light ? 'glow' : 'metal')
    for (const x of [10 - radius, 10 + radius])
      b.box(x, archHeight * 0.5, at, thickness, archHeight, 0.089, color, light ? 'glow' : 'metal')
  }
  for (const side of [-1, 1]) {
    const z = -6 + side * 7,
      face = side === 1 ? 0 : pi
    const surround = new T.Shape()
    surround.moveTo(-3.02, archHeight)
    for (let i = 0; i <= 48; i++)
      surround.lineTo(-2.97 * Math.cos((i * pi) / 48), archHeight + 2.97 * Math.sin((i * pi) / 48))
    surround.lineTo(3.02, high)
    surround.lineTo(-3.02, high)
    surround.closePath()
    const apron = new T.Mesh(
      new T.ShapeGeometry(surround),
      new T.MeshPhongMaterial({ color: '#162c43', side: T.DoubleSide }),
    )
    apron.position.set(10, 0, z)
    o.group.add(apron)
    const inner = new T.Mesh(apron.geometry.clone(), material(o, 'back', 7.38))
    inner.rotation.y = face + pi
    inner.position.set(10, 0, z - 0.274 * side)
    o.group.add(inner)
    arch(z + 0.031 * side, 2.974, 0.21, metal)
    arch(z + 0.14 * side, 3.022, 0.044, '#a9ecfa', true)
    arch(z + 0.12 * side, 3.165, 0.05, bronze)
    b.at(10, z, face, () => {
      b.panel(0, 5.217, 0.122, 4.331, 0.866, banner('鲨影隧道', 'SHARK PASSAGE', '#93dbde'))
      for (let i = -7; i <= 7; i++)
        b.box(i * 0.374, (high + 5.895) * 0.5, 0.039, 0.076, high - 5.895, 0.166, '#395063', 'metal')
    })
    const x = 10 + side * 2.88
    b.box(x, 0.121, -6, 0.19, 0.242, 14, navy)
    b.box(x, 0.075, -6, 0.215, 0.044, 14, '#9aecff', 'glow')
    b.box(x, 0.841, -6, 0.06, 0.06, 14.23, nickel, 'metal')
    b.box(x, 0.802, -6, 0.045, 0.013, 14.13, '#b4f0fb', 'glow')
    for (let z = -12.72; z < 1.1; z += 1.47) b.box(x, 0.532, z, 0.043, 0.677, 0.044, metal, 'metal')
  }
  for (let z = -10.62; z < -0.361; z += 2.38) {
    arch(z, 2.993, 0.043, metal)
    arch(z + 0.022, 2.982, 0.016, '#80c7d1', true)
  }
}
export function seals(b: Build, floor: number) {
  for (const p of exhibits.filter((p) => p.floor === floor)) {
    const { x, z } = p.plaque
    if (p.id === '6-tunnel') continue
    const mount = transform({ x, z }, p.face, 0, -0.178)
    b.at(mount.x, mount.z, p.face, () => {
      const d =
        p.habitat === 'moon' || p.habitat === 'pink' || p.habitat === 'swirl' || p.habitat === 'stars'
          ? 0
          : 1.54
      b.box(d, 0.635, 0.138, 0.132, 0.617, 0.087, bronze, 'metal')
      b.form('box', d, 0.922, 0.155, 0.941, 0.386, 0.047, dark, 'matte', 0, -0.52)
      b.panel(d, 0.938, 0.177, 0.917, 0.367, caption(p), 0, -0.52)
      b.box(d, 0.657, 0.147, 0.062, 0.35, 0.087, nickel, 'metal')
    })
  }
}
