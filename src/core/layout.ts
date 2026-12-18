import { basins, perimeters, type Habitat } from './ocean'
import type { Vec } from './mall'

// The six decks share structural shafts. Shop fronts, kiosks, connecting
// galleries and the outline at the ends of the concourse change by level.
export type Poly = Vec[]
export type BlockType =
  | 'voidW'
  | 'voidE'
  | 'elevatorW'
  | 'elevatorE'
  | 'kiosk'
  | 'gallery'
  | 'seating'
  | 'lounge'
  | 'claw'
  | 'match'
  | 'planter'
  | 'islet'
  | 'pillar'
  | 'tank'
  | 'drum'
export interface Block extends Vec {
  w: number
  d: number
  face: number
  poly: Poly
  type: BlockType
  habitat?: Habitat
  label?: string
}
export interface BayWall extends Vec {
  face: number
  span: number
  shop: number
  role: string
}
export function transform(center: Vec, face: number, x: number, z: number) {
  const c = Math.cos(face),
    s = Math.sin(face)
  return { x: center.x + x * c + z * s, z: center.z - x * s + z * c }
}
export function ellipse(x: number, z: number, rx: number, rz: number, n = 24, angle = 0) {
  return Array.from({ length: n }, (_, i) =>
    transform({ x, z }, angle, rx * Math.cos((2 * Math.PI * i) / n), rz * Math.sin((2 * Math.PI * i) / n)),
  )
}
function block(type: BlockType, x: number, z: number, w: number, d: number, face = 0): Block {
  const rounded = ['voidW', 'voidE', 'islet', 'pillar', 'planter'].includes(type)
  const poly = rounded
    ? ellipse(x, z, w / 2, d / 2, type.startsWith('void') ? 24 : 10, face)
    : [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([a, b]) => transform({ x, z }, face, (a * w) / 2, (b * d) / 2))
  return { type, x, z, w, d, face, poly }
}
type Line = [number, number, number | string]
function deck(f: number) {
  const n = [-35, -33, -35, -31, -36, -32][f],
    east = [55, 52, 56, 51, 54, 53][f]
  const west = [-49, -50, -52, -54, -50, -48][f],
    south = [30, 33, 31, 30, 34, 31][f]
  const lines: Line[] = [
    [-43, -13, 0],
    [-30, -25, 1],
    [-10, -25, 'ad'],
    [-10, n, 2],
    [8, n, 'wc'],
    [8, -24, 3],
    [26, -24, 4],
    [40, -14, 'ad'],
    [40, -5, 13],
    [east, -5, 7],
    [east, 8, 14],
    [40, 8, 'window'],
    [40, 16, 8],
    [26, 26, 12],
    [6, 24, 'ad'],
    [6, south, 'gate'],
    [-6, south, 'window'],
    [-6, 23, 11],
    [-24, 23, 10],
    [-39, 16, 'ad'],
    [-39, 7, 15],
    [west, 7, 6],
    [west, -6, 'window'],
    [-43, -6, 5],
  ]
  if (f === 0 || f === 3) {
    lines[1] = [-32, -22, 1]
    lines[2] = [-10, -22, 'window']
    lines[13] = [29, 28, 12]
    lines[18] = [-28, 23, 10]
  }
  if (f === 2 || f === 5) {
    lines[6] = [23, -24, 4]
    lines[7] = [40, -18, 'window']
    lines[19] = [-40, 14, 'ad']
    lines[20] = [-40, 7, 15]
  }
  // Give the western fashion bay a full diagonal frontage.
  lines[23] = [-43, -6, 9]
  lines[0] = [-43, -15, 0]
  lines[19][2] = 'window'
  lines[21][2] = 6
  // Split the long south and north edges with a recessed shopping arcade.
  if (f === 1 || f === 4) {
    lines.splice(18, 0, [-18, 23, 'ad'], [-18, 29, 5], [-32, 29, 'window'])
    lines[21] = [-32, 19, 10]
    lines[22] = [-42, 14, 'window']
    lines[23] = [-42, 7, 15]
  } else {
    lines.splice(2, 0, [-20, lines[1][1], 'ad'], [-20, lines[1][1] - 6, 5], [-9, lines[1][1] - 6, 'window'])
    lines.splice(5, 1, [-9, lines[1][1], 'ad'])
    lines[6] = [-9, n, 2]
    // Avoid a zero-width notch. The two adjacent units share a straight back wall.
    lines.splice(4, 2)
    lines[4] = [-8, n, 2]
  }
  const outline = lines.map(([x, z]) => ({ x, z }))
  const walls: BayWall[] = lines.map(([x, z, id], i) => {
    const q = outline[(i + 1) % outline.length],
      dx = q.x - x,
      dz = q.z - z
    return {
      x: x + dx / 2,
      z: z + dz / 2,
      face: -Math.atan2(dz, dx),
      span: Math.hypot(dx, dz),
      shop: typeof id === 'number' ? id : -1,
      role: typeof id === 'string' ? id : 'shop',
    }
  })
  const blocks: Block[] = [
    block('voidW', -16, 0, 20.2, 15.9),
    block('voidE', 17, 1, 19.8, 14.6),
    block('elevatorW', -35, -0.7, 5, 7.8),
    block('elevatorE', 31, 12.5, 5, 7.4),
    block('seating', -35, 10, 3.1, 2.6, -0.5),
    block('seating', 21, -14, 3.15, 3.3, Math.PI + 0.38),
    block('planter', -16, 15, 5.8, 2.86, 0.37),
    block('seating', 37, -9.5, 3.7, 2.4, 0.1 - Math.PI / 2),
    block('pillar', -26, 10, 1.4, 1.4),
    block('pillar', 9, 18, 1.48, 1.48),
    block('pillar', -30, -11, 1.48, 1.48),
    block('pillar', 11, -13, 1.48, 1.48),
  ]
  const floorBlocks: Block[][] = [
    [
      block('gallery', -2, -14, 14, 6.3, 0.21),
      block('kiosk', 6, 3, 5.6, 6.4, -0.28),
      block('islet', -4, 10, 10, 5, 0.1),
      block('kiosk', 20, 17, 7, 5, 0.15),
      block('kiosk', -26, 15, 5, 5, 0.62),
    ],
    [
      block('gallery', -3, -14, 14, 6.5, 0.19),
      block('kiosk', 6.4, 10.9, 11.3, 5.4, -0.37),
      block('islet', -28, 15.3, 8, 4.1, -0.3),
      block('kiosk', 29, -10.8, 6.4, 6, 0.3),
      block('planter', -22, -16.8, 4, 2.9, -0.43),
    ],
    [
      block('gallery', 0.6, 7.5, 6, 14, -0.2),
      block('kiosk', -2, -15, 9, 4, 0.6),
      block('gallery', 21, 17.1, 9.4, 5.7, -0.26),
      block('planter', 30, -12, 4.8, 4),
      block('islet', -23, -16, 6, 4),
    ],
    [
      block('islet', 3, 1.7, 7.8, 10),
      block('gallery', -3, 14.9, 10.6, 4.2, 0.19),
      block('kiosk', 0, -15, 8, 4.5, 0.1),
      block('kiosk', 29, -10, 9, 4, 0.56),
      block('planter', 19, 16, 6, 3.6),
    ],
    [
      block('gallery', 0.8, -6.9, 7, 15, 0.2),
      block('kiosk', 6.4, 12.4, 9, 5, -0.7),
      block('kiosk', -25, 16, 10, 4.2, -0.2),
      block('kiosk', 21, 17.1, 7, 4),
      block('islet', 29, -13, 8, 4, 0.2),
    ],
    [
      block('gallery', -1.1, -14, 14, 5, -0.65),
      block('gallery', 0.6, 8.3, 6.4, 14, 0.16),
      block('islet', 20, 16, 10, 5),
      block('kiosk', -25, 15, 8.3, 4, 0.15),
      block('planter', 31, -12, 5, 3),
    ],
  ]
  blocks.push(...floorBlocks[f])
  // On 2F and 4F a glass bridge cuts across the west void. Its two halves
  // are actual obstacles, leaving a four-metre walkable strip between them.
  if (f === 2 || f === 4) {
    const westVoid = blocks.shift()!
    for (const sign of [-1, 1]) {
      const part = westVoid.poly.filter((p) => sign * (p.z - 1) > 2)
      const edge = 1 + sign * 2,
        rx = 10.1 * Math.sqrt(1 - (edge / 7.95) ** 2)
      part.push({ x: -16 - rx, z: edge }, { x: -16 + rx, z: edge })
      part.sort((a, b) => Math.atan2(a.z - sign * 4, a.x + 16) - Math.atan2(b.z - sign * 4, b.x + 16))
      blocks.push({ ...westVoid, poly: part })
    }
  }
  // Keep existing kiosk ids stable. Occupied benches, including the foot
  // space in front, are part of the obstacle set used by the route planner.
  blocks.push(
    block('lounge', -28.9, -5.76, 3.35, 2.28, Math.PI / 2),
    block('lounge', 43.95, 1.34, 4.15, 2.36, -Math.PI / 2),
    block('lounge', -3.92, 25.83, 3.83, 2.34, Math.PI / 2),
  )
  if (f === 1 || f === 5) {
    const aisle = f === 1 ? { x: -15.78, z: -17.89 } : { x: -20, z: -17.51 }
    const face = f === 1 ? -0.23 : 0.15
    for (const [type, x] of [
      ['claw', -1.17],
      ['match', 1.17],
    ] as const) {
      const p = transform(aisle, face, x, 0)
      blocks.push(block(type, p.x, p.z, 2.24, 1.55, face))
    }
  }
  if (f === 2) blocks.push(block('match', -22, 15.23, 2.24, 1.55, -0.27))
  if (f === 3) blocks.push(block('claw', -21, -16.73, 2.24, 1.55, 0.17))
  return { outline, walls, blocks, south, upper: n, east, west, bridge: f === 2 || f === 4 }
}
// Aisle displays are navigation landmarks as well as physical obstacles.
export function stallName(floor: number, index: number, type: BlockType) {
  if (type === 'gallery') {
    if (floor === 2 && index === 13) return '拼图小展'
    if (floor === 5 && index === 13) return '声光剧亭'
    return ['芳草集', '花艺展廊', '新书小展', '模型工坊', '鲜味市集', '光影展廊'][floor]
  }
  return ['茶点试饮', '今日花集', '城市剪影', '周末展台', '香气岛'][index % 5]
}
export const decks = Array.from({ length: 6 }, (_, i) => deck(i))

