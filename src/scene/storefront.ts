import type { Place } from '../core/mall'
import type { Finish } from './finishes'
import { Build, paint } from './build'
import { blade, monogram, storeSign, livery, inscription } from './ink'
import { drawing, scripts } from './marks'
import { handset, plant, trainer } from './objects'

const brass = '#c29762'
const strip = '#fff0cd'
const chalk = '#fffaf1'
const ink = '#29262a'
const half = Math.PI * 0.5

/** Shelves and wall finishes follow each bay's local axes, including the
 * angled wings. Window films stop at the two door jambs. */
function treatment(p: Place) {
  const restaurant = p.kind === 'food' || p.kind === 'coffee'
  const cafe = p.kind === 'coffee'
  const book = p.kind === 'book'
  const angular = p.kind === 'sport' || p.kind === 'tech'
  const boutique = p.kind === 'beauty' || p.kind === 'style'
  const theatre = p.kind === 'cinema'
  const precise = /表|晷/.test(p.name)
  const jewels = /金|饰|钻|玉|珠/.test(p.name)
  const pastry = /包|烘焙|酥|蛋糕|甜|糖/.test(p.name)
  const tea = /茶|果|奶/.test(p.name)
  const flower = /花|信箱|芳/.test(p.name)
  const night = theatre || precise || p.kind === 'sport' || p.name.includes('美妆')
  const accent = night ? '#ba9465' : angular ? '#b9ae98' : brass
  const wall: Finish = night ? 'onyx' : cafe || book ? 'travertine' : 'marble'
  const header: Finish = night ? 'onyx' : restaurant || book ? 'oak' : angular ? 'lacquer' : 'marble'
  const tone = night ? '#fbebd9' : angular ? p.color : restaurant || book ? '#b78158' : '#fff6e9'
  const image = restaurant
    ? tea
      ? 8
      : cafe
        ? 0
        : pastry
          ? 9
          : 10
    : p.kind === 'style'
      ? 13
      : p.kind === 'book'
        ? 5
        : p.kind === 'sport'
          ? /户外|山|攀|行/.test(p.name)
            ? 14
            : 4
          : p.kind === 'tech'
            ? 7
            : p.kind === 'gift'
              ? flower
                ? 12
                : 6
              : theatre
                ? 15
                : precise
                  ? 11
                  : jewels
                    ? 3
                    : 1
  const second = [9, 3, 13, 1, 14, 12, 12, 16, 9, 0, 17, 3, 5, 2, 4, 17][image]
  const signSide = (p.name.charCodeAt(0) + p.name.length) % 2 ? -1 : 1
  return {
    restaurant,
    cafe,
    book,
    angular,
    boutique,
    theatre,
    night,
    accent,
    wall,
    header,
    tone,
    image,
    second,
    signSide,
  }
}
type Design = ReturnType<typeof treatment>

function artPrint(id: number, p: Place) {
  return paint(480, 640, (c) => {
    const bg = c.createLinearGradient(0, 0, 390, 640)
    bg.addColorStop(0, id === 16 ? '#273763' : '#562919')
    bg.addColorStop(0.62, id === 16 ? '#605bb9' : p.color)
    bg.addColorStop(1, id === 16 ? '#293483' : '#2b1728')
    c.fillStyle = bg
    c.fillRect(0, 0, 480, 640)
    c.save()
    c.translate(237, 267)
    c.rotate(-0.39)
    for (let i = 0; i < 35; i++) {
      c.strokeStyle = id === 16 ? '#e6dfffaa' : '#ffdda5cc'
      c.lineWidth = 2.1
      c.beginPath()
      c.ellipse(i * 5 - 90, 0, 60 + i * 0.65, 139 + 1.27 * i, i * 0.028, 0, 2 * Math.PI)
      c.stroke()
    }
    c.restore()
    c.fillStyle = p.color
    c.beginPath()
    c.arc(240, 257, 110, 0, Math.PI * 2)
    c.fill()
    monogram(c, p, 240, 257, 190, '#fff8e9', '#fff5be')
    c.fillStyle = '#fffbeb'
    c.font = '600 31px "Segoe UI", sans-serif'
    c.textAlign = 'center'
    c.fillText(p.sign, 240, 547, 402)
    inscription(c, p.name, scripts[drawing(p.name)![0]], 240, 596, 348, 42, '#fff6dc', 0.2)
  })
}

