import * as T from 'three'
import { paint, type Build } from './build'
import { facilityAt, level, THEMES } from '../core/mall'
import { atria } from './galleries'
import { lightCenter } from './lightfall'
import { dimensions, rise } from './ride'

// A covered concourse at B1. Keep the moving lanes open all the way to
// the upper landing. Local x runs back towards the foot of the escalator.
function wellSides(west: boolean) {
  const { start, run } = dimensions(west)
  const a = start - run - 0.06
  const b = start - run * 0.26
  const half = 2.756
  return { a, b, half }
}
export function lowerWell(west: boolean) {
  const { a, b, half } = wellSides(west)
  return west
    ? { x: -13, z: -(a + b) / 2, w: 2 * half, d: b - a }
    : { x: 17 + (a + b) / 2, z: 1, w: b - a, d: 2 * half }
}

export function lowerSlab(west: boolean) {
  const { x, z, rx, rz } = atria[west ? 0 : 1]
  const well = lowerWell(west)
  const shape = new T.Shape()
  shape.absellipse(x, -z, rx + 0.147, rz + 0.147, 0, Math.PI * 2, false)
  const hole = new T.Path()
  const left = well.x - well.w / 2,
    right = left + well.w
  const bottom = -well.z - well.d / 2,
    top = bottom + well.d
  hole.moveTo(left, bottom)
  hole.lineTo(left, top)
  hole.lineTo(right, top)
  hole.lineTo(right, bottom)
  hole.closePath()
  shape.holes.push(hole)
  const geometry = new T.ShapeGeometry(shape, 60)
  const uv = geometry.getAttribute('uv')
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, (uv.getX(i) - x) / 24 + 0.5, (uv.getY(i) + z) / 24 + 0.5)
  }
  return geometry.rotateX(-Math.PI / 2)
}

// A striated acoustic ceiling. The strips follow the length of each flight.
// Light emitted by the suspended drum lights is baked into its map.
function soffitMap(west: boolean) {
  return paint(1024, 1024, (c) => {
    c.translate(512, 512)
    c.scale(1024 / 24, 1024 / 24)
    c.save()
    if (!west) c.rotate(Math.PI / 2)
    c.fillStyle = '#c6ae93'
    c.fillRect(-12, -12, 24, 24)
    for (let j = -66; j < 66; j++) {
      c.fillStyle = ['#f9e6ce', '#fff1d8', '#f5e2c8', '#faebd7'][(j + 68) % 4]
      c.fillRect(j * 0.186, -12, 0.16, 24)
      c.fillStyle = '#6e473843'
      c.fillRect(j * 0.186 + 0.16, -12, 0.026, 24)
    }
    for (let k = -4; k <= 4; k++) {
      c.fillStyle = '#78644885'
      c.fillRect(-12, 2.4 * k - 0.011, 24, 0.022)
    }
    c.restore()
    const v = c.createRadialGradient(0, 0, 5, 0, 0, 11.55)
    v.addColorStop(0, '#68412800')
    v.addColorStop(0.78, '#68412800')
    v.addColorStop(1, '#65422667')
    c.save()
    c.scale(1, 0.832)
    c.fillStyle = v
    c.fillRect(-12, -12, 24, 24)
    c.restore()
    for (const { x, z, radius } of lanterns(west)) {
      const u = x - (west ? -16 : 17),
        v = z - (west ? 0 : 1)
      const g = c.createRadialGradient(u, v, 0, u, v, 2.35 * radius)
      g.addColorStop(0, '#fffcda')
      g.addColorStop(0.52, '#fff7dfac')
      g.addColorStop(1, '#fffbdf00')
      c.fillStyle = g
      c.fillRect(-12, -12, 24, 24)
    }
  })
}

export function lanterns(west: boolean) {
  return west
    ? [
        { ...lightCenter, radius: 1.58 },
        { x: -19.7, z: -3.57, radius: 2.033 },
        { x: -19.7, z: 4.17, radius: 2.033 },
      ]
    : [-1, 1].flatMap((side) =>
        [-1, 0, 1].map((j) => ({
          x: 17 + j * 4.49,
          z: 1 + side * 4.469,
          radius: j === 0 ? 1.525 : 1.292,
        })),
      )
}

