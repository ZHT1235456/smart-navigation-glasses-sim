import type { Mesh } from 'three'
import * as T from 'three'
import type { Finishes } from './finishes'
import { floors, level } from '../core/mall'
import { decks, type Block } from '../core/layout'
import { Build, letters } from './build'
import { tree } from './objects'
import { kiosk } from './stalls'
import { shop } from './shops'
import { bench } from './seating'
import { cabinet } from './machines'
import { restStops } from '../core/rest'
import { facade, ceiling, baseFloor } from './architecture'
import { wayfinding } from './wayfinding'
import { escalators, elevator } from './transit'
import { rails, glassBridge } from './balustrade'
import { fountain } from './water'
import { lowerAtrium } from './atrium'
import { roofHeight } from './galleries'

const brass = '#baa26b',
  warm = '#faeedb'
function eastBed(b: Build, side: number, covered: boolean) {
  // A low, layered bed leaves the escalator and its indicators visible
  // from both landings. The centre marker is behind the curved barrier.
  const layer = (
    y: number,
    w: number,
    h: number,
    d: number,
    color: string,
    mat: Parameters<Build['form']>[8],
  ) => b.form('tube', 0, y, 0, w, h, d, color, mat)
  b.shade(0, 0, 16.4, 4.73, 0.051)
  layer(0.127, 14.427, 0.186, 3.104, '#806246', 'oak')
  layer(0.191, 14.549, 0.039, 3.176, '#ffdeb0', 'glow')
  layer(0.407, 14.773, 0.401, 3.342, '#dab99d', 'travertine')
  layer(0.584, 14.803, 0.061, 3.367, brass, 'brass')
  layer(0.649, 14.909, 0.088, 3.45, '#efe2d1', 'marble')
  layer(0.713, 14.573, 0.061, 3.206, '#6e5635', 'matte')
  layer(0.764, 14.435, 0.081, 3.116, '#737a4b', 'matte')
  for (const j of [-1, 0, 1]) {
    const scale = j === 0 ? 1.142 : 0.865 + j * side * 0.077
    const x = j * 4.492 + (j === 0 ? side * 0.267 : 0.079)
    const z = 0.18 + 0.27 * Math.sin(j * 2.49 + side)
    // Keep the crowns below the B1 pendants. On the ground floor they
    // can spread into the full height of the atrium.
    tree(b, x, z, covered ? scale * 0.79 : scale, 0.802)
    for (let i = 0; i < 12; i++) {
      const a = i * 2.39996,
        r = 0.362 + 0.053 * i
      const s = 0.116 + 0.11 * (0.5 + 0.5 * Math.cos(a * 3))
      b.form(
        'ball',
        x + r * Math.cos(a),
        0.808,
        z + r * Math.sin(a) * 0.816,
        s * 1.41,
        0.142,
        s,
        i % 2 ? '#b4a17e' : '#8d876d',
        'matte',
        a,
      )
    }
  }
  const colors = ['#759653', '#578443', '#a3b863', '#53733b', '#63844e', '#879658']
  for (let j = 0; j < 55; j++) {
    const a = j * 2.39996,
      dist = j < 41 ? 1 : 0.58
    const x = dist * 6.757 * Math.cos(a),
      z = dist * 1.275 * Math.sin(a)
    const r = 0.73 + 0.371 * Math.sin(7 * a + side) ** 2
    b.form('leaf', x, 0.894, z, r, 0.59 + 0.46 * Math.cos(4 * a) ** 2, 0.951, b.choice(colors), 'matte', a)
    if (j % 6 === 1) {
      for (let k = 0; k < 4; k++) {
        const px = x + 0.185 * Math.sin(k * 2.39),
          pz = z + 0.16 * Math.cos(k * 2.39)
        const h = 1.171 + 0.084 * Math.sin(a * 3 + k * 3.45)
        b.beam([x, 0.862, z], [px, h, pz], 0.011, '#53783f')
        b.form(
          'bloom',
          px,
          h,
          pz,
          0.179,
          0.153,
          0.184,
          k === 1 ? '#de9774' : j % 4 === 1 ? '#ffeab0' : '#f8d2c8',
          'matte',
          a + k,
          0.56,
        )
      }
    }
  }
  for (const end of [-1, 1]) {
    const x = end * 5.88
    b.tube(x, 1.06, 0.34, 0.044, 0.567, '#765c41', 'brass')
    b.tube(x, 1.313, 0.34, 0.124, 0.038, brass, 'brass')
    b.tube(x, 1.424, 0.34, 0.091, 0.201, '#fff1b5', 'glow')
    b.tube(x, 1.54, 0.34, 0.127, 0.048, brass, 'brass')
    b.form('pot', x, 1.614, 0.34, 0.247, 0.132, 0.247, '#91623d', 'brass', 0, Math.PI)
    for (const wing of [-1, 1]) b.box(x + wing * 0.081, 1.427, 0.398, 0.02, 0.202, 0.021, '#8e673f', 'brass')
  }
  b.box(0, 0.436, 1.681, 1.85, 0.419, 0.093, brass, 'brass')
  b.panel(0, 0.439, 1.731, 1.813, 0.389, letters('东庭花园', 'EAST GARDEN', '#584135', '#fff2da', 89))
}
function gardens(b: Build, f: number, surfaces: Finishes, clock: { value: number }, mirror?: Mesh) {
  const bridge = decks[f].bridge
  if (bridge) glassBridge(b)
  for (const west of [true, false]) {
    const x = west ? -16 : 17,
      z = west ? 0 : 1
    if (!west && f <= 1) b.form('tube', x, 0.028, z, 19.768, 0.034, 14.2, '#e8d8b6')
    b.at(west ? -13 : 17, z, west ? Math.PI / 2 : 0, () => escalators(b, west, f))
    const trees = (tray: Build) => {
      for (const side of [1, -1])
        tray.at(x, z + side * 4.02, side === 1 ? 0 : Math.PI, () => eastBed(tray, side, f === 0))
    }
    if (f > 1) b.group.add(lowerAtrium(f, west, surfaces, clock, trees))
    if (west) {
      if (f <= 1) fountain(b, surfaces, clock, f === 0, mirror)
      for (let j = 0; j < 17; j++) {
        const a = j * 2.4,
          r = 2 + b.random() * 4.03
        const u = b.random(),
          roof = roofHeight(f)
        if (f === 0 || f === 5) continue
        const high = 10.7 + u * (roof - 11.43)
        const px = x + Math.cos(a) * r,
          pz = z + Math.sin(a) * r
        b.tube(px, (roof + high) / 2, pz, 0.017, roof - high, brass)
        b.ball(px, high, pz, 0.417, 0.492, 0.42, '#f5c471')
        b.form('ring', px, high, pz, 1.08, 1.08, 1.08, '#ffcf72', 'metal', a, 0.63)
      }
    } else if (f <= 1) trees(b)
  }
}
function island(b: Build, r: Block) {
  const radius = r.w / 2
  b.shade(0, 0, r.w * 1.36, r.d * 1.4)
  b.form('tube', 0, 0.269, 0, r.w, 0.526, r.d, '#d9b796', 'travertine')
  b.form('tube', 0, 0.119, 0, r.w * 1.004, 0.038, r.d * 1.004, brass, 'brass')
  b.form('tube', 0, 0.474, 0, r.w * 1.004, 0.042, r.d * 1.004, brass, 'brass')
  b.form('tube', 0, 0.504, 0, r.w * 1.002, 0.026, r.d * 1.002, '#fff3d4', 'glow')
  b.form('tube', 0, 0.511, 0, r.w * 0.974, 0.079, r.d * 0.944, warm, 'marble')
  b.form('tube', 0, 0.674, 0, r.w * 0.777, 0.502, r.d * 0.71, '#778859', 'lacquer')
  for (let i = 0; i < 28; i++) {
    const a = i * 2.397
    b.form(
      'leaf',
      Math.sin(a) * radius * 0.63,
      1,
      Math.cos(a) * r.d * 0.29,
      0.641,
      0.721,
      0.63,
      b.choice(['#82a156', '#64904d', '#c3c86b']),
      'matte',
      a,
    )
  }
  tree(b, 0, 0, 1.134, 0.81)
}
function fixtures(b: Build, f: number) {
  decks[f].blocks.forEach((r, index) => {
    if (r.type === 'voidW' || r.type === 'voidE') {
      rails(b, r.poly, r.type === 'voidW')
      return
    }
    if (r.type === 'elevatorW' || r.type === 'elevatorE') {
      b.at(r.x, r.z, Math.PI * 0.5, () => elevator(b, f, r.type === 'elevatorE'))
      return
    }
    b.at(r.x, r.z, r.face, () => {
      if (r.type === 'kiosk' || r.type === 'gallery') kiosk(b, r, index, f)
      else if (r.type === 'claw' || r.type === 'match') cabinet(b, r)
      else if (r.type === 'pillar') {
        b.tube(0, 2.62, 0, 0.677, 5.24, '#fffaf2', 'marble')
        for (const y of [0.13, 4.51, 4.766]) b.tube(0, y, 0, 0.704, 0.1, brass, 'brass')
        b.tube(0, 4.671, 0, 0.71, 0.06, '#fff3c7', 'glow')
        for (const k of [-1, 1])
          b.panel(
            0,
            2.054,
            0.686 * k,
            0.85,
            0.36,
            letters(level(f), '', '#43424a', '#fffbe7', 150),
            k > 0 ? 0 : Math.PI,
          )
      } else {
        const stop = restStops[f].find((s) => s.block === r)
        if (!stop) island(b, r)
        else {
          bench(b, stop)
          if (r.type !== 'lounge') {
            const d = Math.max(0.72, r.d - 1.39)
            b.at(0, -0.609, 0, () => island(b, { ...r, d, w: r.w * 0.856, type: 'islet' }))
          }
        }
      }
    })
  })
}
export function buildFloor(f: number, surfaces: Finishes, clock = { value: 0 }, mirror?: Mesh) {
  const b = new Build(f + 28, surfaces)
  baseFloor(b, f)
  for (const wall of decks[f].walls) {
    if (wall.shop >= 0) shop(b, floors[f][wall.shop])
    else facade(b, wall, f, decks[f].walls.indexOf(wall))
  }
  fixtures(b, f)
  gardens(b, f, surfaces, clock, mirror)
  wayfinding(b, f)
  const group = b.finish()
  group.traverse((it) => {
    // Do not let a decorative cutaway room cast a full-height shadow on adjacent bays.
    if (it instanceof T.Mesh && !(it instanceof T.InstancedMesh)) it.castShadow = false
  })
  return group
}
export function buildCeiling(f: number, surfaces: Finishes) {
  const b = new Build(480 + f, surfaces)
  ceiling(b, f)
  const group = b.finish()
  group.traverse((c) => {
    c.castShadow = false
  })
  return group
}
