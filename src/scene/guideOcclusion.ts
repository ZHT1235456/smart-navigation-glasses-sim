import type { Assembly } from './guideHull'
import maps from './guideLightMap.json'

// Weld coincident positions for the light map only. Surface normals and
// the boundary of an inlay stay independent on the visible mesh.
type Region = 'helmet' | 'shoulder' | 'chest'
type Part = `${Assembly['suit']}-${Region}`
function key(x: number, y: number, z: number) {
  // Coordinates within a rigid assembly, quantised to 0.1 mm.
  return (Math.round(x * 1e4) * 8192 + Math.round(y * 1e4)) * 8192 + Math.round(z * 1e4)
}
export function samples(a: Assembly, side = 1) {
  const ids = new Map<number, number>()
  const points: number[] = [],
    normals: number[] = [],
    triangles: number[] = []
  for (const g of a.parts[0]) {
    const { position: p, normal: n } = g.attributes
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) * side,
        y = p.getY(i),
        z = p.getZ(i)
      const code = key(x, y, z)
      let index = ids.get(code)
      if (index === undefined) {
        index = ids.size
        ids.set(code, index)
        points.push(x, y, z)
        normals.push(n.getX(i) * side, n.getY(i), n.getZ(i))
      }
      triangles.push(index)
    }
  }
  // Using spatial order lets a left and right shoulder share one bake
  // even though the triangles have opposite winding.
  const order = Array.from(ids.values()).sort(
    (i, j) =>
      key(points[i * 3], points[i * 3 + 1], points[i * 3 + 2]) -
      key(points[j * 3], points[j * 3 + 1], points[j * 3 + 2]),
  )
  return { points, normals, triangles, order }
}

export function shade(a: Assembly, part: Region, side = 1) {
  const name: Part = `${a.suit}-${part}`
  const encoded = (maps as Partial<Record<Part, string>>)[name]
  if (!encoded) return
  const { order, triangles } = samples(a, side)
  const data = atob(encoded)
  // Allow modelling new shapes in the live preview before rebaking them.
  if (data.length !== order.length) return
  const weights = new Float32Array(order.length)
  for (let i = 0; i < order.length; i++) weights[order[i]] = data.charCodeAt(i) / 255
  let index = 0
  for (const g of a.parts[0]) {
    const rgb = g.getAttribute('color')
    for (let i = 0; i < rgb.count; i++) {
      const amount = weights[triangles[index++]]
      rgb.setXYZ(i, rgb.getX(i) * amount, rgb.getY(i) * amount, rgb.getZ(i) * amount)
    }
  }
}
