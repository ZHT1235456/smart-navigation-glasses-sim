import * as T from 'three'
import type { Route } from '../core/route'
import { dist } from '../core/mall'
import { isSea } from '../core/ocean'

// A sequence of low AR chevrons follows the walking surface. Dot spacing is
// measured along the whole polyline, including curves around a round balustrade.
export function paintPath(route: Route, floor: number) {
  const sea = isSea(floor)
  const positions: number[] = [],
    colors: number[] = [],
    color = new T.Color()
  let along = 0,
    next = 1.54
  for (let i = 1; i < route.length && along < 25; i++) {
    const p = route[i - 1],
      q = route[i],
      len = dist(p, q)
    if (p.floor !== floor || q.floor !== floor) break
    if (len < 1e-4) continue
    const x = (q.x - p.x) / len,
      z = (q.z - p.z) / len
    const put = (t: number, w: number, h: number, alpha: number) => {
      positions.push(p.x + t * x - z * w, h, p.z + t * z + x * w)
      colors.push(color.r, color.g, color.b, alpha)
    }
    const width = 0.397
    for (let j = 0; j < Math.min(len, 25 - along); j += 0.42) {
      const t = Math.min(j + 0.19, len)
      color.setHex(sea ? 0x75dcfc : 0xcd7227)
      for (const [depth, side] of [
        [j, -1],
        [j, 1],
        [t, 1],
        [j, -1],
        [t, 1],
        [t, -1],
      ])
        put(depth, 0.028 * side, 0.091, 0.63)
    }
    while (next < along + len && next < 25) {
      const t = next - along
      for (let i = 0; i < 3; i++) {
        const r = width + [0.082, 0.038, 0][i],
          y = 0.103 + 0.009 * i,
          delta = [0.167, 0.131, 0.092][i]
        color.setHex((sea ? [0x163960, 0x5fe2ff, 0xefffff] : [0x95431d, 0xffac36, 0xfff8de])[i])
        const alpha = [0.73, 0.98, 1][i]
        for (const s of [-1, 1]) {
          const tip = t + r * 0.38
          put(tip + delta, 0, y, alpha)
          put(tip - r * 0.85 + delta, r * s, y, alpha)
          put(tip - r * 0.85 - delta, r * s, y, alpha)
          put(tip - r * 0.85 - delta, r * s, y, alpha)
          put(tip - delta, 0, y, alpha)
          put(tip + delta, 0, y, alpha)
        }
      }
      next += 2.18
    }
    along += len
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 4))
  const mat = new T.MeshBasicMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
  })
  const mesh = new T.Mesh(geometry, mat)
  // Composite over the frit and glazing on the walkable glass spans.
  mesh.renderOrder = 4
  return mesh
}
