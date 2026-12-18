import { Build, paint } from './build'
import { eventPlate } from './ink'
import { bouquet, plant } from './objects'
import { drawMascot } from './mascot'
import { stallName, type Block } from '../core/layout'

const brass = '#c49a62',
  light = '#fff0c5',
  paper = '#fbf4dc'
const hues = ['#804039', '#c87755', '#627d87', '#bd9759', '#f1d7b9', '#4d6258', '#d58689']
const shops = {
  flowers: { line: '花束与花器', subtitle: 'FLOWER STUDIO', image: 12 },
  tea: { line: '茶饮与点心', subtitle: 'TEA TASTING', image: 8 },
  bakery: { line: '果物与烘焙', subtitle: 'FRESH MARKET', image: 9 },
  books: { line: '本月选书', subtitle: 'READING ROOM', image: 5 },
  scent: { line: '室内香氛', subtitle: 'SCENT LIBRARY', image: 1 },
  model: { line: '积木与拼图', subtitle: 'LITTLE WORLDS', image: 6 },
  film: { line: '光影与声音', subtitle: 'SOUND & VISION', image: 15 },
  city: { line: '旅行手记', subtitle: 'POSTCARDS', image: 14 },
  weekend: { line: '星团礼物集', subtitle: 'WEEKEND POP-UP', image: 6 },
}
type Theme = keyof typeof shops
export function stallTheme(label: string): Theme {
  if (/花|芳草/.test(label)) return 'flowers'
  if (label.includes('茶')) return 'tea'
  if (label.includes('鲜味')) return 'bakery'
  if (label.includes('书')) return 'books'
  if (label.includes('香')) return 'scent'
  if (/拼图|模型/.test(label)) return 'model'
  if (/光影|声光/.test(label)) return 'film'
  if (label.includes('城市')) return 'city'
  return 'weekend'
}
function placeCard(theme: Theme, accent: string) {
  return paint(640, 242, (c) => {
    c.fillStyle = '#f9f0dd'
    c.fillRect(0, 0, 640, 242)
    c.strokeStyle = accent
    c.lineWidth = 4
    c.strokeRect(12, 12, 616, 218)
    c.fillStyle = accent
    c.textAlign = 'center'
    c.font = 'bold 75px "Microsoft YaHei"'
    c.fillText(shops[theme].line, 320, 117, 574)
    c.font = 'bold 33px Arial'
    c.fillText(shops[theme].subtitle.split('').join(' '), 320, 184, 546)
  })
}

