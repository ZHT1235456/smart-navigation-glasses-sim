import * as T from 'three'
import { Assembly, pi } from './guideHull'

// Dimensions in millimetres. A finish can change across a row without
// splitting the normals along its boundary. One draw per material per joint.
type Paint = string | { light: string }
export const glow = (light: string): Paint => ({ light })
export const pos = (x: number, y: number, z: number) => new T.Vector3(x, y, z)
type GridPoint = (i: number, j: number) => T.Vector3
type Finish = (i: number, j: number) => Paint

export function surface(
  a: Assembly,
  width: number,
  height: number,
  point: GridPoint,
  finish: Finish,
  side = 1,
  loopU = false,
  loopV = false,
) {
  const columns = width + 1
  const size = columns * (height + 1)
  const positions = Array.from({ length: size }, (_, k) => point(k % columns, Math.floor(k / columns)))
  const index = (i: number, j: number) =>
    (loopV ? (height + j) % height : Math.min(height, Math.max(j, 0))) * columns +
    (loopU ? (width + i) % width : Math.min(width, Math.max(i, 0)))
  const normals = positions.map((_, k) => {
    const i = k % columns,
      j = Math.floor(k / columns)
    const u = positions[index(i + 1, j)].clone().sub(positions[index(i - 1, j)])
    const v = positions[index(i, j + 1)].clone().sub(positions[index(i, j - 1)])
    return u.cross(v).normalize()
  })
  const batches = new Map<string, { p: number[]; n: number[]; color: string; lit: boolean }>()
  for (let j = 0; j < height; j++)
    for (let i = 0; i < width; i++) {
      const paint = finish(i, j)
      const lit = typeof paint !== 'string'
      const color = lit ? paint.light : paint
      const id = lit ? '+' + color : color
      let batch = batches.get(id)
      if (!batch) batches.set(id, (batch = { p: [], n: [], color, lit }))
      const k = j * columns + i
      const corners = [k, k + 1, k + 1 + columns, k + columns]
      for (const c of side === 1 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) {
        const p = positions[corners[c]]
        const n = normals[corners[c]]
        batch.p.push(p.x * side * 0.001, p.y * 0.001, p.z * 0.001)
        batch.n.push(n.x * side, n.y, n.z)
      }
    }
  for (const { p, n, color, lit } of batches.values()) {
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(p, 3))
    geo.setAttribute('normal', new T.Float32BufferAttribute(n, 3))
    a.add(geo, 0, 0, 0, color, 0, 0, 0, lit)
  }
}

// Full shells are specified from the lower rim to the upper one. The dip
// follows the front of the chest or collar and eases off toward the sides.
type Band = [y: number, w: number, d: number, z: number, dip: number, finish: Paint]
export function cowl(a: Assembly, rows: Band[], count = 56) {
  surface(
    a,
    count,
    rows.length - 1,
    (i, j) => {
      const t = (i * 2 * pi) / count
      const [y, w, d, z, dip] = rows[j]
      const c = Math.cos(t)
      const peak = Math.sqrt(0.024 + Math.sin(t) ** 2) - 0.155
      return pos(w * Math.sin(t), y - dip * (1 - peak) * Math.max(0, c), z + d * c)
    },
    (_, j) => rows[j][5],
    1,
    true,
  )
}

