import * as T from 'three'
import type { Vec } from '../core/mall'
import { Build, paint } from './build'

// Follow the same polygon as the pedestrian exclusion zone, including
// the straight spans along both edges of the walkable glass bridge.
export function rails(b: Build, outline: Vec[], west: boolean) {
  for (let i = 0; i < outline.length; i++) {
    const a = outline[i],
      d = outline[(i + 1) % outline.length]
    const x = (a.x + d.x) / 2,
      z = (a.z + d.z) / 2,
      len = Math.hypot(d.x - a.x, d.z - a.z)
    if ((west && z < -5.4 && Math.abs(x + 13) < 2.96) || (!west && x > 25 && Math.abs(z - 1) < 3.4)) continue
    b.at(x, z, Math.atan2(a.z - d.z, d.x - a.x), () => {
      const brass = '#bc925c'
      b.box(0, 0.127, 0, len + 0.047, 0.252, 0.242, '#ccbaa6', 'travertine')
      b.box(0, 0.066, 0, len + 0.035, 0.034, 0.252, '#8e7454', 'brass')
      b.box(0, 0.232, 0, len + 0.038, 0.023, 0.248, '#fff1cd', 'glow')
      b.box(0, 0.27, 0, len + 0.042, 0.051, 0.265, '#f1e5d3', 'marble')
      b.box(0, 0.313, 0, len + 0.015, 0.041, 0.106, '#997b57', 'brass')
      const n = Math.max(1, Math.ceil(len / 1.53))
      for (let j = 0; j < n; j++) {
        const left = (j * len) / n - len / 2
        const center = left + (0.5 * len) / n
        b.box(center, 0.754, 0, len / n - 0.014, 0.841, 0.023, '#aec4c7', 'glazing')
        b.box(left, 0.751, 0, 0.008, 0.85, 0.026, '#739297', 'glass')
        for (const sign of [-1, 1]) {
          const point = center + ((sign * len) / n) * 0.36
          b.box(point, 0.372, 0, 0.049, 0.094, 0.055, brass, 'brass')
          b.box(point, 1.131, 0, 0.039, 0.061, 0.054, brass, 'brass')
        }
        if (j % 2 === 0) {
          b.box(left, 0.756, 0, 0.036, 0.862, 0.057, '#92734f', 'brass')
          b.box(left, 0.386, 0, 0.066, 0.117, 0.093, '#645343', 'brass')
        }
      }
      b.box(0, 1.159, 0, len + 0.014, 0.033, 0.055, '#64544a', 'metal')
      b.box(0, 1.179, 0, len + 0.022, 0.018, 0.084, brass, 'brass')
      b.beam([-len / 2 - 0.011, 1.214, 0], [len / 2 + 0.011, 1.214, 0], 0.078, '#a4764b', 'brass')
    })
  }
}

const span = 20.2,
  count = 12,
  width = span / count
// Two end plates bear on stone. Keep a solid strip below both side beams.
export const bridgeAperture = {
  left: -16 - width * 5,
  right: -16 + width * 5,
  front: 2.62,
  back: -0.62,
}
export function glassBridge(b: Build) {
  for (const dir of [-1, 1]) {
    const z = 1 + dir * 1.781
    b.box(-16, -0.162, z, 20.34, 0.403, 0.358, '#627578', 'satin')
    b.box(-16, -0.217, z - dir * 0.182, 20.32, 0.061, 0.028, '#ffedc4', 'glow')
    b.box(-16 + dir * width * 5.5, 0.022, 1, width + 0.035, 0.035, 3.84, '#77898a', 'metal')
  }
  // Etched frit sits under the glass. The central strip remains quiet for
  // the navigation chevrons at 91 mm and above.
  const frit = paint(256, 512, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 512)
    g.addColorStop(0, '#53777b')
    g.addColorStop(0.074, '#93b2af')
    g.addColorStop(0.29, '#b2c9c6')
    g.addColorStop(0.5, '#c1d2cd')
    g.addColorStop(0.71, '#b2c9c6')
    g.addColorStop(0.926, '#93b2af')
    g.addColorStop(1, '#53777b')
    c.fillStyle = g
    c.fillRect(0, 0, 256, 512)
    c.fillStyle = '#fcfbf69a'
    for (let y = 2; y < 512; y += 5)
      for (let x = 2; x < 256; x += 5) {
        c.beginPath()
        c.arc(x, y, 0.65 + 0.94 * Math.pow(Math.abs(1 - y / 256), 3), 0, 2 * Math.PI)
        c.fill()
      }
    for (const y of [24, 488]) {
      c.fillStyle = '#384f51'
      c.fillRect(0, y - 3, 256, 6)
      c.fillStyle = '#fff3d4'
      c.fillRect(16, y - 2, 224, 4)
    }
    c.fillStyle = '#466267'
    c.fillRect(0, 0, 3, 512)
    c.fillStyle = '#ffffffc4'
    c.fillRect(3, 0, 2, 512)
  })
  frit.wrapS = T.RepeatWrapping
  frit.repeat.x = count
  const sheet = b.panel(-16, 0.055, 1, span, 3.88, frit, 0, -Math.PI / 2)
  sheet.material.transparent = true
  sheet.material.opacity = 0.42
  sheet.material.depthWrite = false
  sheet.renderOrder = 1
  for (let i = 0; i < count; i++) {
    const x = -16 + (i - count / 2 + 0.5) * width
    b.box(x, 0.06, 1, width - 0.019, 0.009, 3.78, '#e5f1ee', 'glazing')
    if (i > 0) {
      const edge = x - width * 0.5
      b.box(edge, -0.102, 1, 0.107, 0.255, 3.528, '#506165', 'metal')
      b.box(edge, 0.019, 1, 0.159, 0.044, 3.666, '#a4aeab', 'satin')
      b.box(edge, -0.234, 1, 0.18, 0.038, 3.524, '#656f72', 'metal')
    }
    b.box(x - width * 0.5, 0.064, 1, 0.019, 0.011, 3.81, '#677579', 'metal')
    for (const sign of [-1, 1]) {
      b.box(x, 0.061, 1 + sign * 1.757, width - 0.018, 0.033, 0.084, '#a78e67', 'brass')
      for (const dir of [-1, 1])
        b.tube(x + dir * (width * 0.5 - 0.105), 0.065, 1 + sign * 1.619, 0.025, 0.007, '#b9b3a4', 'brass')
    }
  }
}

