import * as T from 'three'
import { Random } from '../core/localization'

// One curved vein pattern shared by the instanced leaves. The mip levels
// average out the narrow strokes in distant crowns.
export function venation(c: CanvasRenderingContext2D) {
  const r = new Random(1923)
  const light = c.createLinearGradient(0, 0, 128, 0)
  for (const [k, col] of [
    [0, '#e6efdb'],
    [0.26, '#f4f7e8'],
    [0.49, '#dfedd6'],
    [0.52, '#c4d7c6'],
    [0.8, '#e4efdb'],
    [1, '#e7ecd6'],
  ] as const)
    light.addColorStop(k, col)
  c.fillStyle = light
  c.fillRect(0, 0, 128, 256)
  for (const s of [-1, 1]) {
    for (let i = 0; i < 17; i++) {
      const y = 10 + 13 * i + r.next() * 5 + s * 3
      c.beginPath()
      c.moveTo(64, y)
      c.bezierCurveTo(64 + s * 23, y - 17, 64 + s * 42, y - 14, 64 + s * 68, y - 49)
      c.strokeStyle = i % 2 ? '#afc8a73d' : '#ffffeba1'
      c.lineWidth = i % 2 ? 1.2 : 2.2
      c.stroke()
    }
  }
  for (let i = 0; i < 3200; i++) {
    c.fillStyle = i % 2 ? '#42683814' : '#fff9ea22'
    c.fillRect(r.next() * 128, r.next() * 256, 1 + r.next() * 2, 1 + r.next() * 2)
  }
  c.fillStyle = '#ffffd7'
  c.beginPath()
  c.moveTo(61, 256)
  c.lineTo(64, 9)
  c.lineTo(66, 256)
  c.fill()
}

// Folded leaf blades shade from a dark midrib to lighter tips. Both sides
// share the same surface, so there are no camera-facing cards in a crown.
function patch(simplified = false) {
  const positions: number[] = [],
    colors: number[] = [],
    uv: number[] = [],
    indices: number[] = []
  function vertex(p: T.Vector3, light: number, u = 0.5, v = 0.5) {
    positions.push(p.x, p.y, p.z)
    colors.push(light, light, light)
    uv.push(u, v)
    return positions.length / 3 - 1
  }
  function blade(
    base: T.Vector3,
    dir: T.Vector3,
    side: T.Vector3,
    bend: T.Vector3,
    w: number,
    shade: number,
    round = false,
  ) {
    const root = vertex(base, shade * 0.38, 0.5, 0)
    if (!round) {
      const at = (t: number, d: number, h: number, l: number) =>
        vertex(
          base
            .clone()
            .addScaledVector(dir, t)
            .addScaledVector(side, d * w)
            .addScaledVector(bend, t * t + h),
          shade * l,
          0.5 + d * 0.5,
          t,
        )
      if (simplified) {
        const l = at(0.49, -1, -0.025, 1.04),
          r = at(0.51, 1, 0, 1.13),
          tip = at(1, 0, 0, 1.22)
        indices.push(root, tip, l, root, r, tip)
        return
      }
      const left = at(0.276, -0.76, -0.022, 0.96),
        right = at(0.254, 0.76, -0.01, 1.07)
      const rib = at(0.493, 0, 0.12, 0.85)
      const l = at(0.583, -0.977, -0.013, 1.03),
        r = at(0.565, 0.98, 0.01, 1.14)
      const a = at(0.808, -0.61, 0, 1.11),
        b = at(0.81, 0.54, 0, 1.13)
      const tip = at(1, 0, 0, 1.22)
      indices.push(
        root,
        rib,
        left,
        root,
        right,
        rib,
        left,
        rib,
        l,
        rib,
        right,
        r,
        l,
        rib,
        a,
        rib,
        r,
        b,
        a,
        rib,
        tip,
        rib,
        b,
        tip,
      )
      return
    }
    const mid = base.clone().addScaledVector(dir, 0.46)
    const tip = base.clone().add(dir).add(bend)
    if (simplified) {
      const l = vertex(mid.clone().addScaledVector(side, -w * 1.165), shade)
      const r = vertex(mid.clone().addScaledVector(side, w * 1.165), shade * 1.06)
      const p = vertex(tip.clone().addScaledVector(side, -w * 0.61), shade * 1.005)
      const q = vertex(tip.clone().addScaledVector(side, w * 0.61), shade * 1.12)
      indices.push(root, r, l, l, r, p, p, r, q)
      return
    }
    const a = vertex(mid.clone().addScaledVector(side, -w).addScaledVector(bend, 0.17), shade)
    const b = vertex(mid.clone().addScaledVector(bend, 0.39), shade * 0.76)
    const c = vertex(mid.clone().addScaledVector(side, w).addScaledVector(bend, 0.17), shade * 1.06)
    const d = vertex(tip, shade * 1.12)
    indices.push(root, b, a, root, c, b)
    {
      const e = vertex(
        tip
          .clone()
          .addScaledVector(side, -w * 0.78)
          .addScaledVector(dir, -0.13),
        shade * 1.07,
      )
      const f = vertex(
        tip
          .clone()
          .addScaledVector(side, w * 0.78)
          .addScaledVector(dir, -0.13),
        shade * 1.04,
      )
      indices.push(a, b, e, b, d, e, b, c, f, b, f, d)
    }
  }
  function finish() {
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    geometry.setIndex(indices)
    geometry.computeVertexNormals()
    return geometry
  }
  return { blade, finish }
}

