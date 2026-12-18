import * as T from 'three'
import { floors } from '../core/mall'

export const atria = [
  { x: -16, z: 0, rx: 11.6, rz: 9.7 },
  { x: 17, z: 1, rx: 11.4, rz: 9.1 },
]
// The interior faces follow the pedestrian rail footprint. The outer
// ceiling opening above the viewer is wider to let daylight spill in.
export const lowerCourt = (west: boolean) =>
  west ? { x: -16, z: 0, rx: 10.1, rz: 7.95 } : { x: 17, z: 1, rx: 9.9, rz: 7.3 }

// Only model the galleries observable from the lower landing. On 4F
// there is just one above the viewer. At B1 only the 1F arcade is in
// sight through the escalator wells. The top floor opens directly to sky.
export const levelsAbove = (floor: number) => (floor === 0 ? 1 : Math.min(2, floors.length - floor - 1))
export const roofHeight = (floor: number) => [8.66, 11.88, 17.68][levelsAbove(floor)]
export const haloHeight = (floor: number, west: boolean) => (floor === 5 ? 6.53 : west ? 9.43 : 9.71)

/** Select one row of the atlas baked from the actual shops on that floor.
 * The camera is inside the cylinder, so its horizontal UV runs backwards. */
export function upperArcade(floor: number, west: boolean, map: T.Texture) {
  const row = (floor - 1) * 2 + (west ? 0 : 1)
  const geometry = new T.CylinderGeometry(1, 1, 4.49, 96, 1, true)
  const uv = geometry.getAttribute('uv')
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, 1 - uv.getX(i), 1 - (row + 0.012 + (1 - uv.getY(i)) * 0.976) / 10)
  }
  const shops = new T.Mesh(geometry, new T.MeshBasicMaterial({ map, side: T.BackSide, color: 0xede5de }))
  // Rotate the UV seam in local geometry. Applying yaw after a nonuniform
  // world scale would swap the ellipse axes and leave gaps under the shops.
  geometry.rotateY(-Math.PI / 2)
  return shops
}
// An elliptical slab behind the glass supports the distant upper-floor
// visitors and prevents a glimpse of the sky between adjacent shops.
export function galleryDeck(x: number, z: number, rx: number, rz: number, y: number, tiles?: T.Texture) {
  const geo = new T.RingGeometry(1, 2, 96)
  const p = geo.getAttribute('position')
  const uv = geo.getAttribute('uv')
  const segments = p.count / 2
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getY(i), p.getX(i))
    const offset = Math.hypot(p.getX(i), p.getY(i)) > 1.5 ? 4.1 : 0.08
    if (tiles) uv.setXY(i, (i % segments) / (segments - 1), i < segments ? 0 : 1)
    p.setXYZ(i, Math.cos(a) * (rx + offset), 0, Math.sin(a) * (rz + offset))
  }
  geo.computeVertexNormals()
  const deck = new T.Mesh(
    geo,
    new T.MeshLambertMaterial({
      color: tiles ? 0xffffff : 0xf0dcc4,
      map: tiles ?? null,
      side: T.DoubleSide,
    }),
  )
  deck.position.set(x, y + 0.048, z)
  return deck
}

// Reuse one visitor from each ring lane. After crossing the bridge they
// return along opposite halves of the gallery, with no teleport at either
// end. The overhead spans bend around the moving stair's upper landing.
export function crossing(floor: number, tier: number, lane: number) {
  const level = floor + (tier < 0 ? -1 : 1)
  if (tier > 0 || (level !== 2 && level !== 4) || (floor === 5 && lane < 0)) return
  const below = tier < 0
  const court = below ? lowerCourt(true) : atria[0]
  const rx = court.rx + 1.34,
    rz = court.rz + 1.34
  const shift = lane * 0.419
  const z = floor === 5 ? 2.221 : 1 + shift
  const start = Math.asin(z / rz)
  const end = lane * Math.PI - start
  const waypoints: T.Vector2[] = []
  if (!below) {
    const west = -16.96 - shift,
      east = -9.04 + shift
    waypoints.push(
      new T.Vector2(west, z),
      new T.Vector2(west, 4.47 + shift),
      new T.Vector2(east, 4.47 + shift),
      new T.Vector2(east, z),
    )
  }
  for (let i = 0; i <= 18; i++) {
    const t = start + ((end - start) * i) / 18
    waypoints.push(new T.Vector2(court.x + rx * Math.cos(t), rz * Math.sin(t)))
  }
  const curve = new T.CurvePath<T.Vector2>()
  const corners = waypoints.map((at, i) => {
    const toward = (offset: number) => {
      const to = waypoints[(i + offset + waypoints.length) % waypoints.length]
      return at.clone().lerp(to, Math.min(0.48, 1.02 / at.distanceTo(to)))
    }
    return { at, before: toward(-1), after: toward(1) }
  })
  for (let i = 0; i < corners.length; i++) {
    const { at, before, after } = corners[i]
    curve.add(new T.QuadraticBezierCurve(before, at, after))
    curve.add(new T.LineCurve(after, corners[(i + 1) % corners.length].before))
  }
  const length = curve.getLength()
  const sample = (m: number) => curve.getPoint((((m % length) + length) % length) / length)
  return {
    length,
    pose(meters: number) {
      const s = meters * lane
      const p = sample(s),
        a = sample(s - 0.17 * lane),
        b = sample(s + 0.17 * lane)
      return { x: p.x, z: p.y, angle: Math.atan2(b.x - a.x, b.y - a.y) }
    },
  }
}
