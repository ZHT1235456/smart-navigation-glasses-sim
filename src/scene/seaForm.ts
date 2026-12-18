// Original metre-scaled marine geometry. Moving fins are part of the same
// surface as the body so the material can bend an entire school in one draw.
import * as T from 'three'
export type V3 = [number, number, number]
export const tau = Math.PI * 2
export const mix = (a: number, b: number, u: number) => a + (b - a) * u
export type Tint = string | T.Color
type Vertex = (u: number, v: number) => V3
export class Form {
  readonly points: number[] = []
  readonly indices: number[] = []
  readonly colors: number[] = []
  readonly zones: number[] = []
  vertex(p: V3, col: Tint, region = 0) {
    const c = typeof col === 'string' ? new T.Color(col) : col
    const i = this.points.length / 3
    this.points.push(...p)
    this.colors.push(c.r, c.g, c.b)
    this.zones.push(region)
    return i
  }
  // Periodic grids close around bodies. Open grids are used for fins and
  // leaves; indexed corners allow smooth normals without welding silhouettes.
  grid(
    n: number,
    m: number,
    where: Vertex,
    col: Tint | ((u: number, v: number, p: V3) => Tint),
    region = 0,
    loop = true,
  ) {
    const start = this.points.length / 3
    const stride = m + Number(!loop)
    const tint = typeof col === 'string' ? new T.Color(col) : col
    for (let i = 0; i <= n; i++)
      for (let j = 0; j < stride; j++) {
        const u = i / n,
          v = j / m,
          p = where(u, v)
        const a = this.vertex(p, typeof tint === 'function' ? tint(u, v, p) : tint, region)
        if (i && j < m) {
          const b = j === stride - 1 ? a + 1 - stride : a + 1
          this.indices.push(a - stride, b - stride, a, b - stride, b, a)
        }
      }
    return start
  }
  ball(
    x: number,
    y: number,
    z: number,
    a: number,
    b: number,
    d: number,
    col: Tint,
    region = 0,
    n = 12,
    theta = 0,
  ) {
    const co = Math.cos(theta),
      si = Math.sin(theta)
    this.grid(
      Math.max(4, n >> 1),
      n,
      (u, v) => {
        const r = Math.sin(u * Math.PI),
          lon = -a * Math.cos(u * Math.PI),
          lat = b * r * Math.cos(v * tau)
        return [x + lon * co - lat * si, y + lon * si + lat * co, z + d * r * Math.sin(v * tau)]
      },
      col,
      region,
    )
  }
  tube(line: V3[], from: number, to: number, ink: Tint, region = 0, edges = 6) {
    const v = line.map((p) => new T.Vector3(...p))
    const dirs = v.map((_, i) =>
      v[Math.min(v.length - 1, i + 1)]
        .clone()
        .sub(v[Math.max(0, i - 1)])
        .normalize(),
    )
    let x = new T.Vector3(Math.abs(dirs[0].x) < 0.85 ? 1 : 0, Math.abs(dirs[0].x) < 0.85 ? 0 : 1, 0)
    const basis = dirs.map((d) => {
      x = x.clone().addScaledVector(d, -d.dot(x)).normalize()
      return [x, new T.Vector3().crossVectors(x, d)]
    })
    this.grid(
      v.length - 1,
      edges,
      (u, t) => {
        const idx = Math.round(u * (v.length - 1))
        const r = mix(from, to, u)
        const [a, b] = basis[idx]
        return v[idx]
          .clone()
          .addScaledVector(a, r * Math.cos(t * tau))
          .addScaledVector(b, r * Math.sin(t * tau))
          .toArray() as V3
      },
      ink,
      region,
    )
  }
  build() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.points, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3))
    g.setAttribute('zone', new T.Float32BufferAttribute(this.zones, 1))
    g.setIndex(this.indices)
    g.computeVertexNormals()
    g.computeBoundingSphere()
    return g
  }
}
