import { decks, type BayWall } from '../core/layout'
import type { Place } from '../core/mall'
import { Build } from './build'
import { backlit } from './ink'
import { storefront } from './storefront'
import { menu, counter, bookshop, cinema } from './interiors'
import { handset, mannequin, plant, table } from './objects'

const wood = '#ba885d',
  metal = '#554e48',
  gold = '#c69b60'
const pastels = ['#dd9683', '#ead8bf', '#e5b7a4', '#96a791', '#c69f88']
function wrapped(b: Build, x: number, y: number, z: number, w: number, tone: string) {
  const h = w * 0.756
  b.box(x, y + h / 2, z, w, h, w * 0.81, tone, 'lacquer')
  b.box(x, y + h - 0.039, z, w + 0.021, 0.078, w * 0.81 + 0.021, tone, 'lacquer')
  b.box(x, y + h / 2, z, w * 0.109, h + 0.008, w * 0.81 + 0.023, '#ffebba', 'brass')
  b.box(x, y + h * 0.49, z, w + 0.023, 0.031, w * 0.81 + 0.024, '#f9e7bd', 'brass')
  for (const s of [-1, 1])
    b.form(
      'ring',
      x + s * w * 0.103,
      y + h + 0.037,
      z,
      w * 0.225,
      w * 0.124,
      w * 0.21,
      '#ffd892',
      'brass',
      0,
      0,
      0.357 * s,
    )
}
function shelf(b: Build, x: number, z: number, w: number, p: Place) {
  const cafe = p.kind === 'coffee' || p.kind === 'food'
  const beauty = p.kind === 'beauty'
  const back = cafe ? wood : beauty ? '#ba9574' : '#dab58a'
  b.shade(x, z, w * 1.32, 1.27, 0.071)
  b.box(x, 1.451, z, w, 2.776, 0.45, back, 'oak')
  b.box(
    x,
    1.493,
    z + 0.224,
    w - 0.14,
    2.67,
    0.034,
    cafe ? '#533b2f' : beauty ? '#584744' : '#b89171',
    'lacquer',
  )
  for (const s of [-1, 1]) b.box(x + s * (w / 2 - 0.039), 1.462, z + 0.19, 0.072, 2.78, 0.58, gold, 'brass')
  for (let j = 0; j <= 5; j++) {
    const y = 0.234 + j * 0.516
    b.box(x, y, z + 0.288, w, 0.066, 0.41, '#eac599', 'oak')
    b.box(x, y - 0.013, z + 0.497, w - 0.063, 0.026, 0.012, '#ffedba', 'glow')
    if (j === 5) continue
    const count = Math.max(4, Math.round(w / (beauty ? 0.33 : cafe ? 0.26 : 0.433)))
    const section = (w - 0.23) / count
    for (let i = 0; i < count; i++) {
      const px = x + (i - (count - 1) / 2) * section,
        pz = z + 0.349,
        rise = y + 0.035
      const tone = i % 5 === 0 || i % 5 === 1 ? p.color : pastels[(Math.floor(i / 2) + 2 * j) % 5]
      const h = 0.139 + 0.161 * b.random()
      if (beauty && (i + 2 * j) % 4 !== 1) {
        b.tube(px, rise + h * 0.5, pz, 0.076, h, tone, 'lacquer')
        b.tube(px, rise + h + 0.037, pz, 0.049, 0.081, gold, 'brass')
        b.box(px, rise + 0.5 * h, pz + 0.075, 0.088, h * 0.42, 0.008, '#fcf5eb')
      } else if (cafe && (i + j) % 3) {
        b.form(
          'pot',
          px,
          rise + 0.117,
          pz,
          0.152,
          0.228,
          0.152,
          (i + j) % 4 === 1 ? p.color : '#e3cbad',
          'matte',
        )
        b.tube(px, rise + 0.248, pz, 0.081, 0.041, '#49332a')
        b.box(px, rise + 0.125, pz + 0.074, 0.063, 0.084, 0.007, '#fffae8')
      } else {
        const width = Math.min(section * 0.79, 0.339)
        b.box(px, rise + h * 0.5, pz, width, h, 0.182, tone)
        b.box(px, rise + h * 0.6, pz + 0.093, width * 0.56, h * 0.24, 0.008, '#f3e8cf')
        b.box(px, rise + h - 0.027, pz, width + 0.01, 0.023, 0.186, gold, 'brass')
      }
    }
  }
}
function display(b: Build, x: number, z: number, w: number, p: Place) {
  const tech = p.kind === 'tech',
    tone = p.color
  b.shade(x, z, w * 1.55, 2.05, 0.064)
  b.form('round', x, 0.495, z, w, 0.84, 1, tech ? '#e0cfaf' : '#f4e4c9', 'marble')
  b.form('round', x, 0.958, z, w + 0.07, 0.108, 1.07, tech ? '#bb8c5c' : '#fcf8ef', tech ? 'oak' : 'marble')
  b.box(x, 0.9, z + 0.512, w - 0.083, 0.024, 0.034, gold, 'brass')
  b.box(x, 0.139, z + 0.501, w - 0.09, 0.052, 0.019, '#ffdfaa', 'glow')
  for (let i = -2; i <= 2; i++) {
    const px = x + i * w * 0.18
    b.shade(px, z, 0.57, 0.55, 1.016)
    if (tech) {
      handset(b, px, 1.013, z, ['#99eaff', '#f7c9bd', '#cbb3ff', '#eedabb', '#a0edec'][i + 2], i % 2 === 0)
      b.form('box', px, 1.058, z + 0.294, 0.164, 0.093, 0.012, '#f8f6ea', 'matte', 0, -0.48)
      b.box(px, 1.062, z + 0.303, 0.101, 0.016, 0.009, '#b1a996')
    } else if (p.kind === 'gift') {
      const width = Math.min(w * 0.14, 0.4)
      wrapped(b, px, 1.013, z, width, i % 2 ? tone : pastels[2 - i])
      if (i === 0) wrapped(b, px, 1.066 + width * 0.756, z, width * 0.736, pastels[3])
    } else {
      const color = i % 2 ? pastels[i + 1] : tone
      const height = 0.157 + 0.068 * (i === 0 ? 2 : i % 2 ? 1 : 0)
      b.form('round', px, 1.017 + height * 0.5, z, 0.226, height, 0.161, color, 'lacquer')
      b.box(px, 1.017 + height * 0.48, z + 0.082, 0.115, height * 0.39, 0.007, '#ffeed7')
      b.tube(px, 1.048 + height, z, 0.062, 0.061, gold, 'brass')
      b.tube(px, 1.115 + height, z, 0.083, 0.073, '#49352c', 'lacquer')
    }
  }
  if (p.kind === 'beauty') {
    b.box(x, 1.281, z, w, 0.53, 1, '#c5dce7', 'glazing')
    for (const sign of [-1, 1])
      b.box(x + sign * (w / 2 - 0.022), 1.281, z + 0.49, 0.029, 0.54, 0.037, gold, 'brass')
  }
}
function rack(b: Build, x: number, z: number, w: number, tone: string) {
  b.shade(x, z, w * 1.5, 1.95, 0.065)
  for (const end of [-1, 1]) b.tube(x + end * w * 0.5, 1.056, z, 0.026, 1.914, metal, 'brass')
  b.form('round', x, 0.142, z, w + 0.3, 0.16, 0.78, '#caa477', 'oak')
  b.beam([x - w * 0.5, 1.955, z], [x + w * 0.5, 1.955, z], 0.041, gold, 'brass')
  const count = Math.max(4, Math.floor(w / 0.267))
  for (let i = 0; i < count; i++) {
    const px = x + ((i + 0.5) / count - 0.5) * (w - 0.48)
    const shirt = i / (count - 1),
      h = 0.885 + 0.12 * Math.cos(i * 1.134)
    const angle = -1.15 + 0.064 * Math.sin(i * 2.66)
    const color = shirt < 0.323 ? tone : shirt < 0.63 ? '#e3c9a5' : shirt < 0.845 ? '#687480' : '#38323a'
    b.tube(px, 1.883, z, 0.009, 0.157, metal)
    b.at(px, z, angle, () => {
      for (const s of [-1, 1]) b.beam([0, 1.843, 0], [s * 0.19, 1.742, 0], 0.033, gold, 'brass')
      b.form('shirt', 0, 1.79 - h * 0.47, 0, 0.711, h, 1, color)
      b.form('box', 0, 1.79 - h * 0.22, 0.056, 0.016, 0.297, 0.011, '#ddcbb8')
      b.form('box', 0.131, 1.79 - h * 0.237, 0.062, 0.078, 0.016, 0.01, '#eee6d7')
    })
  }
}
function cafe(b: Build, w: number, d: number, p: Place) {
  const back = -d * 0.27
  b.form('round', 0, 0.59, back + 0.53, w * 0.67, 1.12, 1.36, wood, 'oak')
  b.form('round', 0, 1.19, back + 0.53, w * 0.68, 0.107, 1.48, '#fff7e8', 'marble')
  b.box(0, 0.614, back + 1.215, w * 0.66, 0.838, 0.025, '#765037', 'oak')
  b.box(0, 1.114, back + 1.269, w * 0.656, 0.034, 0.046, '#fff2bf', 'glow')
  b.box(0, 0.176, back + 1.252, w * 0.661, 0.067, 0.018, '#856644', 'metal')
  for (let i = -12; i <= 12; i++) b.box(i * w * 0.025, 0.59, back + 1.235, 0.048, 1, 0.032, '#d9ad7d', 'oak')
  const panelWidth = Math.min(4.43, w * 0.453)
  b.box(0, 2.528, -d / 2 + 0.275, panelWidth + 0.12, 1.971, 0.121, '#bc9567', 'metal')
  b.panel(0, 2.528, -d / 2 + 0.342, panelWidth, 1.865, menu(p))
  counter(b, w, back + 0.652, p)
  for (const k of [-1, 1]) {
    shelf(b, k * w * 0.331, -d / 2 + 0.42, Math.min(2.641, w * 0.2), p)
    table(b, k * w * 0.27, d * 0.212)
    for (const j of [1, 2]) {
      const x = k * (0.5 + j * Math.min(w * 0.175, 1.62))
      b.tube(x, 3.48, back + 0.85, 0.019, 1.29, metal)
      b.form('pot', x, 2.814, back + 0.85, 0.59, 0.44, 0.59, '#e3b677', 'brass', 0, Math.PI)
      b.tube(x, 2.598, back + 0.85, 0.26, 0.026, '#fff5c8', 'glow')
    }
  }
}
function lounge(b: Build, w: number, d: number, p: Place) {
  for (const k of [-1, 1]) {
    shelf(b, k * w * 0.275, -d * 0.41, w * 0.36, p)
    display(b, k * w * 0.249, -d * 0.09, w * 0.33, p)
    display(b, k * w * 0.238, d * 0.241, w * 0.29, p)
  }
  const width = Math.min(3.62, w * 0.193)
  b.panel(0, 2.274, -d * 0.5 + 0.237, width, 0.784, backlit(p))
  b.box(0, 1.824, -d * 0.5 + 0.259, width * 0.69, 0.027, 0.041, gold, 'brass')
}
function showroom(b: Build, w: number, d: number, p: Place) {
  b.round(0, 2.12, -d * 0.5 + 0.23, w * 0.63, 2.68, 0.21, '#ece8df')
  b.panel(0, 2.14, -d * 0.5 + 0.35, 5.5, 1.08, backlit(p, true))
  for (const k of [-1, 1]) {
    display(b, k * w * 0.248, -d * 0.185, w * 0.307, p)
    display(b, k * w * 0.248, d * 0.159, w * 0.307, p)
  }
}
// A deep rectangular shop at an acute return can hide the next wall and
// extend into the walkable aisle. Recess its interior symmetrically to keep
// the centre and size of the calibrated sign unchanged.
export function returnInset(walls: BayWall[], i: number, depth: number) {
  let inset = 0
  const wall = walls[i]
  for (const side of [-1, 1]) {
    const adjacent = walls[(i + side + walls.length) % walls.length]
    const turn = adjacent.face - wall.face
    const along = side * Math.sin(turn),
      across = -Math.cos(turn)
    if (along > 0.01 && across > 0.001) inset = Math.max(inset, (depth * across) / along + 0.08)
  }
  return Math.min(inset, Math.max(0, (wall.span - 7.2) / 2))
}

