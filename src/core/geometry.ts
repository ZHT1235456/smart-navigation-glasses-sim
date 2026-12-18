import Clipper from 'clipper-lib'
import { clamp, dist, type Vec, type Pose } from './mall'
import { publicAreas as decks, type Poly } from './layout'

export const BODY = 0.36
export const CLEARANCE = 0.83
const K = 1000
type FloorPoint = Vec & { floor?: number }
type Segment = { a: Vec; b: Vec; minX: number; maxX: number; minZ: number; maxZ: number }
function makeRegion(floor: number, r: number) {
  // Offset all contours together so passageways that are narrower than a person
  // close, and overlapping obstacle buffers form a single perimeter.
  const deck = decks[floor]
  const contours = [deck.outline, ...deck.blocks.map((b) => b.poly)]
  const paths = contours.map((poly, i) => {
    const path = poly.map(({ x, z }) => ({ X: Math.round(x * K), Y: Math.round(z * K) }))
    if (Clipper.Clipper.Orientation(path) !== (i === 0)) path.reverse()
    return path
  })
  const co = new Clipper.ClipperOffset(2, 0.05 * K)
  co.AddPaths(paths, Clipper.JoinType.jtMiter, Clipper.EndType.etClosedPolygon)
  const out: Clipper.Paths = []
  co.Execute(out, -Math.max(0.001, r) * K)
  const rings: Poly[] = out.map((array) => array.map(({ X, Y }) => ({ x: X / K, z: Y / K })))
  const edges: Segment[] = [],
    vertices: Vec[] = []
  for (const ring of rings)
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length],
        p = ring[(i + ring.length - 1) % ring.length]
      edges.push({
        a,
        b,
        minX: Math.min(a.x, b.x),
        maxX: Math.max(a.x, b.x),
        minZ: Math.min(a.z, b.z),
        maxZ: Math.max(a.z, b.z),
      })
      if ((a.x - p.x) * (b.z - a.z) - (a.z - p.z) * (b.x - a.x) < -1e-6) vertices.push(a)
    })
  return { vertices, edges }
}
const regions = new Map<number, ReturnType<typeof makeRegion>>()
function region(f: number, r: number) {
  const k = f * 10000 + Math.round(1000 * r)
  let area = regions.get(k)
  if (!area) {
    area = makeRegion(f, r)
    regions.set(k, area)
  }
  return area
}
function closest(p: Vec, e: Segment) {
  const { a, b } = e,
    x = b.x - a.x,
    z = b.z - a.z
  const t = clamp(((p.x - a.x) * x + (p.z - a.z) * z) / (x * x + z * z), 0, 1)
  return { x: a.x + t * x, z: a.z + t * z }
}
export function walkable(p: FloorPoint, r = BODY) {
  const f = p.floor ?? 1
  if (!Number.isFinite(p.x + p.z) || !decks[f]) return false
  let inside = false
  for (const e of region(f, r).edges) {
    if (p.z < e.minZ - 1e-6 || p.z > e.maxZ + 1e-6 || p.x > e.maxX + 1e-6) continue
    const { a, b } = e
    if (p.x >= e.minX - 1e-6 && Math.abs((b.x - a.x) * (p.z - a.z) - (b.z - a.z) * (p.x - a.x)) < 1e-7)
      return true
    if (a.z > p.z !== b.z > p.z && p.x < a.x + ((p.z - a.z) * (b.x - a.x)) / (b.z - a.z)) inside = !inside
  }
  return inside
}
export function project<T extends FloorPoint>(p: T, r = BODY): T {
  if (walkable(p, r)) return { ...p }
  let best = Infinity,
    result = p
  for (const edge of region(p.floor ?? 1, r).edges) {
    const q = closest(p, edge),
      d = dist(q, p)
    if (d < best) {
      best = d
      result = { ...p, ...q }
    }
  }
  return result
}
export function visible(a: FloorPoint, b: FloorPoint, r = BODY) {
  if (a.floor !== undefined && b.floor !== undefined && a.floor !== b.floor) return false
  const f = a.floor ?? b.floor ?? 1
  const dx = b.x - a.x,
    dz = b.z - a.z
  const x0 = Math.min(a.x, b.x),
    x1 = Math.max(a.x, b.x),
    z0 = Math.min(a.z, b.z),
    z1 = Math.max(a.z, b.z)
  for (const e of region(f, Math.max(0, r - 0.002)).edges) {
    if (e.minX > x1 || e.maxX < x0 || e.minZ > z1 || e.maxZ < z0) continue
    const ux = e.b.x - e.a.x,
      uz = e.b.z - e.a.z
    const den = dx * uz - dz * ux
    if (Math.abs(den) < 1e-10) continue
    const tx = e.a.x - a.x,
      tz = e.a.z - a.z
    const t = (tx * uz - tz * ux) / den,
      u = (tx * dz - tz * dx) / den
    if (t > 1e-7 && t < 1 - 1e-7 && u >= -1e-8 && u <= 1 + 1e-8) return false
  }
  return true
}
export const corners = (floor: number) =>
  region(floor, CLEARANCE + 0.014).vertices.map((p) => ({ ...p, floor }))
export function move(p: Pose, dx: number, dz: number): Pose {
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.14))
  let at = p
  for (let i = 0; i < n; i++) {
    const next = { floor: p.floor, x: at.x + dx / n, z: at.z + dz / n }
    const slide = project(next)
    if (dist(at, slide) < 0.17 && visible(at, slide)) at = slide
  }
  return at
}