// Water and walls are obstacles in both the physical simulation and the
// navigation graph. Windows are specified separately from collision.
export const seaDecks = basins.map((specs, index) => {
  const outline = perimeters[index]
  const walls: BayWall[] = outline.map((v, i) => {
    const next = outline[(i + 1) % outline.length],
      dx = next.x - v.x,
      dz = next.z - v.z
    return {
      x: v.x + dx / 2,
      z: v.z + dz / 2,
      face: -Math.atan2(dz, dx),
      span: Math.hypot(dx, dz),
      shop: -1,
      role: 'gallery',
    }
  })
  const blocks: Block[] = specs.map((s) => {
    const b = block(s.type, s.x, s.z, s.w, s.d, s.face)
    if (b.type === 'drum') b.poly = ellipse(s.x, s.z, s.w / 2, s.d / 2, 20)
    // Round columns are circumscribed by their collision hull.
    if (b.type === 'pillar') b.poly = ellipse(s.x, s.z, s.w * 0.51, s.d * 0.51, 16)
    return { ...b, habitat: s.habitat, label: s.label }
  })
  return {
    outline,
    blocks,
    walls,
    bridge: false,
    south: Math.max(...outline.map((p) => p.z)),
    upper: Math.min(...outline.map((p) => p.z)),
    west: Math.min(...outline.map((p) => p.x)),
    east: Math.max(...outline.map((p) => p.x)),
  }
})
export const publicAreas = decks.concat(seaDecks)