export function shop(b: Build, p: Place) {
  const room = p.room!
  const d = room.d - 0.06
  const walls = decks[p.floor].walls
  const index = walls.findIndex((w) => w.shop === Number(p.id.split('-s')[1]))
  const inset = index < 0 ? 0 : returnInset(walls, index, d)
  const w = room.w - 0.11 - inset * 2
  const c = p.color,
    front = d / 2 - 0.17
  const cafeShop = p.kind === 'coffee' || p.kind === 'food'
  const apparel = p.kind === 'style' || p.kind === 'sport'
  const wall = apparel ? '#f0e1d1' : cafeShop ? '#ebdcc5' : p.kind === 'cinema' ? '#423b41' : '#f2f1ee'
  b.at(room.x, room.z, p.face, () => {
    const h = 4.21
    if (inset > 0)
      for (const k of [-1, 1]) {
        const x = k * (w / 2 + inset * 0.5)
        b.box(x, 2.32, front - 0.118, inset + 0.073, 4.64, 0.437, '#e8d6bb', 'travertine')
        b.box(x, 2.08, front + 0.103, inset * 0.74, 4.15, 0.074, '#a67e56', 'oak')
        for (const sign of [-1, 1])
          b.box(x + sign * 0.293 * inset, 2.08, front + 0.15, 0.021, 4.12, 0.021, '#fff1c9', 'glow')
      }
    b.box(
      0,
      0.03,
      0,
      w,
      0.06,
      d,
      cafeShop ? '#c59d74' : apparel ? '#eee2d7' : '#e5e3e1',
      cafeShop ? 'oak' : 'marble',
    )
    if (cafeShop || apparel)
      for (let i = -13; i <= 13; i++) b.box((i * w) / 28, 0.061, 0, 0.015, 0.003, d, '#c9b18f')
    b.box(0, h / 2, -d / 2 + 0.1, w, h, 0.21, wall)
    b.box(
      0,
      2.04,
      -d / 2 + 0.21,
      w - 0.25,
      3.83,
      0.02,
      cafeShop ? '#a87451' : p.kind === 'book' ? '#98735b' : c,
      cafeShop || p.kind === 'book' ? 'oak' : 'lacquer',
    )
    if (cafeShop) {
      for (let j = 0; j < w / 0.17 - 2; j++)
        b.box(-w / 2 + 0.22 + j * 0.17, 2.04, -d / 2 + 0.232, 0.071, 3.79, 0.037, '#cf986c', 'oak')
      b.box(0, 3.91, -d / 2 + 0.356, w - 0.481, 0.047, 0.244, '#fff1c3', 'glow')
    }
    b.box(0, h, -d / 2 + 0.129, w, 0.15, 0.46, '#faf8f3')
    for (const side of [-1, 1]) {
      b.box(side * (w / 2 - 0.11), h / 2, 0, 0.22, h, d, wall)
      b.box(side * (w / 2 - 0.13), h, 0.02, 0.37, 0.14, d + 0.05, '#faf9f4')
      b.box(side * (w / 2 - 0.39), h - 0.27, 0, 0.46, 0.21, d, '#f1ebdf')
      b.box(side * (w / 2 - 0.39), h - 0.393, 0, 0.245, 0.04, d, '#fff7d3', 'glow')
    }
    if (cafeShop) cafe(b, w, d, p)
    else if (apparel) {
      for (const k of [-1, 1]) {
        rack(b, k * w * 0.232, -d * 0.21, w * 0.34, c)
        b.tube(k * w * 0.262, 0.13, d * 0.26, 1.24, 0.18, '#f4eddf')
        mannequin(b, k * w * 0.27, d * 0.26, -k * 0.28, 0.23)
        mannequin(b, k * w * 0.328, d * 0.26 + 0.22, k * 0.27, 0.23)
      }
    } else if (p.kind === 'tech') showroom(b, w, d, p)
    else if (p.kind === 'book') bookshop(b, w, d, p)
    else if (p.kind === 'cinema') cinema(b, w, d, p)
    else lounge(b, w, d, p)
    storefront(b, p, w, d, front)
    if (w > 11) {
      plant(b, -w * 0.37, front - 1.71, 1.21, 0.066)
      plant(b, w * 0.37, front - 1.84, 1.35, 0.066)
    }
    b.shade(0, front, w * 1.48, 2.56, 0.079)
  })
}