function panelLight(b: Build, w: number, h: number, id: number, gold: string, p: Place, hang = false) {
  if (hang) {
    const top = 1.659 + h / 2
    for (const s of [-1, 1])
      b.tube(s * w * 0.34, top + (3.5 - top) / 2, -0.039, 0.009, 3.5 - top, gold, 'brass')
  }
  b.form('round', 0, 1.659, -0.109, w + 0.142, h + 0.151, 0.21, gold, 'brass')
  b.box(0, 1.659, 0.001, w + 0.081, h + 0.087, 0.041, '#fff5dd', 'glow')
  b.box(0, 1.659, 0.025, w + 0.042, h + 0.042, 0.024, '#402a22')
  if (id < 16) b.picture(0, 1.659, 0.041, w, h, id)
  else b.panel(0, 1.659, 0.041, w, h, artPrint(id, p))
}

// Shallow arch returns. The joints follow the tangent around the reveal,
// with an independent warm strip on the underside of the moulding.
function arch(b: Build, span: number, crown: number, z: number, rise: number, cap: string, t: number) {
  b.form('arch', 0, crown - rise, z, 2 * span + t, rise + 0.037, t, cap, 'brass')
  b.form('fillet', 0, crown - rise, z + 0.004, 2 * span - 0.054, rise - 0.031, 0.055, strip, 'glow')
  for (const side of [-1, 1]) {
    const h = crown - rise
    b.box(side * span, h * 0.5, z, t, h, t, cap, 'brass')
    b.box(side * (span - 0.043), h * 0.5, z, 0.026, h, 0.026, strip, 'glow')
  }
}

function jambs(b: Build, p: Place, d: Design, front: number) {
  if (d.restaurant || d.book || d.boutique) {
    arch(b, 1.52, 3.071, front + 0.116, d.book ? 0.395 : d.boutique ? 0.612 : 0.47, d.accent, 0.084)
  } else {
    for (const side of [-1, 1]) {
      b.box(1.53 * side, 1.57, front + 0.068, 0.117, 3.14, 0.184, d.angular ? ink : brass, 'brass')
      b.box(1.483 * side, 1.57, front + 0.162, 0.028, 3.14, 0.032, d.angular ? '#f2fbff' : strip, 'glow')
    }
    if (p.kind === 'gift') b.form('round', 0, 3.033, front - 0.03, 3.38, 0.177, 0.525, p.color, 'lacquer')
  }
  // Recessed threshold with a flush brass expansion strip.
  b.box(0, 0.067, front - 0.156, 2.935, 0.014, 0.443, '#f2ebe0', 'marble')
  b.box(0, 0.065, front + 0.089, 2.936, 0.013, 0.041, d.accent, 'brass')
}