// From the floor below, two glass spans meet the flanks of the upper
// escalator platform. Branches turn around the moving handrails so the
// glass never crosses the rising stair or its headroom.
export function overheadBridge(b: Build, y: number) {
  const beam = (x: number, z: number, w: number, d: number) => {
    b.box(x, y - 0.194, z, w, 0.312, d, '#a79c8d', 'satin')
    b.box(x, y - 0.352, z, w + 0.006, 0.046, d + 0.006, '#b38450', 'brass')
  }
  const rail = (x: number, z: number, length: number, alongZ = false) => {
    b.at(x, z, alongZ ? Math.PI / 2 : 0, () => {
      beam(0, 0, length, 0.134)
      b.box(0, y - 0.216, 0, length, 0.047, 0.142, '#ffefc6', 'glow')
      b.box(0, y + 0.033, 0, length, 0.117, 0.14, '#ccae88', 'metal')
      b.box(0, y + 0.613, 0, length, 1.108, 0.043, '#bad8db', 'glass')
      b.box(0, y + 1.188, 0, length, 0.097, 0.121, '#855737', 'oak')
      const n = Math.max(2, Math.round(length / 1.68))
      for (let i = 0; i <= n; i++) {
        b.box(length * (i / n - 0.5), y + 0.614, 0, 0.045, 1.151, 0.063, '#b59569', 'metal')
      }
    })
  }
  for (const sign of [-1, 1]) {
    const edge = sign < 0 ? -27.756 : -4.244
    const inner = -13 + sign * 2.591
    const span = Math.abs(inner - edge),
      mid = (edge + inner) * 0.5
    const panels = Math.ceil(span / 1.72),
      w = span / panels
    for (let i = 0; i < panels; i++) {
      const x = edge - sign * (i + 0.5) * w
      b.box(x, y - 0.014, 1, w - 0.032, 0.038, 3.823, '#d2e1d7', 'glazing')
      beam(x - sign * w * 0.5, 1, 0.076, 3.875)
      for (const k of [-1, 1]) {
        b.box(x, y - 0.042, 1 + k * 1.736, w - 0.015, 0.07, 0.08, '#937254', 'metal')
      }
    }
    rail(mid, -0.93, span)
    rail(mid + sign * 1.326, 2.93, span - 2.652)
    rail(inner, 1.123, 4.106, true)
    const turn = inner + sign * 1.326
    rail(turn + sign * 1.326, 4.49, 3.117, true)
    rail(turn, 6.035, 2.652)
    b.box(turn, y - 0.144, 4.492, 2.67, 0.281, 3.141, '#cdad88', 'marble')
    b.box(turn, y - 0.307, 4.492, 2.652, 0.057, 3.116, '#977055', 'oak')
    for (const k of [-1, 1]) b.tube(turn, y - 0.35, 4.492 + k * 0.774, 0.096, 0.033, '#fff5d5', 'glow')
  }
}
