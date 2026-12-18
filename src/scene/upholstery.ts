import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { Random } from '../core/localization'

// The slub of short threads is baked once per floor. Mipmaps let it settle
// into a plain tint at aisle distances.
export function linen(c: CanvasRenderingContext2D) {
  const random = new Random(4921)
  c.fillStyle = '#f5f1ea'
  c.fillRect(0, 0, 512, 320)
  for (let v = 0; v < 320; v += 2) {
    c.fillStyle = v % 4 ? '#59352d1c' : '#8f755416'
    c.fillRect(0, v, 512, 1)
    for (let u = v % 4; u < 512; u += 4) {
      c.fillStyle = random.next() > 0.36 ? '#ffffffb1' : '#472c231e'
      c.fillRect(u, v, 1.5, 2.25)
    }
  }
  for (let j = 0; j < 4800; j++) {
    const x = random.next() * 512,
      y = random.next() * 320
    c.fillStyle = j % 5 === 0 ? '#644f4134' : '#fffdee56'
    c.fillRect(x, y, 2 + random.next() * 9, 1)
  }
}

export const buttonOffset = 0.205
export function cushion(back: boolean, low = false) {
  const g = new T.BoxGeometry(1, 1, 1, low ? 6 : 26, back ? (low ? 4 : 16) : 6, back ? 6 : low ? 4 : 16)
  const pos = g.getAttribute('position')
  const rgb = new Float32Array(pos.count * 3)
  const basis = (x: number, y: number, z: number) => {
    const r = (Math.abs(x) ** 7 + Math.abs(y) ** 7 + Math.abs(z) ** 7) ** (-1 / 7) * 0.5
    return new T.Vector3(x * r, y * r, z * r)
  }
  for (let i = 0; i < pos.count; i++) {
    const p = basis(pos.getX(i), pos.getY(i), pos.getZ(i))
    let light = 0.99 - 0.23 * Math.max(0, -p.y * 2) - 0.173 * Math.max(0, -p.z * 2)
    if (back && p.z > 0.31) {
      const q = ((Math.abs(p.x) - buttonOffset) * 14) ** 2 + (p.y * 9.6) ** 2
      const tuck = Math.exp(-q)
      p.z -= 0.109 * tuck
      light -= 0.369 * tuck
    } else if (!back && p.y > 0.33) {
      p.y -= 0.032 * Math.exp(-14 * p.x * p.x - 11 * p.z * p.z)
    }
    pos.setXYZ(i, p.x, p.y, p.z)
    rgb.set([light, light, light], i * 3)
  }
  g.setAttribute('color', new T.BufferAttribute(rgb, 3))
  g.computeVertexNormals()
  if (low) return g
  // Follow the face perimeter with a continuous rolled seam.
  const pts: T.Vector3[] = []
  for (let i = 0; i < 64; i++) {
    const a = (i * Math.PI) / 32,
      x = Math.cos(a),
      y = Math.sin(a)
    const r = (Math.abs(x) ** 8 + Math.abs(y) ** 8) ** -0.125
    pts.push(back ? basis(x * r, y * r, 0.866) : basis(x * r, 0.866, y * r))
  }
  const oval = new T.CatmullRomCurve3(pts, true)
  const welt = new T.TubeGeometry(oval, 80, 0.011, 5, true)
  const tint = new Float32Array(welt.getAttribute('position').count * 3).fill(0.64)
  welt.setAttribute('color', new T.BufferAttribute(tint, 3))
  const result = mergeGeometries([g, welt])
  g.dispose()
  welt.dispose()
  return result
}