function bookSet(b: Build, x: number, y: number, z: number, i: number) {
  const n = 4 + (i % 3)
  for (let j = 0; j < n; j++) {
    const h = 0.261 + 0.046 * ((i * 5 + j * 7) % 4)
    const px = x + (j - (n - 1) / 2) * 0.065
    b.box(px, y + h / 2, z, 0.062, h, 0.246, hues[(i + j) % 7])
    b.box(px, y + h * 0.82, z + 0.124, 0.041, 0.014, 0.006, paper)
    b.box(px, y + h * 0.172, z + 0.124, 0.059, 0.026, 0.009, brass, 'brass')
  }
}
function scent(b: Build, x: number, y: number, z: number, i: number) {
  const h = 0.219 + 0.049 * (i % 3)
  b.form('round', x, y + h * 0.5, z, 0.202, h, 0.164, hues[i % 7], 'lacquer')
  b.form('round', x, y + h * 0.52, z, 0.155, h * 0.43, 0.171, paper)
  b.box(x, y + h * 0.516, z + 0.088, 0.078, 0.012, 0.006, '#5c4334')
  b.tube(x, y + h + 0.022, z, 0.048, 0.058, brass, 'brass')
  if (i % 3 === 0) {
    for (let n = -2; n <= 2; n++)
      b.beam(
        [x, y + h + 0.034, z],
        [x + n * 0.052, y + h + 0.264 - 0.031 * Math.cos(n), z + 0.051 * Math.sin(n * 1.78)],
        0.009,
        '#553a2e',
      )
  } else b.tube(x, y + h + 0.082, z, 0.072, 0.074, '#4d3b31', 'lacquer')
}
function pastries(b: Build, x: number, y: number, z: number, i: number) {
  b.tube(x, y + 0.021, z, 0.217, 0.042, paper, 'marble')
  for (let j = 0; j < 3; j++) {
    const px = x + 0.117 * Math.cos(j * 2.094),
      pz = z + 0.097 * Math.sin(j * 2.094)
    if (i % 2) {
      b.ball(px, y + 0.11, pz, 0.186, 0.137, 0.16, '#d59241')
      for (let m = -1; m <= 1; m++)
        b.form('ball', px + m * 0.038, y + 0.171, pz, 0.018, 0.012, 0.062, '#fbe5be', 'matte', m * 0.28)
    } else {
      b.tube(px, y + 0.077, pz, 0.078, 0.074, '#c97b39')
      b.tube(px, y + 0.121, pz, 0.081, 0.021, '#fbead6')
      b.ball(px, y + 0.151, pz, 0.072, 0.062, 0.082, '#af4033')
    }
  }
}
function drink(b: Build, x: number, y: number, z: number, i: number) {
  const h = 0.242 + 0.048 * (i % 3)
  b.form('pot', x, y + h / 2, z, 0.201, h, 0.201, ['#c49155', '#dfb09a', '#b1ba6d'][i % 3], 'lacquer')
  b.tube(x, y + h, z, 0.106, 0.028, paper)
  b.tube(x, y + h + 0.02, z, 0.097, 0.026, '#f8dfc1')
  b.form('ring', x, y + h * 0.593, z + 0.095, 0.077, 0.077, 0.135, '#fff6e6')
  b.beam([x, y + h, z], [x + 0.021, y + h + 0.145, z], 0.021, '#9b6849')
}
function gift(b: Build, x: number, y: number, z: number, i: number) {
  const tone = hues[i % 7]
  const h = 0.205 + 0.048 * (i % 4)
  const bow = i % 3 !== 1
  b.box(x, y + h / 2, z, 0.316, h, 0.237, tone, 'lacquer')
  if (bow) {
    b.box(x, y + h - 0.048, z, 0.33, 0.05, 0.247, tone, 'matte')
    b.box(x, y + 0.5 * h, z, 0.042, h + 0.006, 0.251, paper)
    b.box(x, y + 0.58 * h, z, 0.336, 0.038, 0.24, paper)
    for (const dir of [-1, 1])
      b.form('ring', x + 0.051 * dir, y + h + 0.035, z, 0.139, 0.061, 0.235, paper, 'matte', 0, 0, dir * 0.49)
  } else {
    b.box(x, y + h - 0.032, z, 0.318, 0.047, 0.239, paper)
    b.form('ring', x, y + h + 0.028, z, 0.172, 0.182, 0.148, brass, 'brass')
    b.form('box', x, y + h * 0.48, z + 0.122, 0.108, 0.108, 0.008, '#eee1c2', 'matte', 0, 0, 0.785)
  }
}
function model(b: Build, x: number, y: number, z: number, i: number) {
  if (i % 2) {
    b.tube(x, y + 0.043, z, 0.215, 0.085, '#eadac0', 'oak')
    b.form('ring', x, y + 0.288, z, 0.416, 0.329, 0.682, brass, 'brass', 0.19, 0.45, -0.713)
    b.ball(x, y + 0.25, z, 0.264, 0.264, 0.264, hues[i % 7])
    b.ball(x + 0.145, y + 0.428, z, 0.082, 0.082, 0.082, paper)
  } else {
    for (let j = 0; j < 3; j++) {
      const u = x + (j - 1) * 0.124,
        h = 0.152 + ((i + j * 7) % 4) * 0.077
      b.box(u, y + h / 2, z, 0.117, h, 0.188, hues[(i + j) % 7])
      b.form('box', u, y + h + 0.052, z, 0.093, 0.093, 0.201, paper, 'matte', 0, 0, 0.785)
      b.box(u, y + h - 0.054, z + 0.095, 0.04, 0.057, 0.009, '#fddf8e', 'glow')
    }
  }
}