// The sign is read on the way down, from inside the well. This is the
// identity of the landing, so it doesn't imply a turn to either exit.
function landingStrip() {
  return paint(1280, 172, (c) => {
    const bg = c.createLinearGradient(0, 0, 0, 172)
    bg.addColorStop(0, '#334a66')
    bg.addColorStop(1, '#1b2a43')
    c.fillStyle = bg
    c.fillRect(0, 0, 1280, 172)
    c.fillStyle = '#c8905b'
    c.fillRect(0, 0, 216, 172)
    c.fillStyle = '#fff8da'
    c.font = 'bold 114px "Segoe UI", sans-serif'
    c.textAlign = 'center'
    c.fillText(level(0), 106, 128)
    c.font = 'bold 72px "Microsoft YaHei", sans-serif'
    c.fillText(THEMES[0], 438, 111)
    c.fillText(facilityAt(0, 'gate').name, 1014, 111, 398)
    c.fillStyle = '#efd3aa'
    c.fillRect(651, 38, 3, 96)
    c.strokeStyle = '#fff4cf'
    c.lineWidth = 7
    c.beginPath()
    c.roundRect(693, 39, 87, 79, 14)
    c.moveTo(698, 84)
    c.lineTo(776, 84)
    for (const sign of [-1, 1]) {
      c.moveTo(736 + sign * 22, 117)
      c.lineTo(736 + sign * 34, 136)
    }
    c.stroke()
    for (const x of [711, 763]) {
      c.beginPath()
      c.arc(x, 101, 5, 0, 2 * Math.PI)
      c.fill()
    }
  })
}

const amber = '#b28752',
  lamp = '#fff5d4'
export function lowerCeiling(b: Build, west: boolean) {
  const geometry = lowerSlab(west)
  const under = new T.Mesh(geometry, new T.MeshBasicMaterial({ map: soffitMap(west), side: T.BackSide }))
  under.position.y = 5.014
  const deck = new T.Mesh(geometry.clone(), new T.MeshLambertMaterial({ color: 0xeadfcb }))
  deck.position.y = rise - 0.01
  b.group.add(under, deck)
  for (const { x, z, radius } of lanterns(west)) {
    b.tube(x, 4.972, z, radius, 0.089, '#b39063', 'brass')
    b.tube(x, 4.913, z, radius - 0.034, 0.042, lamp, 'glow')
    b.tube(x, 4.882, z, radius - 0.128, 0.064, '#967347', 'brass')
    b.tube(x, 4.827, z, radius - 0.161, 0.071, '#fff9e7', 'glow')
  }
  const { a, b: end, half } = wellSides(west)
  const size = end - a
  b.at(west ? -13 : 17, west ? 0 : 1, west ? Math.PI / 2 : 0, () => {
    const side = (length: number) => {
      b.box(0, 5.312, 0, length, 0.698, 0.087, '#e8d9c0', 'marble')
      b.box(0, 4.986, 0, length, 0.08, 0.18, amber, 'brass')
      b.box(0, 4.932, 0, length, 0.039, 0.166, lamp, 'glow')
      b.box(0, rise, 0, length, 0.143, 0.133, amber, 'brass')
      b.box(0, rise + 0.59, 0, length, 1.115, 0.039, '#92adba', 'glazing')
      b.box(0, rise + 1.18, 0, length, 0.08, 0.103, '#705e40', 'brass')
      const n = Math.ceil(length / 1.78)
      for (let i = 0; i < n; i++)
        b.box((i / n - 0.5) * length, rise + 0.61, 0, 0.04, 1.151, 0.04, amber, 'metal')
    }
    for (const s of [-1, 1]) b.at((a + end) / 2, s * half, 0, () => side(size))
    b.at(end, 0, Math.PI / 2, () => side(2 * half + 0.072))
    b.box(end - 0.054, 5.315, 0, 0.059, 0.613, 4.267, '#a5855a', 'brass')
    b.panel(end - 0.087, 5.315, 0, 4.202, 0.568, landingStrip(), -Math.PI / 2)
    for (const q of [-1, 1]) b.box(a - 0.108, 5.312, q * 2.644, 0.224, 0.68, 0.311, '#dfd0ba', 'marble')
  })
}
