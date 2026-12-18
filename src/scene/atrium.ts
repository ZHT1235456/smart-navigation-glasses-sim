import * as T from 'three'
import { Build, paint } from './build'
import { galleryDeck, upperArcade, lowerCourt } from './galleries'
import { decks } from '../core/layout'
import { rise, aperture } from './ride'
import { fountain } from './water'
import type { Finishes } from './finishes'

type Court = ReturnType<typeof lowerCourt>
const gold = '#af804d'
const alabaster = '#f1dfc8'

function pavingMap() {
  const tex = paint(320, 384, (c) => {
    const tone = c.createLinearGradient(0, 0, 0, 384)
    for (const [y, color] of [
      [0, '#97836b'],
      [0.14, '#dac7b3'],
      [0.28, '#eae1d4'],
      [0.71, '#e0d3c2'],
      [0.9, '#cfb99b'],
      [1, '#917255'],
    ] as const) {
      tone.addColorStop(y, color)
    }
    c.fillStyle = tone
    c.fillRect(0, 0, 320, 384)
    for (const y of [28, 37, 334, 345]) {
      c.fillStyle = y % 2 ? '#ead2a7' : '#ad8a63'
      c.fillRect(0, y, 320, 3)
    }
    for (let i = 0; i < 4; i++) {
      c.fillStyle = '#644d3938'
      c.fillRect(0, i * 96, 320, 1.3)
      c.fillRect(i * 80, 0, 1.3, 384)
    }
    c.fillStyle = '#fff3d8'
    c.fillRect(0, 360, 320, 4)
  })
  tex.wrapS = T.RepeatWrapping
  tex.repeat.x = 18
  return tex
}

// Only the interior face of each gallery can be seen through the opening.
// Use the corresponding row of baked shops, a real horizontal deck and
// a glazed parapet. The current floor already has a full-height railing.
function balcony(b: Build, c: Court, y: number, top: boolean, bridge = false, landing = false) {
  const count = top ? 24 : 48
  const point = (i: number) => {
    const a = (2 * Math.PI * i) / count
    return [c.x + c.rx * Math.cos(a), c.z + c.rz * Math.sin(a)]
  }
  for (let i = 0; i < count; i++) {
    const [x1, z1] = point(i),
      [x2, z2] = point(i + 1)
    const length = Math.hypot(x2 - x1, z2 - z1)
    b.at((x1 + x2) / 2, (z1 + z2) / 2, Math.atan2(z1 - z2, x2 - x1), () => {
      const beam = (
        h: number,
        offset: number,
        height: number,
        depth: number,
        color: string,
        finish: 'matte' | 'glow' | 'metal' | 'glass' = 'matte',
      ) => b.box(0, y + h, offset, length + 0.052, height, depth, color, finish)
      beam(-0.337, 0.003, 0.65, 0.34, '#e3cdb2')
      beam(-0.065, 0.018, 0.121, 0.439, '#fff7ec')
      beam(-0.217, 0.195, 0.046, 0.054, gold, 'metal')
      beam(-0.284, 0.195, 0.074, 0.064, '#ffefbf', 'glow')
      beam(-0.623, 0.027, 0.12, 0.353, '#b79368')
      if (top) return
      const z = (z1 + z2) * 0.5
      // The brass rim carries on under a crossing, the glass stops at
      // the approach. The roof-level return reaches the west side of the east well.
      if ((bridge && Math.abs(z - 1) < 2.1) || (landing && x1 < c.x && Math.abs(z - 1) < 2.37)) return
      beam(0.103, 0.011, 0.202, 0.251, alabaster)
      beam(0.595, 0, 0.94, 0.036, '#a4c8cd', 'glass')
      beam(1.109, 0, 0.087, 0.127, '#845d40')
      beam(1.168, 0, 0.036, 0.136, '#e9c28e', 'metal')
      b.box(-length / 2, y + 0.623, 0, 0.05, 1.02, 0.074, '#be9260', 'metal')
    })
  }
}