// A feather is a closed sweep with two rounded ends. The rails describe
// the long edges, the last number is the radius of the short axis. End
// caps continue the local normal with a quarter circle instead of letting
// the final cross-section collapse into a sharp point along the rail.
type Rib = [number, number, number, number, number, number, number]
interface Feather {
  color: string
  edge?: Paint
  inner?: string
  heel?: number
  toe?: number
  steps?: number
  back?: Paint
  spots?: [number, number, number][]
  piping?: number
}
export function plume(a: Assembly, side: number, rails: Rib[], config: Feather) {
  const { color, edge = color, inner = color, heel = 12, toe = 18, steps = 3, piping = 1 } = config
  const left = new T.CatmullRomCurve3(rails.map((r) => pos(r[0], r[1], r[2])))
  const right = new T.CatmullRomCurve3(rails.map((r) => pos(r[3], r[4], r[5])))
  const count = (rails.length - 1) * steps,
    slices = 20,
    cap = 4
  const stations = Array.from({ length: count + cap * 2 + 1 }, (_, i) => {
    const t = Math.max(0, Math.min(count, i - cap))
    const f = t / count
    const l = left.getPoint(f),
      r = right.getPoint(f)
    const centre = l.clone().lerp(r, 0.5),
      half = r.clone().sub(centre)
    const normal = left.getTangent(f).add(right.getTangent(f)).cross(half).normalize()
    const idx = Math.min(rails.length - 2, Math.floor(t / steps))
    const radius = T.MathUtils.lerp(rails[idx][6], rails[idx + 1][6], t / steps - idx)
    const phi = ((i - cap - t) * pi) / (2 * cap)
    const scale = Math.max(0.00001, Math.cos(phi))
    centre.addScaledVector(half.clone().cross(normal).normalize(), Math.sin(phi) * (phi < 0 ? heel : toe))
    return { centre, half: half.multiplyScalar(scale), normal: normal.multiplyScalar(radius * scale) }
  })
  const at = (i: number, j: number) => {
    const { centre, half, normal } = stations[i]
    // Sample the edge more densely than the broad enamel surfaces.
    const arc =
      j === 1
        ? 0.56
        : j === slices - 1
          ? slices - 0.56
          : j === slices / 2 - 1
            ? j + 0.4
            : j === slices / 2 + 1
              ? j - 0.4
              : j
    const theta = (2 * pi * arc) / slices
    return centre.clone().addScaledVector(half, -Math.cos(theta)).addScaledVector(normal, Math.sin(theta))
  }
  surface(
    a,
    stations.length - 1,
    slices,
    at,
    (_, j) => {
      if (j < piping || j >= slices - piping) return edge
      if (config.back && (j === slices / 2 - 1 || j === slices / 2)) return config.back
      return j >= slices * 0.5 ? inner : color
    },
    side,
    false,
    true,
  )
  for (const [u, j, r] of config.spots ?? []) {
    const centre = at(cap + Math.round(u * count), j).multiplyScalar(0.001)
    a.add(
      new T.SphereGeometry(r * 0.001, 8, 5),
      centre.x * side,
      centre.y,
      centre.z,
      '#aff5ff',
      0,
      0,
      0,
      true,
    )
  }
}

// A rubber surround rolls into a slightly domed, recessed centre. Local
// coordinates are mirrored for the two ear covers.
export function bezel(
  a: Assembly,
  x: number,
  y: number,
  z: number,
  rad: number,
  body: string,
  trim: string,
  lamp: Paint,
  side = 0,
) {
  const rows: [number, number, Paint][] = [
    [1.01, -0.25, body],
    [1, -0.03, body],
    [0.975, 0.058, body],
    [0.935, 0.114, trim],
    [0.87, 0.159, trim],
    [0.798, 0.163, body],
    [0.759, 0.148, body],
    [0.726, 0.125, lamp],
    [0.68, 0.117, lamp],
    [0.633, 0.119, body],
    [0.589, 0.136, body],
    [0.52, 0.165, body],
    [0.34, 0.21, body],
    [0.18, 0.229, body],
    [0.001, 0.234, body],
  ]
  surface(
    a,
    48,
    rows.length - 1,
    (i, j) => {
      const [r, h] = rows[j]
      const t = (i * 2 * pi) / 48
      const u = rad * r * Math.cos(t),
        v = rad * r * Math.sin(t),
        w = rad * h
      return side ? pos(x + w, y + v, z - u) : pos(x + u, y + v, z + w)
    },
    (_, j) => rows[j][2],
    side || 1,
    true,
  )
}