// The same physical counter serves different local exhibits. Objects are
// built on trays and lit shelves with actual depth from either side.
function merchandise(b: Build, theme: Theme, x: number, y: number, z: number, i: number) {
  switch (theme) {
    case 'flowers': {
      // Hand-tied bouquets have a folded paper cuff over their clay pot.
      const size = 0.537 + 0.079 * (i % 4)
      bouquet(b, x, y, z, size, (i * 3 + 2) % 7)
      if (i % 2) {
        b.form(
          'pot',
          x,
          y + size * 0.436,
          z,
          0.691 * size,
          0.377 * size,
          0.691 * size,
          i % 3 ? '#f9e9d7' : '#d8b28c',
        )
        b.tube(x, y + size * 0.437, z, 0.313 * size, 0.034, '#a46555')
        b.form('ring', x, y + 0.38 * size, z + 0.303 * size, 0.144, 0.065, 0.21, brass, 'brass', 0, 0, 0.14)
      }
      break
    }
    case 'books':
    case 'city':
      bookSet(b, x, y, z, i)
      break
    case 'tea':
      if (i % 3 === 0) pastries(b, x, y, z, i)
      else {
        drink(b, x - 0.122, y, z, i)
        drink(b, x + 0.118, y, z, i + 2)
      }
      break
    case 'bakery':
      pastries(b, x, y, z, i)
      break
    case 'scent':
      scent(b, x - 0.118, y, z, i)
      scent(b, x + 0.115, y, z, i + 1)
      break
    case 'weekend':
      if (i % 3 === 1) model(b, x, y, z, i)
      else gift(b, x, y, z, i)
      break
    case 'model':
    case 'film':
      model(b, x, y, z, i)
      break
  }
}

function mascotPrint(id: number) {
  return paint(450, 540, (c) => {
    c.fillStyle = '#ffdfac'
    c.fillRect(0, 0, 450, 540)
    c.fillStyle = '#fdf4de'
    c.beginPath()
    c.arc(225, 236, 185, 0, Math.PI * 2)
    c.fill()
    c.fillStyle = '#4a3c51'
    c.font = 'bold 32px "Microsoft YaHei"'
    c.textAlign = 'center'
    c.fillText('星 团 礼 物 集', 225, 485)
    c.translate(225, 247)
    c.scale(1.8, 1.8)
    drawMascot(c, id)
  })
}

function litShelves(b: Build, theme: Theme, span: number, wood: string, side: number, end: boolean) {
  const offset = end ? -0.99 : -0.94
  const frame = span - 2.06
  // Recess, brass reveals, slim risers and a warm line under the shelf.
  b.box(0, 1.92, offset, frame, 1.691, 0.055, wood, 'oak')
  for (let j = -1; j <= 1; j += 2) {
    b.box(j * (frame / 2 - 0.05), 1.917, offset + 0.041, 0.076, 1.689, 0.064, brass, 'brass')
    b.box(j * (frame / 2 - 0.128), 1.917, offset + 0.046, 0.044, 1.635, 0.033, light, 'glow')
  }
  b.box(0, 2.64, offset + 0.056, frame, 0.057, 0.047, light, 'glow')
  b.box(0, 2.67, offset + 0.116, frame, 0.135, 0.16, wood, 'oak')
  const central = theme === 'weekend' || !end
  const number = Math.max(1, Math.floor((frame - 0.22) / 2 / 0.63 - 0.8))
  if (central) {
    b.box(0, 2.01, offset + 0.054, 1.047, 1.254, 0.068, brass, 'brass')
    b.box(0, 2.01, offset + 0.092, 1.008, 1.222, 0.021, light, 'glow')
    if (theme === 'weekend')
      b.panel(0, 2.01, offset + 0.108, 0.97, 1.18, mascotPrint((end ? 1 : 0) + (side > 0 ? 0 : 2)))
    else b.picture(0, 2.01, offset + 0.108, 0.97, 1.18, shops[theme].image)
  }
  const s = (frame - 1.52) * 0.5
  if (s > 0.56 && central)
    for (const sign of [-1, 1]) {
      const center = sign * (s / 2 + 0.61),
        h = theme === 'flowers' ? 1.835 : 1.91
      b.box(center, h - 0.035, -0.69, s, 0.07, 0.53, '#fbe0b3', 'oak')
      b.box(center, h - 0.044, -0.419, s, 0.048, 0.023, brass, 'brass')
      b.box(center, h - 0.081, -0.48, s - 0.068, 0.026, 0.047, light, 'glow')
      for (let j = 0; j < number; j++) {
        const x = sign * (0.61 + (s * (j + 0.5)) / number)
        const i = j + (sign > 0 ? 0 : 4) + (side > 0 ? 1 : 0)
        // Small foliage breaks up merchandised runs.
        if (theme === 'flowers' || i % 5 === 2) {
          if (i % 2 === 1) plant(b, x, -0.68, 0.455 + 0.04 * (i % 3), h)
          else bouquet(b, x, h, -0.68, 0.491 + 0.046 * (i % 3), i % 7)
        } else merchandise(b, theme, x, h, -0.67, i + 3)
      }
    }
  if (!central) {
    b.box(0, 1.254, -0.731, span - 1.378, 0.344, 0.416, wood, 'oak')
    b.box(0, 1.44, -0.731, span - 1.355, 0.052, 0.434, paper, 'marble')
    b.box(0, 1.402, -0.519, span - 1.34, 0.028, 0.033, light, 'glow')
    const n = Math.floor((span - 1.47) / 0.675)
    for (let j = 0; j < n; j++) {
      const x = (span - 1.47) * ((j + 0.5) / n - 0.5)
      const k = j + (side > 0 ? 2 : 3)
      if (theme === 'flowers') bouquet(b, x, 1.466, -0.73, 0.746 + 0.089 * (k % 4), k % 7)
      else if (k % 4 === 1) plant(b, x, -0.733, 0.703, 1.466)
      else merchandise(b, theme, x, 1.466, -0.727, k + 2)
    }
  }
  // Brushed pendants over the ends, flush spots for the long edge.
  const lamps = end ? 2 : Math.floor(span * 0.5)
  for (let j = 0; j < lamps; j++) {
    const x = ((j + 0.5) / lamps - 0.5) * (span - 0.26)
    if (end) {
      b.tube(x, 2.684, -0.424, 0.019, 0.243, brass, 'metal')
      b.form('pot', x, 2.472, -0.424, 0.312, 0.234, 0.312, '#ac7544', 'brass', 0, Math.PI)
    } else b.tube(x, 2.745, -0.43, 0.149, 0.072, brass, 'brass')
    b.tube(x, end ? 2.353 : 2.704, -0.426, 0.124, 0.026, '#fff4cd', 'glow')
  }
}