// The remote bridges use fewer fittings, with the same glass and steel
// rhythm seen by a visitor standing on them. The 4F landing opens into
// the north edge and leaves a cross passage on the south.
function lowerBridge(b: Build, y: number, returning: boolean) {
  const { left, right, front } = aperture(true)
  const gap = returning ? (x: number) => x > left - 0.071 && x < right + 0.071 : () => false
  const posts = Array.from({ length: 13 }, (_, i) => -26.1 + (i * 20.2) / 12)
  if (returning) posts.push(left - 0.071, right + 0.071)
  posts.sort((a, b) => a - b)
  const frost = paint(96, 128, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 128)
    g.addColorStop(0, '#65868c')
    g.addColorStop(0.22, '#acc5bf')
    g.addColorStop(0.6, '#d0dcce')
    g.addColorStop(1, '#628384')
    c.fillStyle = g
    c.fillRect(0, 0, 96, 128)
    c.fillStyle = '#ffffff80'
    for (let j = 2; j < 128; j += 4) for (let i = 0; i < 96; i += 4) c.fillRect(i, j, 1.41, 1.41)
  })
  for (let i = 0; i < posts.length - 1; i++) {
    const x = (posts[i] + posts[i + 1]) * 0.5,
      w = posts[i + 1] - posts[i]
    const cut = gap(x)
    const back = cut ? front : -0.961
    const depth = 2.958 - back,
      z = (2.958 + back) / 2
    if (depth <= 0) continue
    if (cut) {
      b.box(x, y - 0.102, z, w, 0.221, depth, '#dfcfb5')
    } else {
      const pane = b.panel(x, y + 0.04, z, w, depth, frost, 0, -Math.PI / 2)
      pane.material.transparent = true
      pane.material.opacity = 0.525
      pane.material.depthWrite = false
      pane.renderOrder = 1
      b.box(x, y + 0.058, z, w - 0.012, 0.012, depth - 0.035, '#d3e9ec', 'glazing')
    }
    b.box(posts[i], y - 0.137, z, 0.108, 0.334, depth, '#6a7779', 'metal')
    for (const dir of [-1, 1]) {
      if (cut && dir === -1) continue
      const side = 1 + dir * 1.946
      b.box(x, y - 0.159, side, w + 0.015, 0.446, 0.241, '#877861', 'metal')
      b.box(x, y - 0.183, side + dir * 0.129, w + 0.006, 0.067, 0.031, '#fce6b6', 'glow')
      b.box(x, y + 0.603, side, w - 0.014, 1.118, 0.041, '#b1cbd3', 'glass')
      b.box(x, y + 1.179, side, w + 0.01, 0.083, 0.092, '#815838')
      b.box(posts[i], y + 0.615, side, 0.053, 1.186, 0.061, '#b9935c', 'metal')
    }
  }
}

// Under the west ring and the east garden, only the vertical courts and
// their balcony galleries extend down to 1F. Keep the surrounding shops
// and their fine detail on the wearer's floor.
export function lowerAtrium(
  floor: number,
  west: boolean,
  finishes: Finishes,
  clock: { value: number },
  garden: (b: Build) => void,
) {
  const c = lowerCourt(west)
  const well = new Build(942 + floor, finishes)
  const height = (floor - 1) * rise
  const ground = new Build(29, finishes)
  if (west) {
    fountain(ground, finishes, clock)
  } else {
    ground.form('tube', c.x, 0.008, c.z, 19.82, 0.031, 14.62, '#dccdb8')
    garden(ground)
  }
  const features = ground.finish()
  well.group.add(features)
  well.form('tube', c.x, -0.12, c.z, c.rx * 2 + 0.41, 0.211, c.rz * 2 + 0.43, '#c5ad96')
  const tiles = pavingMap()
  for (let level = 1; level < floor; level++) {
    const deckY = (level - 1) * rise
    const wall = upperArcade(level, west, finishes.balconies)
    wall.scale.set(c.rx + 3.968, (rise - 0.496) / 4.49, c.rz + 3.968)
    wall.position.set(c.x, deckY + (rise - 0.55) * 0.5, c.z)
    well.group.add(wall)
    const deck = galleryDeck(c.x, c.z, c.rx, c.rz, deckY, tiles)
    const ceiling = galleryDeck(c.x, c.z, c.rx, c.rz, deckY + rise - 0.665)
    well.group.add(deck, ceiling)
    const bridge = west && decks[level].bridge
    balcony(well, c, deckY, false, bridge, !west && level === 4)
    if (bridge) lowerBridge(well, deckY, level === 4)
  }
  balcony(well, c, height, true)
  const result = well.finish()
  result.position.y = -height
  result.name = west ? 'West lightwell' : 'East lightwell'
  // A sightline into a lower storey has to cross the aperture at y=0.
  // A small overlap covers the thickness of the slab and the brass trims.
  result.userData.aperture = new T.Box3(
    new T.Vector3(c.x - c.rx - 0.35, -0.36, c.z - c.rz - 0.35),
    new T.Vector3(c.x + c.rx + 0.35, 0.13, c.z + c.rz + 0.35),
  )
  // The secondary floor mirror clips at y=0. Keep everything below it
  // out of its pass and out of the ceiling shadow map.
  result.traverse((o) => {
    if (o instanceof T.Mesh || o instanceof T.Points) {
      o.layers.set(2)
      o.castShadow = false
      o.receiveShadow = false
    }
  })
  return result
}