function crown(b: Build, p: Place, d: Design, w: number, front: number) {
  b.box(0, 3.62, front - 0.106, w - 0.23, 1.108, 0.499, d.tone, d.header)
  b.box(0, 4.164, front - 0.23, w - 0.018, 0.181, 0.921, '#f7f1e4', 'lacquer')
  b.box(0, 4.091, front + 0.168, w - 0.19, 0.042, 0.063, d.accent, 'brass')
  b.box(0, 3.127, front + 0.132, w - 0.21, 0.075, 0.218, d.accent, 'brass')
  b.box(0, 3.074, front + 0.102, w - 0.27, 0.035, 0.132, strip, 'glow')
  b.box(0, 3.029, front - 0.095, w - 0.68, 0.055, 0.455, d.night ? ink : '#fff6e6', 'lacquer')
  // The recognizer sees exactly the calibrated panel. The deeper sign
  // housing and the reflected fascias are outside its quadrilateral.
  b.box(0, 3.641, front + 0.149, 5.48, 1.015, 0.071, d.accent, 'brass')
  const colors = livery(p, drawing(p.name)![0])
  b.box(0, 3.641, front + 0.183, 5.381, 0.99, 0.033, colors.ground, 'lacquer')
  b.panel(0, 3.641, front + 0.205, 5.32, 0.957, storeSign(p)).userData.signRegion = true
  for (const s of [-1, 1]) {
    const tail = w * 0.5 - 3.07
    if (d.theatre) {
      for (let j = 0; j < tail / 0.26 - 1; j++) {
        for (const y of [3.32, 3.92])
          b.form('ball', s * (2.95 + j * 0.26), y, front + 0.189, 0.087, 0.087, 0.084, strip, 'glow')
      }
    } else if (d.angular) {
      for (let i = 0; i < 3; i++)
        b.form(
          'box',
          s * (w * 0.5 - 0.47 - i * 0.238),
          3.622,
          front + 0.151,
          0.092,
          0.737,
          0.025,
          i === 1 ? d.accent : chalk,
          i === 1 ? 'brass' : 'glow',
          0,
          0,
          -0.368 * s,
        )
    } else if (tail > 1.08) {
      const u = s * (2.827 + tail * 0.5)
      for (const i of [-1, 1]) {
        const length = (tail - 0.95) * 0.5
        for (const h of [3.586, 3.637])
          b.box(u + i * (0.385 + length * 0.5), h, front + 0.158, length, 0.013, 0.027, d.accent, 'brass')
      }
      // Abstract medallions are geometric, with no real merchant marks.
      b.form('ring', u, 3.63, front + 0.171, 0.549, 0.549, 0.533, d.accent, 'brass')
      b.form('box', u, 3.63, front + 0.162, 0.225, 0.225, 0.033, p.color, 'lacquer', 0, 0, Math.PI / 4)
      b.form('box', u, 3.63, front + 0.185, 0.091, 0.091, 0.025, strip, 'glow', 0, 0, Math.PI / 4)
    }
  }
}

// A projecting, two-sided light box is visible before a walker can see the
// lettering head-on. Housings, mounting rod and gasket remain above head height.
// The two faces use the same raster but point outwards to avoid mirroring.
function hangingMark(b: Build, p: Place, d: Design, w: number, front: number) {
  const mark = drawing(p.name)!
  const { ink, ground, gold } = livery(p, mark[0])
  const disc = d.restaurant || d.book || d.boutique || mark[0] === 'fete'
  const square = !disc
  const side = d.signSide
  const x = (w / 2 - 0.319) * side
  const y = p.kind === 'food' ? 3.136 : 2.903
  const z = front + (p.kind === 'food' ? 1.068 : 0.863)
  const width = disc ? 0.872 : 0.784
  const support = y + width * 0.5 + 0.144
  const box = blade(p, disc)
  b.form('round', x, support - 0.103, front + 0.285, 0.227, 0.495, 0.15, d.accent, 'brass')
  b.box(x, support, (front + z + 0.76) / 2, 0.076, 0.081, z + 0.159 - front, d.accent, 'brass')
  for (const j of [-1, 1]) {
    b.tube(x, support - 0.121, z + j * 0.176, 0.017, 0.225, ink, 'brass')
    b.form('ball', x, support + 0.009, z + j * 0.176, 0.101, 0.093, 0.101, gold, 'brass')
  }
  const rim = d.angular ? '#5c5353' : brass
  if (square) {
    b.form('round', x, y, z, 0.163, width + 0.115, width + 0.115, rim, 'brass')
    b.form('round', x, y, z, 0.188, width + 0.046, width + 0.046, ink, 'glow')
  } else {
    b.form('tube', x, y, z, width + 0.105, 0.175, width + 0.105, rim, 'brass', 0, 0, half)
    b.form('tube', x, y, z, width + 0.043, 0.191, width + 0.043, ink, 'glow', 0, 0, half)
  }
  for (const j of [-1, 1]) {
    const plate = b.panel(x + j * 0.099, y, z, width, width, box, j * half)
    if (disc) plate.material.alphaTest = 0.45
  }
  // Thin fired decal on the fixed glass. Keep it clear of the display poster.
  const seal = paint(320, 320, (c) => {
    c.fillStyle = ground
    c.beginPath()
    c.arc(160, 160, 151, 0, 2 * Math.PI)
    c.fill()
    c.strokeStyle = gold
    c.lineWidth = 6
    c.stroke()
    monogram(c, p, 160, 160, 268, ink, gold)
  })
  const decal = b.panel(-side * 1.88, 1.394, front + 0.026, 0.409, 0.409, seal)
  decal.material.alphaTest = 0.5
}