function trays(b: Build, theme: Theme, span: number, side: number, end: boolean) {
  const wide = end ? span - 1.79 : span - 1.22
  const n = Math.max(3, Math.floor(wide / (theme === 'flowers' ? 0.75 : 0.617)))
  for (let j = 0; j < n; j++) {
    const i = j + (side === 1 ? 2 : 7) + (end ? 2 : 0),
      x = ((j + 0.5) / n - 0.5) * wide
    const z = end && theme !== 'weekend' ? -0.285 : -0.392 - 0.073 * Math.sin(j * 2.75)
    const h = 0.042 + 0.054 * ((j + side + 3) % 3)
    const d = end ? 0.467 : 0.515
    b.box(x, 1.073 + h * 0.5, z, wide / n - 0.033, h, d, '#bb8453', 'oak')
    b.box(x, 1.077 + h, z, wide / n - 0.025, 0.019, d + 0.004, paper, 'marble')
    b.at(x, z, Math.sin(i * 1.341) * 0.189, () => {
      merchandise(b, theme, 0, 1.087 + h, 0, i)
    })
    if (!end && Math.abs(x) > 0.806 && i % 3 === 1) {
      b.form('box', x, 1.169, -0.076, 0.206, 0.149, 0.019, paper, 'matte', 0, -0.306)
      for (let j = 0; j < 2; j++)
        b.form(
          'box',
          x,
          1.192 - j * 0.04,
          -0.066 + j * 0.012,
          0.128 - j * 0.038,
          0.016,
          0.009,
          '#835433',
          'matte',
          0,
          -0.306,
        )
    }
  }
}
export function kiosk(b: Build, r: Block, index: number, f: number) {
  const w = r.w,
    d = r.d,
    solid = r.type === 'gallery'
  const color = ['#a8573b', '#316f65', '#536ba6', '#a46b3e', '#395972'][(index + f) % 5]
  const label = stallName(f, index, r.type)
  const theme = stallTheme(label)
  const card = placeCard(theme, color)
  const tag = eventPlate(label, shops[theme].subtitle, theme, color)
  const ww = Math.max(w, d),
    dd = Math.min(w, d)
  b.at(0, 0, w < d ? Math.PI / 2 : 0, () => {
    b.shade(0, 0, ww * 1.58, dd * 1.68)
    b.box(0, 0.133, 0, ww - 0.34, 0.264, dd - 0.335, '#6d4b38', 'oak')
    b.box(0, 0.214, 0, ww - 0.22, 0.045, dd - 0.226, '#fff0c4', 'glow')
    b.box(0, 0.589, 0, ww - 0.101, 0.705, dd - 0.098, '#ba895f', 'oak')
    b.box(0, 0.983, 0, ww, 0.18, dd, '#fffcf2', 'marble')
    b.box(0, 0.61, 0, ww - 0.06, 0.64, dd - 0.034, color, 'lacquer')
    b.round(0, 1.74, 0, ww - 2, 2.88, dd - 1.9, solid ? '#d4b48e' : '#dbc39d')
    b.box(0, 2.98, 0, ww - 0.392, 0.42, dd - 0.32, '#593f32')
    b.box(0, 3.42, 0, ww - 0.03, 0.86, dd - 0.031, color, 'lacquer')
    if (solid) {
      b.box(0, 4.412, 0, ww - 0.55, 1.226, dd - 0.575, '#bd9775', 'oak')
      b.box(0, 3.879, 0, ww - 0.1, 0.081, dd - 0.136, brass, 'metal')
      b.box(0, 3.937, 0, ww - 0.23, 0.041, dd - 0.244, '#ffedb9', 'glow')
      for (let j = 0; j < dd * 5 - 3; j++)
        for (const k of [-1, 1])
          b.box(
            k * (ww / 2 - 0.279),
            4.43,
            (j + 0.5) * 0.2 - dd / 2 + 0.3,
            0.095,
            1.09,
            0.064,
            '#8c6347',
            'oak',
          )
    }
    for (const k of [1, -1]) {
      b.box(0, 3.05, k * (dd * 0.5 - 0.022), ww - 0.24, 0.038, 0.053, '#fff6bd', 'glow')
      for (const h of [0.271, 0.941, 3.12, 3.785])
        b.box(0, h, k * (dd * 0.5 - 0.015), ww - 0.26, 0.036, 0.048, '#c79556', 'brass')
      b.box(0, 1.029, k * (dd * 0.5 - 0.012), ww - 0.29, 0.025, 0.043, '#fff4d7', 'glow')
      for (const s of [-1, 1]) {
        const corner = (ww * 0.5 - 0.26) * s
        b.tube(corner, 2.048, k * (dd * 0.5 - 0.215), 0.042, 2.015, brass, 'brass')
        b.form('ball', corner, 1.063, k * (dd * 0.5 - 0.215), 0.145, 0.145, 0.145, brass, 'brass')
      }
      b.panel(0, 3.451, k * (dd * 0.5 - 0.009), Math.min(4, ww - 0.37), 0.71, tag, k === 1 ? 0 : Math.PI)
      b.panel(k * (ww * 0.5 - 0.006), 3.443, 0, Math.min(dd - 0.35, 4.06), 0.721, tag, (k * Math.PI) / 2)

      b.at(0, k * dd * 0.5, k === 1 ? 0 : Math.PI, () => {
        for (let j = 0; j < ww / 0.23 - 2; j++) {
          b.box((j + 0.5) * 0.23 - ww * 0.5 + 0.202, 0.594, -0.013, 0.047, 0.616, 0.043, '#cdaf81', 'oak')
        }
        litShelves(b, theme, ww, solid ? '#a66445' : '#916244', k, false)
        trays(b, theme, ww, k, false)
        b.form('box', 0, 1.222, -0.091, 0.698, 0.276, 0.028, brass, 'brass', 0, -0.239)
        b.panel(0, 1.225, -0.074, 0.673, 0.251, card, 0, -0.239)
        b.box(0, 1.086, -0.076, 0.719, 0.025, 0.108, '#8f6d4b', 'metal')
        b.box(0, 1.444, -0.039, ww - 0.507, 0.736, 0.016, '#b4e6f1', 'glazing')
        b.box(0, 1.809, -0.037, ww - 0.51, 0.023, 0.023, brass, 'brass')
      })
      b.at(k * (ww * 0.5 - 0.01), 0, k * Math.PI * 0.5, () => {
        b.box(0, 0.306, 0, dd - 0.234, 0.036, 0.047, brass, 'metal')
        b.box(0, 0.868, 0, dd - 0.148, 0.027, 0.085, light, 'glow')
        b.box(0, 3.017, 0, dd - 0.139, 0.062, 0.073, light, 'glow')
        for (let j = 0; j < dd / 0.103 - 2; j++)
          b.box((j + 0.5) * 0.103 - dd * 0.5 + 0.11, 0.579, -0.011, 0.044, 0.537, 0.068, '#be8557', 'oak')
        litShelves(b, theme, dd, solid ? '#a56343' : '#946049', k, true)
        trays(b, theme, dd, k, true)
      })
    }
  })
}
