// Bake diffuse occlusion into the rigid parts of the guide. This is
// independent of the camera, game lighting and the attitude of the head.
import { readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { Assembly } from '../src/scene/guideHull'
import { animalHelm, shoulderWing } from '../src/scene/guideFauna'
import { breastplate } from '../src/scene/guideCrest'
import { samples } from '../src/scene/guideOcclusion'

function bake(shell: Assembly) {
  const { points, triangles, order, normals } = samples(shell)
  const n = order.length
  const dim = 384,
    rays = 128
  const map = new Float32Array(dim * dim)
  const x = new Float64Array(n),
    y = new Float64Array(n),
    z = new Float64Array(n)
  const light = new Float64Array(n),
    weight = new Float64Array(n)
  const up = new Vector3(0, 1, 0)
  const origin = new Vector3()
  for (let i = 0; i < n; i++) origin.add(new Vector3().fromArray(points, i * 3))
  origin.divideScalar(n)
  let radius = 0
  for (let i = 0; i < n; i++)
    radius = Math.max(radius, origin.distanceTo(new Vector3().fromArray(points, 3 * i)))
  const scale = (dim * 0.5 - 3) / radius
  for (let ray = 0; ray < rays; ray++) {
    // Orthographic depth buffers distributed over a Fibonacci sphere.
    const f = new Vector3().setFromSphericalCoords(
      1,
      Math.acos(1 - (2 * (ray + 0.5)) / rays),
      ray * 2.399963229728653,
    )
    const u = up.clone().cross(f).normalize()
    const v = f.clone().cross(u).normalize()
    const p = new Vector3()
    for (let i = 0; i < n; i++) {
      p.fromArray(points, 3 * i).sub(origin)
      x[i] = p.dot(u) * scale + dim * 0.5
      y[i] = p.dot(v) * scale + dim * 0.5
      z[i] = p.dot(f)
    }
    map.fill(-Infinity)
    for (let k = 0; k < triangles.length; k += 3) {
      const a = triangles[k],
        b = triangles[k + 1],
        c = triangles[k + 2]
      const xs = Math.ceil(Math.min(x[a], x[b], x[c])),
        xe = Math.floor(Math.max(x[a], x[b], x[c]))
      const ys = Math.ceil(Math.min(y[a], y[b], y[c])),
        ye = Math.floor(Math.max(y[a], y[b], y[c]))
      const dx = x[b] - x[a],
        dy = y[b] - y[a],
        du = x[c] - x[a],
        dv = y[c] - y[a]
      const area = dx * dv - du * dy
      if (Math.abs(area) < 1e-7) continue
      const areaInv = 1 / area
      for (let j = ys; j <= ye; j++)
        for (let i = xs; i <= xe; i++) {
          const h = i - x[a],
            r = j - y[a]
          const m = (h * dv - r * du) * areaInv,
            t = (r * dx - h * dy) * areaInv
          if (m < 0 || t < 0 || m + t > 1) continue
          const d = z[a] + m * (z[b] - z[a]) + t * (z[c] - z[a])
          const idx = i + j * dim
          if (map[idx] < d) map[idx] = d
        }
    }
    for (let i = 0; i < n; i++) {
      const facing = p.fromArray(normals, i * 3).dot(f)
      if (facing <= 0) continue
      const depth = map[Math.round(x[i]) + dim * Math.round(y[i])] - z[i]
      // Bias along the surface normal to avoid self-shadowing grazes.
      const occluded = depth * Math.max(0.25, facing) > 0.0016
      weight[i] += facing
      if (!occluded) light[i] += facing
    }
  }
  const bytes = Buffer.alloc(n)
  for (let j = 0; j < n; j++) {
    const i = order[j]
    const factor = light[i] / Math.max(1, weight[i])
    bytes[j] = Math.round(255 * (0.115 + 0.885 * factor ** 1.58))
  }
  return bytes.toString('base64')
}

const result: Record<string, string> = {}
for (const suit of ['falcon', 'manta', 'alloy'] as const) {
  const head = new Assembly(suit),
    wing = new Assembly(suit),
    chest = new Assembly(suit)
  animalHelm(head)
  shoulderWing(wing, 1)
  breastplate(chest)
  for (const [part, a] of Object.entries({ helmet: head, shoulder: wing, chest })) {
    const name = suit + '-' + part
    result[name] = bake(a)
    console.log(name, Buffer.from(result[name], 'base64').length, 'samples')
  }
}
const file = 'src/scene/guideLightMap.json'
const output = JSON.stringify(result, null, 2) + '\n'
if (process.argv.includes('--check'))
  assert.ok(
    readFileSync(file, 'utf8').replaceAll('\r', '') === output,
    'Run npm run bake:guide before packaging the changed guide geometry',
  )
else writeFileSync(file, output)