function displayItem(b: Build, p: Place, d: Design, x: number, z: number) {
  const base = d.night ? '#423630' : '#fbf5e8'
  b.shade(x, z, 2.05, 1.44, 0.069)
  if (d.book) {
    b.form('round', x, 0.427, z, 1.37, 0.722, 0.76, '#b88859', 'oak')
    b.form('round', x, 0.817, z, 1.42, 0.068, 0.8, '#fffaed', 'marble')
    const jackets = ['#534648', '#5b7779', '#d7b58d', '#ac5341', '#768780']
    for (let i = 0; i < 3; i++) {
      const angle = 0.13 * (i - 1),
        px = x + (i - 1) * 0.44
      for (let j = 0; j < 2 + (i % 2); j++) {
        const py = 0.883 + j * 0.081
        b.box(px, py, z, 0.376, 0.075, 0.414, jackets[(j + i) % 5], 'matte', angle)
        b.box(px, py, z, 0.381, 0.054, 0.418, '#f0dabb', 'matte', angle)
      }
      const py = 1.3 + (i % 2) * 0.081
      b.at(px, z, angle, () => {
        b.form('round', 0, py, 0, 0.357, 0.566, 0.085, jackets[i + 1], 'lacquer', 0, -0.146)
        b.form('box', 0, py + 0.123, 0.029, 0.239, 0.044, 0.014, '#e9ce9d', 'brass', 0, -0.146)
        b.form('ring', 0, py - 0.036, 0.053, 0.159, 0.159, 0.17, '#dbba82', 'brass', 0, -0.146)
      })
    }
    return
  }
  if (p.kind === 'gift') {
    b.tube(x, 0.48, z, 0.568, 0.826, base, 'marble')
    b.tube(x, 0.892, z, 0.587, 0.071, d.accent, 'brass')
    for (const s of [-1, 1]) {
      b.ball(x + s * 0.171, 1.09, z + 0.163, 0.229, 0.242, 0.3, '#bf8658')
      b.ball(x + s * 0.245, 1.331, z, 0.183, 0.295, 0.181, '#bc8658')
      b.ball(x + s * 0.199, 1.783, z, 0.162, 0.169, 0.161, '#a06640')
    }
    b.ball(x, 1.23, z, 0.498, 0.56, 0.49, '#c79058')
    b.ball(x, 1.644, z, 0.595, 0.493, 0.536, '#d39964')
    for (const s of [-1, 1])
      b.form('ball', x + s * 0.073, 1.408, z + 0.199, 0.168, 0.092, 0.076, '#ac433d', 'matte', 0, 0, 0.34 * s)
    b.ball(x, 1.406, z + 0.221, 0.073, 0.071, 0.064, '#efb960')
    b.ball(x, 1.566, z + 0.239, 0.259, 0.15, 0.117, '#fce1b9')
    b.ball(x, 1.608, z + 0.286, 0.08, 0.042, 0.035, '#583421')
    for (const s of [-1, 1]) b.ball(x + s * 0.102, 1.672, z + 0.245, 0.038, 0.038, 0.036, ink)
    return
  }
  for (let i = -1; i < 2; i++) {
    const px = x + i * 0.487,
      height = [0.772, 1.036, 0.612][i + 1]
    b.tube(px, height / 2 + 0.068, z, 0.223, height, base, d.night ? 'onyx' : 'marble')
    b.tube(px, height + 0.07, z, 0.226, 0.043, d.accent, 'brass')
    b.tube(px, height + 0.102, z, 0.215, 0.024, strip, 'glow')
    const y = height + 0.12
    if (d.restaurant) {
      b.tube(px, y + 0.134, z, 0.126, 0.269, i === 1 ? '#9e573c' : i === 0 ? '#e1b784' : '#eadfca', 'lacquer')
      b.tube(px, y + 0.286, z, 0.134, 0.038, d.accent, 'brass')
      b.form('ring', px, y + 0.134, z + 0.128, 0.091, 0.096, 0.08, chalk, 'glow')
      b.tube(px, y + 0.317, z, 0.108, 0.035, '#59372a', 'lacquer')
      b.tube(px, y + 0.328, z, 0.096, 0.018, '#e4c79a', 'lacquer')
    } else if (p.kind === 'tech') {
      handset(b, px, y, z, ['#ffd394', '#c2ceff', '#9aeaff'][i + 1])
    } else if (p.kind === 'sport') {
      trainer(b, px, y, z, 0.25 - i * 0.53, [p.color, '#e97639', '#64859e'][i + 1])
    } else if (p.kind === 'style') {
      b.form(
        'round',
        px,
        y + 0.147,
        z,
        0.358,
        0.272,
        0.185,
        [p.color, '#b58658', '#76574b'][i + 1],
        'lacquer',
      )
      b.form('ring', px, y + 0.277, z, 0.218, 0.196, 0.312, ink, 'metal')
      b.box(px, y + 0.199, z + 0.092, 0.327, 0.097, 0.021, '#503b33', 'lacquer')
      b.box(px, y + 0.153, z + 0.109, 0.062, 0.051, 0.018, brass, 'brass')
    } else if (d.boutique) {
      b.form(
        'round',
        px,
        y + 0.15,
        z,
        0.251,
        0.302,
        0.176,
        i === 0 ? p.color : i === 1 ? '#e7ae8f' : '#eecba2',
        'lacquer',
      )
      b.box(px, y + 0.145, z + 0.092, 0.162, 0.114, 0.005, '#fff5e3', 'marble')
      b.tube(px, y + 0.341, z, 0.053, 0.085, d.accent, 'brass')
      b.tube(px, y + 0.428, z, 0.079, 0.092, '#7f5f42', 'brass')
    } else {
      b.form('ring', px, y + 0.202, z, 0.412, 0.412, 0.51, brass, 'brass')
      b.ball(px, y + 0.217, z, 0.219, 0.219, 0.219, p.color)
    }
  }
}

