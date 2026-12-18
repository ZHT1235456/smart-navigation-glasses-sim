import { Build, paint, letters } from './build'
import { inscription } from './ink'
import { seaSigns, oceanFrieze } from './marineBoards'
import { publicAreas, type Block } from '../core/layout'
import { seaLift, seaName } from '../core/ocean'
import { catalogue, level } from '../core/mall'
import { seatsByFloor } from '../core/rest'
import { bench } from './seating'
import { animals, wildlife, type TimeValue } from './swimming'
import { material, plane } from './seaLight'
import { banner, emblem, waveLogo, figures } from './seaGraphics'
import { cylinderTank, glassTank, plaques, seals, tunnel } from './tanks'
import { Random } from '../core/localization'

const pi = Math.PI,
  night = '#051221',
  sea = '#132b43',
  smoke = '#23364b',
  teal = '#21536a',
  brass = '#be8c5f',
  gold = '#ffe5ad',
  led = '#7ddcf6'
function poster(floor: number, id: number) {
  const lower = floor === 6
  const palettes = lower
    ? [
        ['#164366', '#255d82', '#7ddce1'],
        ['#132646', '#183656', '#edb671'],
        ['#182b54', '#1b4281', '#9cbff2'],
      ]
    : [
        ['#132c38', '#144661', '#84e7d2'],
        ['#241c46', '#452449', '#ed9ab1'],
        ['#0d2741', '#114872', '#f5c895'],
      ]
  const hues = palettes[id % 3]
  return paint(1152, 704, (c) => {
    const rng = new Random(14885 + id)
    const g = c.createLinearGradient(0, 0, 1152, 602)
    g.addColorStop(0, hues[0])
    g.addColorStop(1, hues[1])
    c.fillStyle = g
    c.fillRect(0, 0, 1152, 704)
    c.lineWidth = 2
    c.strokeStyle = hues[2] + '69'
    for (let j = 0; j < 32; j++) {
      c.beginPath()
      c.moveTo(-53, 531 + j * 6.3)
      c.bezierCurveTo(485, 83 + j * 4.3, 736, 886 - j * 5.46, 1241, 85 + j * 12)
      c.stroke()
    }
    const code = lower ? ['6-shoal', '6-ocean', '6-ray'][id % 3] : ['7-forest', '7-moon', '7-turtle'][id % 3]
    const exhibit = catalogue.get(code)!
    c.lineWidth = 2
    c.strokeStyle = hues[2] + '88'
    c.beginPath()
    c.arc(779, 324, 265, 0, 2 * pi)
    c.stroke()
    emblem(c, figures[code], 777, 304, 443, hues[2], 2.85)
    for (let j = 0; j < 57; j++) {
      const r = rng.next() * 3.26
      c.fillStyle = hues[2] + 'c3'
      c.beginPath()
      c.arc(1141 * rng.next(), 664 * rng.next(), r, 0, pi * 2)
      c.fill()
    }
    c.fillStyle = '#f7e2c2'
    inscription(c, exhibit.name, id === 1 ? 'brush' : 'song', 257, 218, 364, 82, '#ffebc3', 0.074, 0.015)
    inscription(c, exhibit.sign, 'serif', 257, 294, 350, 29, hues[2], 0.127, 0.012)
    c.font = '24px "Microsoft YaHei"'
    c.fillText('水下漫游    /    ' + level(floor), 82, 112)
    c.fillStyle = hues[2]
    c.fillRect(86, 153, 225, 3)
    c.font = '22px "Microsoft YaHei"'
    c.fillText('澜 汀 水 族 馆       ·       遇 见 深 蓝', 81, 640)
  })
}
function threshold(b: Build, floor: number, wash = false) {
  const p = catalogue.get(floor + (wash ? '-wc' : '-gate'))
  if (!p) return
  const x = p.x - Math.sin(p.face) * (wash ? (floor === 6 ? 3 : 2.03) : 3.6)
  const z = p.z - Math.cos(p.face) * (wash ? (floor === 6 ? 3 : 2.03) : 3.6)
  const width = wash ? 4.6 : 7.36
  b.at(x, z, p.face, () => {
    b.box(0, 2.25, 0.099, width, 4.5, 0.42, smoke)
    b.box(0, 1.68, 0.343, width - 0.461, 3.36, 0.1, night)
    for (const s of [-1, 1]) {
      b.box(s * width * 0.47, 1.72, 0.447, 0.215, 3.44, 0.19, brass, 'metal')
      b.box(s * width * 0.455, 1.72, 0.526, 0.027, 3.44, 0.033, gold, 'glow')
      const w = width * 0.421
      b.box(s * w * 0.508, 1.58, 0.421, w, 3.16, 0.083, teal)
      b.box(s * w * 0.508, 1.7, 0.481, w - 0.21, 2.778, 0.04, wash ? '#57757c' : '#19354f', 'metal')
      b.box(s * w * 0.508, 1.217, 0.514, w - 0.15, 0.144, 0.036, brass, 'metal')
      b.box(s * 0.139, 1.29, 0.557, 0.036, 1.12, 0.044, gold, 'metal')
      if (!wash) {
        const crest = b.panel(
          s * w * 0.508,
          2.18,
          0.507,
          1.15,
          1.12,
          paint(320, 320, (c) => {
            c.lineWidth = 3
            c.strokeStyle = gold
            c.beginPath()
            c.arc(160, 160, 146, 0, 2 * pi)
            c.stroke()
            c.fillStyle = '#10293e'
            c.fill()
            emblem(c, waveLogo, 160, 160, 252, led, 3.94)
          }),
        )
        crest.material.transparent = true
        crest.material.depthWrite = false
      }
    }
    b.panel(
      0,
      3.821,
      0.345,
      width - 0.31,
      0.893,
      wash ? letters(p.name, 'RESTROOMS', sea, '#dcebed', 97) : banner(seaName, 'OCEAN GALLERY'),
    )
  })
}
function elevator(b: Build, block: Block, floor: number, h: number) {
  const { x, z, w, d } = block
  b.box(x, h / 2, z, w, h, d, sea)
  for (let j = 0; j < 4; j++) {
    b.at(x, z, j * pi * 0.5, () => {
      const span = j % 2 ? d : w,
        depth = (j % 2 ? w : d) * 0.5
      b.at(0, depth, 0, () => {
        b.box(0, 0.124, 0, span, 0.248, 0.123, brass, 'metal')
        for (let n = 0; n < 20; n++) b.box((n - 9.5) * span * 0.05, h / 2, 0, 0.091, h, 0.108, smoke, 'metal')
        if (j !== 2) {
          b.panel(0, 2.77, 0.077, 2.56, 1.01, letters('直梯   ' + level(floor), 'LIFT', night, led, 91))
          return
        }
        b.box(0, 1.616, 0, 3.16, 3.23, 0.276, night)
        for (const s of [-1, 1]) {
          b.box(0.637 * s, 1.373, 0.177, 1.259, 2.746, 0.114, '#667580', 'metal')
          b.box(1.371 * s, 1.42, 0.148, 0.134, 2.84, 0.269, brass, 'metal')
          b.box(1.291 * s, 1.42, 0.28, 0.023, 2.84, 0.067, gold, 'glow')
          b.box(0.341 * s, 1.371, 0.246, 0.019, 2.732, 0.024, smoke, 'metal')
        }
        b.panel(0, 3.668, 0.159, 4.48, 0.88, letters(seaLift.name, 'TIDAL LIFT', night, gold, 96))
        b.panel(
          0,
          2.996,
          0.183,
          1.4,
          0.354,
          letters(level(floor) + '   ' + (floor === 6 ? '↑' : '↓'), '', night, led, 145),
        )
        b.box(1.84, 1.292, 0.172, 0.221, 0.844, 0.061, night)
        b.ball(1.84, 1.27, 0.227, 0.081, 0.081, 0.037, gold)
        b.panel(
          -1.974,
          1.832,
          0.168,
          0.762,
          1.471,
          paint(360, 680, (c) => {
            c.fillStyle = '#102034'
            c.fillRect(0, 0, 360, 680)
            c.textAlign = 'center'
            for (let i = 0; i < 2; i++) {
              c.fillStyle = floor === 7 - i ? gold : '#e6f8ff'
              c.font = 'bold 60px Arial'
              c.fillText(2 - i + 'F', 180, 101 + 302 * i)
              c.font = '33px "Microsoft YaHei"'
              c.fillText(i ? '远洋巨幕' : '海藻森林', 180, 167 + 302 * i)
              c.fillText(i ? '鲨影隧道' : '海龟湾', 180, 218 + 302 * i)
            }
          }),
        )
      })
    })
  }
}
function interior(b: Build, floor: number, h: number) {
  const deck = publicAreas[floor]
  const posters = [0, 1, 2].map((n) => poster(floor, n))
  for (const [i, v] of deck.walls.entries()) {
    b.at(v.x, v.z, v.face, () => {
      const w = v.span + 0.43
      b.box(0, h * 0.5, -0.166, w, h, 0.347, i % 3 ? sea : smoke)
      b.box(0, 0.145, 0.048, w, 0.29, 0.21, smoke, 'metal')
      b.box(0, 0.111, 0.167, w, 0.039, 0.02, i % 3 ? led : gold, 'glow')
      b.box(0, 4.683, 0.027, w, 0.425, 0.146, night)
      b.box(0, 4.871, 0.132, w, 0.044, 0.052, '#81d1d9', 'glow')
      for (let u = -w / 2 + 0.346; u < w / 2 - 0.145; u += 0.327) {
        const stem = 3.8 + 0.72 * Math.cos(u * 0.84 + i * 0.71)
        b.box(u, h - stem / 2, 0.018, 0.119, stem, 0.169, i % 4 ? '#31506b' : '#8a5c46', 'metal')
      }
      const door = floor === 6 ? i === 1 || i === 12 : i === 16
      if (door) return
      if (floor === 6 && i >= 2 && i <= 4) {
        const off = deck.walls.slice(2, i).reduce((r, a) => r + a.span, 0)
        b.panel(0, 2.352, 0.06, v.span, 4, oceanFrieze(off, v.span))
        b.box(0, 4.377, 0.055, v.span, 0.023, 0.047, led, 'glow')
        return
      }
      if (v.span > 7) {
        b.box(0, 2.274, 0.095, 5.016, 3.143, 0.084, night)
        b.panel(0, 2.274, 0.152, 4.832, 2.957, posters[i % 3])
        b.box(0, 3.857, 0.15, 4.9, 0.018, 0.046, gold, 'glow')
      }
      for (const side of [-1, 1]) {
        const x = side * (v.span * 0.5 - 0.35)
        b.box(x, 2.36, 0.081, 0.118, 4.72, 0.214, metalTone(i), 'metal')
        b.box(x, 2.42, 0.2, 0.024, 2.94, 0.024, i % 4 ? led : gold, 'glow')
      }
    })
  }
  seaSigns(b, floor, h)
  threshold(b, floor)
  threshold(b, floor, true)
  for (const s of seatsByFloor[floor]) {
    const a = s.block
    b.at(a.x, a.z, a.face, () => {
      bench(b, s)
      b.box(0, 0.225, -0.365, a.w, 0.45, 0.59, smoke)
      b.box(0, 0.455, -0.361, a.w, 0.036, 0.612, brass, 'metal')
      b.box(0, 0.111, -0.67, a.w - 0.09, 0.038, 0.031, '#ddae78', 'glow')
      b.shade(0, 0, a.w * 1.28, 2.34)
    })
  }
  for (const a of deck.blocks) {
    if (a.type === 'elevatorW') elevator(b, a, floor, h)
    if (a.type === 'pillar')
      b.at(a.x, a.z, 0, () => {
        const r = a.w / 2
        b.tube(0, h / 2, 0, r, h, smoke, 'metal')
        for (const y of [0.081, 0.385, 3.72, h - 0.466]) b.tube(0, y, 0, r + 0.026, 0.041, brass, 'metal')
        for (const y of [0.149, 3.86, h - 0.526]) b.tube(0, y, 0, r + 0.027, 0.057, gold, 'glow')
        for (let i = 0; i < 16; i++) {
          const k = (i * pi) / 8
          b.box(Math.sin(k) * r, 1.98, Math.cos(k) * r, 0.063, 3.51, 0.05, teal, 'metal', k)
        }
        b.shade(0, 0, a.w * 2, a.w * 2)
      })
  }
}
const metalTone = (n: number) => (n % 3 === 1 ? brass : teal)
function canopy(h: number, floor: number) {
  const b = new Build(111 + floor)
  b.box(0, h + 0.11, 0, 72, 0.27, 63, night)
  // Wave soffits with slender recessed brass blades. Their height and
  // undulation are independent from the swimming animation.
  for (let j = -39; j <= 39; j++) {
    const x = j * 0.803
    const d = 0.32 + 0.16 * Math.sin(j * 0.46) + 0.17 * Math.sin(j * 0.2)
    b.box(x, h - d * 0.5, 0, 0.223, d, 52, '#243642', 'metal')
    b.box(x, h - d + 0.014, 0, 0.049, 0.029, 52, j % 5 === 0 ? '#6897aa' : '#936240', 'metal')
    if (j % 3 === 0)
      for (let z = -23; z < 24; z += 4.67) {
        b.tube(x, h - d - 0.081, z, 0.21, 0.242, night)
        b.tube(x, h - d - 0.2, z, 0.136, 0.016, j % 2 ? gold : led, 'glow')
      }
  }
  for (const [x, z, r] of floor === 6
    ? [
        [-4, 14, 5.79],
        [-4, -18, 3.1],
        [10, 6, 2.92],
        [-20.2, 7.4, 4.47],
      ]
    : [
        [6, 6, 5.99],
        [-0.68, 4.23, 4.6],
        [18.34, -3.6, 5.1],
        [-14.23, -14.9, 4.18],
      ]) {
    for (const side of [-1, 1]) {
      const y = h - 1.41 + side * 0.231
      const radius = r + side * 0.36
      for (let i = 0; i < 48; i++) {
        const a = (i * pi) / 24,
          beta = ((i + 1) * pi) / 24
        const at = (v: number, dy = 0) => [
          x + radius * Math.cos(v),
          y + dy + 0.182 * Math.sin(v * 2),
          z + radius * 0.84 * Math.sin(v),
        ]
        b.beam(at(a), at(beta), 0.122, '#865841', 'metal')
        b.beam(at(a, -0.068), at(beta, -0.068), 0.053, side === 1 ? '#ffe1a1' : '#befcff', 'glow')
        if (i % 8 === 0) b.beam(at(a), [at(a)[0], h, at(a)[2]], 0.018, brass, 'metal')
      }
    }
  }
  return b.finish()
}
export function buildAquarium(floor: number, clock: TimeValue) {
  const b = new Build(1903 + floor),
    o = wildlife(clock)
  const high = floor === 6 ? 9.34 : 7.23
  interior(b, floor, high)
  plane(o.group, material(o, 'floor', high, undefined, floor === 6), 0, 0, 0, 95, 85, 0, -pi * 0.5)
  for (const [i, block] of publicAreas[floor].blocks.entries()) {
    if (block.type === 'drum') cylinderTank(b, o, block, i, high)
    if (block.type === 'tank') glassTank(b, o, block, i, high)
  }
  if (floor === 6) tunnel(b, o, high)
  plaques(b, floor)
  seals(b, floor)
  animals(o, floor)
  const model = b.finish()
  model.add(o.group)
  const ceiling = canopy(high, floor)
  const animate = (t: number) => {
    for (const tick of o.ticks) tick(t)
  }
  animate(clock.value)
  return { model, ceiling, animate, targets: o.targets }
}