export function shrub(crown = false, simplified = false) {
  const rng = new Random(crown ? 275 : 1028),
    random = () => rng.next()
  const { blade, finish } = patch(simplified)
  const n = crown ? 116 : 46
  for (let i = 0; i < n; i++) {
    const a = i * 2.39996,
      up = 1 - ((crown ? 1.92 : 1.31) * (i + 0.5)) / n
    const r = Math.sqrt(1 - up * up)
    const h = crown ? 0.19 + 0.24 * random() : 0.075 + 0.21 * random()
    const radial = new T.Vector3(Math.cos(a) * r, up, Math.sin(a) * r)
    const side = new T.Vector3(-Math.sin(a), 0.65 * random() - 0.325, Math.cos(a)).normalize()
    const base = radial.clone().multiplyScalar(h)
    if (!crown) base.y -= 0.101
    const scale = (crown ? 0.13 : 0.32) * (0.73 + random() * 0.48)
    const delta = radial
      .clone()
      .multiplyScalar(scale)
      .addScaledVector(side, (random() - 0.5) * scale * 0.95)
    delta.y += crown ? 0.048 : 0.165
    const bend = new T.Vector3(0, -scale * (0.24 + random() * 0.45), 0)
    blade(
      base,
      delta,
      side,
      bend,
      scale * (simplified ? 1.29 : 1) * (0.248 + random() * 0.143),
      (0.56 + random() * 0.62 + up * 0.22) * (0.85 + 0.43 * h),
    )
  }
  return finish()
}
export function bloom(simplified = false) {
  const { blade, finish } = patch(simplified)
  const count = simplified ? 15 : 24
  for (let i = 0; i < count; i++) {
    const a = i * 2.4,
      t = i / count,
      x = Math.sin(a),
      z = Math.cos(a)
    const p = new T.Vector3(x, 0.12, z),
      base = p.clone().multiplyScalar(0.038 + 0.075 * t)
    const d = new T.Vector3(x * (0.425 - t * 0.34), 0.38 + 0.29 * t, z * (0.425 - t * 0.34))
    const side = new T.Vector3(z, 0, -x)
    blade(
      base,
      d,
      side,
      new T.Vector3(0, -0.16 + 0.07 * t, 0),
      0.18 - 0.12 * t,
      0.67 + (i % 4) * 0.08 + 0.16 * t,
      true,
    )
  }
  const g = finish()
  g.translate(0, -0.22, 0)
  return g
}

// A flared base, a shallow bend and an irregular cross section. Both ends
// stay on the branch axis so twigs can be attached by their endpoints.
export function branch(far = false) {
  const geo = new T.CylinderGeometry(0.31, 0.502, 1, far ? 6 : 11, far ? 2 : 6)
  const p = geo.getAttribute('position')
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i),
      v = p.getY(i) + 0.5
    const a = Math.atan2(x, z)
    const r = 1 + 0.063 * Math.cos(3 * a + v) + 0.036 * Math.sin(6 * a - 3 * v) + 0.144 * (1 - v) ** 4
    p.setXYZ(i, x * r + 0.108 * Math.sin(6.283 * v), v - 0.5, z * r + 0.136 * Math.sin(Math.PI * v))
  }
  geo.computeVertexNormals()
  return geo
}

export function bark(c: CanvasRenderingContext2D) {
  const r = new Random(13511)
  const shade = c.createLinearGradient(0, 0, 0, 512)
  shade.addColorStop(0, '#e0dcd3')
  shade.addColorStop(0.7, '#d3cdc2')
  shade.addColorStop(1, '#ada292')
  c.fillStyle = shade
  c.fillRect(0, 0, 256, 512)
  for (let n = 0; n < 730; n++) {
    const x = r.next() * 256,
      y = r.next() * 580 - 65,
      w = 1 + 3 * r.next(),
      h = 4 + 72 * r.next()
    c.beginPath()
    c.moveTo(x, y)
    c.bezierCurveTo(x + w, y + h * 0.3, x - w * 0.57, y + h * 0.8, x + 0.79 * w, y + h)
    c.lineWidth = w * (r.next() * 0.71 + 0.45)
    c.strokeStyle = n % 4 === 1 ? '#fff9e867' : n % 3 ? '#6f584c3a' : '#44352952'
    c.stroke()
  }
  for (let n = 0; n < 1240; n++) {
    c.fillStyle = n % 2 ? '#4c312d42' : '#fffbcc45'
    c.fillRect(r.next() * 256, r.next() * 512, 0.41 + r.next() * 2.32, 1 + r.next() * 5)
  }
}