function sideWalls(b: Build, p: Place, d: Design, w: number, depth: number, side: number) {
  const x = side * (w / 2 - 0.224)
  b.at(x, 0, -side * half, () => {
    for (let i = -2; i <= 2; i++) {
      const width = (depth - 0.53) / 5
      const cx = i * width
      b.box(cx, 1.99, 0.019, width - 0.024, 3.78, 0.047, d.night ? '#ecdfce' : '#fffcf5', d.wall)
      b.box(cx - width * 0.5, 1.975, 0.035, 0.017, 3.761, 0.02, d.accent, 'brass')
    }
    b.box(0, 0.169, 0.051, depth - 0.43, 0.231, 0.061, d.accent, 'brass')
    b.box(0, 0.286, 0.069, depth - 0.48, 0.023, 0.036, strip, 'glow')
    b.box(0, 3.63, 0.079, depth - 0.47, 0.041, 0.125, d.accent, 'brass')
    b.box(0, 3.579, 0.087, depth - 0.49, 0.038, 0.113, strip, 'glow')
    const picture = side === d.signSide ? d.second : 17
    b.at(0.28, 0.218, 0, () => panelLight(b, 1.594, 2.129, picture, d.accent, p))
    for (const i of [-1, 1]) {
      b.box(i * 1.64, 1.916, 0.125, 0.115, 2.13, 0.13, d.accent, 'brass')
      b.form('round', i * 1.64, 1.924, 0.217, 0.085, 1.89, 0.107, '#ffefc8', 'glow')
    }
  })
}

function showcase(b: Build, p: Place, d: Design, w: number, front: number, side: number) {
  const span = w / 2 - 2.12,
    x = side * (1.5 + span / 2),
    metal = d.angular ? '#8c8783' : d.accent
  b.box(x, 1.56, front, span, 3.043, 0.037, '#d7eeef', 'glazing')
  b.box(x, 0.147, front, span, 0.235, 0.277, '#fff7e9', d.wall)
  b.box(x, 0.258, front + 0.14, span, 0.024, 0.049, d.accent, 'brass')
  b.box(x, 0.084, front + 0.115, span, 0.034, 0.047, strip, 'glow')
  const panes = Math.max(1, Math.round(span / 2.33))
  for (let j = 1; j < panes; j++) {
    const cx = side * (1.5 + (span * j) / panes)
    b.box(cx, 1.585, front, 0.036, 2.97, 0.084, metal, 'brass')
    b.box(cx, 1.673, front + 0.044, 0.013, 2.7, 0.012, '#f9e3bd', 'glow')
  }
  const pillar = side * (w / 2 - 0.313)
  b.box(pillar, 2.06, front + 0.021, 0.582, 4.14, 0.363, '#fffaf0', d.wall)
  b.box(pillar, 2.07, front + 0.21, 0.119, 4.06, 0.046, metal, 'brass')
  b.box(pillar - 0.11 * side, 1.88, front + 0.208, 0.038, 3.631, 0.042, strip, 'glow')
  b.box(side * (w / 2 - 0.59), 1.56, front, 0.079, 3.11, 0.31, metal, 'brass')
  const graphic = side === d.signSide
  const posterWidth = Math.min(1.73, span - 0.43)
  const centre = (span / panes) * 0.5
  const first = side * (1.55 + centre)
  if (graphic) {
    const pw = Math.min(posterWidth, span / panes - 0.24)
    b.at(first, front - 0.39, -side * 0.062, () =>
      panelLight(b, pw, Math.min(2.37, pw * 1.383), d.image, metal, p, true),
    )
  } else {
    if (w > 8.5) {
      b.at(first, front - 0.86, 0, () => {
        const r = Math.min(0.988, span * 0.39)
        if (d.angular) {
          for (const i of [-1, 0, 1]) {
            b.form(
              'box',
              i * 0.32,
              1.797,
              -0.44,
              0.192,
              1.796,
              0.079,
              i === 0 ? p.color : ink,
              'lacquer',
              0,
              0,
              -0.369,
            )
            b.form('box', i * 0.32, 1.797, -0.391, 0.028, 1.744, 0.014, '#fff6e3', 'glow', 0, 0, -0.369)
          }
        } else if (d.book) {
          b.form('arch', 0, 1.946, -0.443, r * 1.82, 0.687, 0.073, '#bd8552', 'oak')
          for (const s of [-1, 1]) {
            b.box(s * r * 0.884, 1.087, -0.438, 0.064, 1.73, 0.077, d.accent, 'brass')
            b.tube(s * 0.41, 2.646, -0.418, 0.01, 0.992, '#805a33', 'brass')
            b.form('pot', s * 0.41, 2.061, -0.418, 0.356, 0.179, 0.356, d.accent, 'brass', 0, Math.PI)
            b.form('ball', s * 0.41, 1.99, -0.418, 0.145, 0.145, 0.145, strip, 'glow')
          }
        } else if (d.restaurant) {
          // Suspended slats and the shop's backlit emblem.
          for (let i = -5; i <= 5; i++) {
            const y = 2.293 - 0.033 * Math.abs(i)
            const h = 1.53 + 0.066 * Math.abs(i)
            b.box(i * 0.153, y, -0.479, 0.035, h, 0.039, '#b08050', 'oak')
          }
          b.form('tube', 0, 2.102, -0.405, 0.928, 0.069, 0.928, p.color, 'lacquer', 0, Math.PI / 2)
          b.form('ring', 0, 2.102, -0.36, 0.896, 0.896, 0.837, d.accent, 'brass')
          b.form('ring', 0, 2.102, -0.322, 0.793, 0.793, 0.616, strip, 'glow')
          const emblem = b.panel(0, 2.102, -0.318, 0.748, 0.748, blade(p, true))
          emblem.material.alphaTest = 0.5
        } else if (p.kind === 'gift') {
          for (let j = -1; j < 2; j++) {
            const y = 2.324 + 0.214 * Math.sin(j * 4)
            b.tube(j * 0.517, (y + 3.13) / 2, -0.464, 0.006, 3.13 - y, brass)
            b.form(
              'ball',
              j * 0.517,
              y,
              -0.458,
              0.337,
              0.404,
              0.335,
              [p.color, '#d98666', '#9cbabb'][j + 1],
              'lacquer',
            )
          }
        } else {
          b.form('ring', 0, 1.65, -0.437, 1.901 * r, 1.901 * r, 0.925, d.accent, 'brass')
          b.form('ring', 0, 1.65, -0.464, 1.824 * r, 1.824 * r, 0.605, '#ffeac2', 'glow')
          b.tube(0, 2.815, -0.437, 0.017, 0.786, d.accent, 'brass')
        }
      })
    }
    displayItem(b, p, d, first, front - 0.613)
  }
  if (span > 5.5) {
    const last = side * (w / 2 - 1.56)
    if (!graphic && d.second !== 16)
      b.at(last, front - 0.517, -side * 0.12, () => panelLight(b, 1.486, 2.03, d.second, metal, p, true))
    else plant(b, last, front - 0.91, 1.42, 0.071)
  }
  // Narrow anti-collision decal along the lower edge of each pane.
  b.box(x, 0.406, front + 0.021, span - 0.067, 0.014, 0.006, '#fbefdc', 'glow')
  b.box(x, 0.432, front + 0.021, span - 0.067, 0.005, 0.005, '#efdfcf', 'glow')
}

function ceiling(b: Build, d: Design, w: number, depth: number) {
  const ceilingColor = d.night ? '#51484a' : d.cafe ? '#e5d2ba' : '#f6eee3'
  b.box(0, 4.122, 0, w - 0.21, 0.133, depth - 0.077, ceilingColor)
  b.box(0, 3.983, -depth * 0.45, w - 0.61, 0.109, 0.464, d.accent, 'brass')
  b.box(0, 3.923, -depth * 0.45, w - 0.67, 0.047, 0.177, strip, 'glow')
  if (d.restaurant || d.book) {
    const beams = Math.floor((w - 1.4) / 0.457)
    for (let i = 0; i < beams; i++) {
      const x = (i - (beams - 1) * 0.5) * 0.457
      b.box(x, 3.975, 0, 0.083, 0.174, depth - 0.59, '#aa7146', 'oak')
    }
  }
  for (const sign of [-1, 1]) {
    const z = sign * depth * 0.239
    b.box(0, 3.827, z, w - 1.34, 0.058, 0.109, d.angular ? ink : '#7a5a3d', 'brass')
    const spots = Math.floor((w - 1.34) / 1.571)
    for (let j = 0; j < spots; j++) {
      const u = (j - (spots - 1) / 2) * 1.571
      b.tube(u, 3.725, z, 0.027, 0.169, ink)
      b.form('tube', u, 3.61, z, 0.158, 0.224, 0.158, d.night ? ink : d.accent, 'brass', 0, -0.26 * sign)
      b.form('tube', u, 3.497, z + 0.029 * sign, 0.133, 0.021, 0.133, '#fff1cc', 'glow', 0, -0.26 * sign)
    }
  }
  if (d.boutique || d.book) {
    for (let j = 0; j < 3; j++) {
      const x = 0.62 * (j - 1)
      b.tube(x, 3.537, 0, 0.009, 0.99, d.accent, 'brass')
      b.form('ball', x, 3.058 + (j % 2) * 0.26, 0, 0.302, 0.329, 0.302, strip, 'glow')
      b.form('ring', x, 3.058 + (j % 2) * 0.26, 0, 0.437, 0.437, 0.332, d.accent, 'brass', 0, 0.29 * j)
    }
  }
}

export function storefront(b: Build, p: Place, w: number, depth: number, front: number) {
  const d = treatment(p)
  ceiling(b, d, w, depth)
  crown(b, p, d, w, front)
  hangingMark(b, p, d, w, front)
  jambs(b, p, d, front)
  for (const side of [-1, 1]) {
    sideWalls(b, p, d, w, depth, side)
    showcase(b, p, d, w, front, side)
  }
  // Split fabric awnings leave the entry and its sign unobstructed.
  if (p.kind === 'food') {
    const span = (w - 4.21) / 2
    const count = Math.ceil(span / 0.458)
    for (const s of [-1, 1]) {
      for (let i = 0; i < count; i++) {
        const x = s * (1.637 + (span * (i + 0.5)) / count)
        const color = i % 2 ? p.color : '#ffefdc'
        b.form('box', x, 2.966, front + 0.31, span / count + 0.004, 0.065, 0.713, color, 'matte', 0, 0.244)
        b.form('round', x, 2.817, front + 0.646, span / count, 0.176, 0.069, color)
      }
    }
  }
}
