import { Build, letters, paint } from './build'
import { Random } from '../core/localization'
import { level } from '../core/mall'

const bronze = '#9f7850',
  ivory = '#fff3d0',
  oak = '#9c7153',
  champagne = '#d5b98f',
  ink = '#363742'

// House campaign artwork. Keep the typography entirely outside the artwork
// and alternate panoramic landscapes, paper flowers and the evening skyline.
export function seasonal(f: number, index: number) {
  const id = (f + index) % 4
  const [title, subtitle, top, bottom, sun, near, far] = [
    ['云麓漫游', 'ABOVE THE CLOUDS', '#f6e8cc', '#edbe83', '#e97e37', '#324a61', '#b0adc4'],
    ['花间来信', 'LETTERS IN BLOOM', '#eed3bf', '#be7773', '#f7cd86', '#7b3946', '#a75456'],
    ['向晚时分', 'CITY AT DUSK', '#d7dae7', '#faad83', '#ffdfa0', '#34415f', '#8587ad'],
    ['初晴市集', 'MARKET IN BLOOM', '#ffe4b7', '#dc9854', '#f8df9e', '#694442', '#b75136'],
  ][id]
  return paint(640, 960, (c) => {
    const r = new Random(35528 + index + f * 57)
    const grad = c.createLinearGradient(0, 144, 0, 878)
    grad.addColorStop(0, top)
    grad.addColorStop(1, bottom)
    c.fillStyle = grad
    c.fillRect(0, 0, 640, 960)
    function dot(x: number, y: number, w: number, h: number, color: string, a = 0) {
      c.fillStyle = color
      c.beginPath()
      c.ellipse(x, y, w, h, a, 0, 2 * Math.PI)
      c.fill()
    }
    dot(426, 389, 99, 99, sun)
    for (let i = 0; i < 4; i++) {
      c.strokeStyle = '#fff7d65e'
      c.lineWidth = 1.91
      c.beginPath()
      c.arc(426, 389, 110 + i * 12, 0, 2 * Math.PI)
      c.stroke()
    }
    if (id === 0 || id === 2) {
      const layers = [far, near + '54', near + '9d', near]
      for (let k = 0; k < layers.length; k++) {
        const y = 494 + k * 92
        c.fillStyle = layers[k]
        if (id === 0) {
          c.beginPath()
          c.moveTo(-1, y)
          for (let i = 0; i <= 161; i++) {
            const x = i * 4
            c.lineTo(
              x,
              y +
                56 * Math.sin(x * 0.009 + k * 3.42) +
                28 * Math.cos(x * 0.017 + k) +
                5 * Math.sin(x * 0.09) +
                10 * r.next(),
            )
          }
          c.lineTo(640, 960)
          c.lineTo(0, 960)
          c.fill()
        } else {
          for (let x = -25; x < 645;) {
            const w = 36 + r.next() * 72,
              t = y + 103 * r.next() - 52
            c.fillStyle = layers[k]
            c.fillRect(x, t, w + 0.6, 960 - t)
            if (k < 3 && r.next() > 0.41) c.fillRect(x + 8, t - 23, w * 0.46, 25)
            if (k > 0)
              for (let j = 0; j < 5; j++)
                for (let n = 0; n < 4; n++) {
                  if (r.next() < 0.63) continue
                  c.fillStyle = '#ffdda3ab'
                  c.fillRect(x + 7 + n * 0.207 * w, t + 12 + 14 * j, 0.093 * w, 6)
                }
            x += w
          }
        }
      }
      for (let j = 0; j < 6; j++) {
        const x = 97 + 133 * r.next(),
          y = 313 + r.next() * 109
        c.strokeStyle = near
        c.lineWidth = 2.8
        c.beginPath()
        c.moveTo(x - 13, y)
        c.quadraticCurveTo(x - 2, y - 2, x, y + 5)
        c.quadraticCurveTo(x + 6, y - 3, x + 13, y - 1)
        c.stroke()
      }
    } else {
      for (const [x, y, size, hue] of [
        [147, 445, 106, far],
        [451, 682, 164, '#fef1d6'],
        [67, 766, 125, near],
        [349, 519, 63, sun],
        [621, 377, 85, near],
      ] as const) {
        c.strokeStyle = near
        c.lineWidth = 6
        c.beginPath()
        c.moveTo(x, y)
        c.bezierCurveTo(x + 47, y + 258, x - 104, 765, x + 51, 903)
        c.stroke()
        for (let i = 0; i < 4; i++) {
          const side = i % 2 ? -1 : 1
          dot(x + 44 * side, y + size + i * 61, size * 0.26, size * 0.688, near, side * 0.941)
        }
        for (let j = 0; j < 9; j++) {
          const a = (j * Math.PI * 2) / 9 + size * 0.01
          dot(
            x + 0.594 * size * Math.cos(a),
            y + 0.594 * size * Math.sin(a),
            size * 0.655,
            size * 0.291,
            hue,
            a,
          )
        }
        dot(x, y, 0.326 * size, 0.326 * size, hue === near ? sun : near)
        for (let j = 0; j < 19; j++) {
          const a = j * 0.331
          dot(
            x + 0.215 * size * Math.cos(a),
            y + 0.215 * size * Math.sin(a),
            size * 0.027,
            size * 0.024,
            '#f7d386',
          )
        }
      }
    }
    c.fillStyle = near
    c.fillRect(0, 829, 640, 137)
    for (let j = 0; j < 23000; j++) {
      c.fillStyle = j % 2 ? '#ffffff13' : '#77422314'
      c.fillRect(r.next() * 640, r.next() * 960, 2, 2)
    }
    c.fillStyle = near
    c.font = 'bold 80px "Microsoft YaHei"'
    c.fillText(title, 53, 135)
    c.font = '500 24px Arial'
    c.fillText(subtitle.split('').join(' '), 58, 193, 530)
    c.fillStyle = '#ffedcc'
    c.fillRect(58, 887, 86, 3)
    c.font = 'bold 27px Arial'
    c.fillText('ISLE  ARC', 58, 929)
    c.textAlign = 'right'
    c.font = '28px "Microsoft YaHei"'
    c.fillText(level(f) + '    /    0' + ((index % 9) + 1), 584, 923)
  })
}

function glassBand() {
  return paint(840, 120, (c) => {
    c.fillStyle = '#f4f4f0c9'
    c.fillRect(0, 8, 840, 6)
    c.fillRect(0, 105, 840, 6)
    c.textAlign = 'center'
    c.font = 'bold 53px Arial'
    c.fillStyle = '#faf8efed'
    c.fillText('I S L E   A R C', 420, 78)
    for (const i of [-1, 1])
      for (let j = 0; j < 6; j++) {
        c.beginPath()
        c.arc(420 + i * (211 + j * 35), 61, 6, 0, Math.PI * 2)
        c.fill()
      }
  })
}
function doorMat(b: Build) {
  const tex = paint(768, 356, (c) => {
    c.fillStyle = '#544948'
    c.fillRect(0, 0, 768, 356)
    for (let i = 0; i < 356; i += 4) {
      c.fillStyle = '#75645b'
      c.fillRect(0, i, 768, 1.64)
    }
    c.strokeStyle = '#ad92779e'
    c.lineWidth = 2.34
    c.strokeRect(14, 13, 740, 330)
    for (const k of [0, 1]) {
      c.save()
      c.translate(384, k === 0 ? 75 : 281)
      c.rotate(k * Math.PI)
      c.textAlign = 'center'
      c.fillStyle = '#e9ce9c'
      c.font = 'bold 32px Arial'
      c.fillText('I S L E    A R C', 0, 0)
      c.restore()
    }
  })
  b.box(0, 0.043, 1.265, 4.957, 0.017, 2.332, bronze, 'brass')
  b.panel(0, 0.054, 1.265, 4.916, 2.288, tex, 0, -Math.PI * 0.5, true)
}

// The paired doors stay closed at the perimeter of the simulation. The
// enclosed vestibule gives the basement and upper bridges real depth.
export function southGate(b: Build, w: number, f: number, i: number) {
  const ground = f === 1,
    below = f === 0
  const label = ground ? '南门  EXIT' : below ? '地铁连廊口' : '南侧连廊'
  const background = below ? '#414d68' : ink
  const end = ground ? -1.617 : below ? -6.026 : -3.718,
    span = w - 0.648
  if (!below) b.windowView(span, 4.25, 2.172, end, f, i)
  else b.box(0, 2.26, end, span, 4.61, 0.178, '#cab99e', 'travertine')
  const depth = -end + 0.245
  const cz = end * 0.5
  b.box(0, 0.006, cz, span, 0.058, depth, '#c8b8a6', 'marble')
  b.box(0, 3.839, cz, span, 0.122, depth, '#fff1e0', 'marble')
  for (const side of [-1, 1]) {
    b.box(side * (span / 2 - 0.048), 2.11, cz, 0.134, 4.262, depth, champagne, 'travertine')
    b.box(side * (span / 2 - 0.156), 1.26, cz, 0.033, 2.587, depth - 0.21, oak, 'oak')
    b.box(side * (span / 2 - 0.203), 0.226, cz, 0.075, 0.432, depth - 0.2, bronze, 'brass')
    b.box(side * 0.893, 3.753, cz, 0.132, 0.039, depth, ivory, 'glow')
    b.box(side * (w / 2 - 0.17), 2.38, -0.038, 0.393, 4.765, 0.451, '#f2dbb7', 'marble')
    b.box(side * (w / 2 - 0.343), 2.335, 0.226, 0.118, 4.663, 0.091, bronze, 'brass')
    b.box(side * (w / 2 - 0.449), 2.255, 0.145, 0.054, 4.548, 0.082, ivory, 'glow')
  }
  for (let j = 0; j < (below ? 4 : 2); j++) {
    const z = end + ((j + 0.5) * -end) / (below ? 4 : 2)
    b.box(0, 3.714, z, span - 0.6, 0.052, 0.113, ivory, 'glow')
    b.box(0, 3.657, z - 0.135, span - 0.6, 0.034, 0.089, oak, 'oak')
  }
  if (below) {
    // A recessed concourse with a turnstile line and metro lightbox.
    b.box(0, 1.805, end + 0.133, 8.61, 3.535, 0.164, '#908275', 'oak')
    b.box(0, 1.424, end + 0.223, 6.318, 2.872, 0.075, '#474547')
    b.box(0, 3.025, end + 0.298, 6.486, 0.584, 0.153, background)
    b.panel(0, 3.025, end + 0.38, 3.186, 0.574, letters('轨道交通', 'METRO', background, ivory, 82))
    for (const sign of [-1, 1]) {
      b.box(sign * 2.821, 1.48, end + 0.287, 0.068, 2.862, 0.071, ivory, 'glow')
      b.box(sign * 4.087, 1.682, end + 1.52, 0.472, 3.4, 0.517, '#e1d1b9', 'travertine')
      b.box(sign * 4.087, 1.874, end + 1.791, 0.48, 0.261, 0.04, background)
      b.box(sign * 2.211, 0.049, cz, 0.084, 0.025, depth - 0.56, '#c5a16a', 'brass')
    }
    for (let j = -2; j <= 2; j++) {
      const x = j * 1.17
      b.form('round', x, 0.51, end + 1.328, 0.233, 1.02, 1.347, '#adaba4', 'satin')
      b.box(x, 1.067, end + 1.326, 0.252, 0.141, 1.332, '#4c4952')
      b.box(x, 0.867, end + 2.011, 0.168, 0.129, 0.039, '#222434')
      b.box(x, 0.871, end + 2.039, 0.102, 0.046, 0.032, j === 2 ? '#ef9859' : '#89f2af', 'glow')
      if (j !== 2) b.box(x + 0.582, 0.521, end + 1.042, 0.91, 0.948, 0.147, '#a2b6bd', 'glazing')
    }
  } else {
    for (let j = -3; j <= 3; j++)
      b.box((j * span) / 6.53, 1.924, end + 0.048, 0.052, 3.866, 0.068, '#786b60', 'metal')
    if (!ground)
      for (const side of [-1, 1]) {
        b.box(side * 2.327, 0.579, cz, 0.051, 1.074, depth - 0.225, '#a0c4c7', 'glazing')
        b.box(side * 2.327, 1.148, cz, 0.096, 0.097, depth - 0.178, bronze, 'brass')
        b.box(side * 2.327, 0.092, cz, 0.126, 0.164, depth - 0.134, champagne, 'marble')
      }
  }
  b.box(0, 4.386, 0, w, 1.224, 0.392, '#f6ebd7', 'marble')
  b.box(0, 3.523, 0.043, w - 0.689, 1.093, 0.395, oak, 'oak')
  b.box(0, 3.097, 0.264, w - 0.669, 0.064, 0.052, bronze, 'brass')
  b.box(0, 3.041, 0.262, w - 0.67, 0.018, 0.057, ivory, 'glow')
  b.box(0, 3.552, 0.266, 5.368, 0.932, 0.109, bronze, 'brass')
  b.panel(
    0,
    3.552,
    0.329,
    5.287,
    0.859,
    letters(
      label,
      ground ? 'SOUTH ENTRANCE' : below ? 'METRO LINK' : 'SOUTH GALLERY',
      background,
      '#fffdf2',
      91,
    ),
  )
  for (const side of [-1, 1])
    for (let j = 0; j < 15; j++) {
      b.box(side * (2.83 + 0.176 * j), 3.586, 0.249, 0.053, 0.857, 0.053, '#bf9c70', 'oak')
    }
  b.box(0, 2.923, 0.024, span, 0.164, 0.287, '#4f4541', 'metal')
  b.box(0, 2.848, 0.163, span, 0.051, 0.026, champagne, 'brass')
  b.form('round', 0, 2.911, 0.193, 0.409, 0.089, 0.061, '#312a29')
  b.box(0, 2.918, 0.226, 0.075, 0.022, 0.014, '#9ae3ba', 'glow')
  const band = glassBand()
  const columns = 6,
    pitch = span / columns
  for (let j = 0; j <= columns; j++) {
    const x = pitch * (j - columns * 0.5)
    const join = j === 3
    b.box(x, 1.435, 0.014, join ? 0.054 : 0.108, 2.891, 0.138, '#58483d', 'metal')
    b.box(x, 1.435, 0.086, join ? 0.028 : 0.064, 2.889, 0.026, bronze, 'brass')
    if (j === columns) continue
    const offset = j === 2 || j === 3 ? 0.06 : 0
    b.box(x + pitch * 0.5, 1.424, offset, pitch - 0.058, 2.819, 0.038, '#ecf4fe', 'glazing')
    b.box(x + pitch * 0.5, 0.106, offset + 0.027, pitch - 0.043, 0.191, 0.119, champagne, 'satin')
    const decal = b.panel(x + pitch * 0.5, 1.367, offset + 0.044, pitch - 0.07, 0.257, band)
    decal.material.transparent = true
    decal.material.depthWrite = false
    decal.renderOrder = 3
  }
  for (const side of [-1, 1]) {
    const x = side * 0.211
    for (const y of [0.821, 1.671])
      b.form('rod', x, y, 0.144, 0.042, 0.162, 0.042, bronze, 'brass', 0, Math.PI / 2)
    b.tube(x, 1.249, 0.232, 0.024, 0.981, '#956d40', 'brass')
    b.tube(x, 1.249, 0.232, 0.026, 0.557, oak, 'oak')
  }
  doorMat(b)
}

function symbols() {
  return paint(748, 306, (c) => {
    c.fillStyle = '#584c42'
    c.fillRect(0, 0, 748, 306)
    c.fillStyle = '#fff1cd'
    c.strokeStyle = '#fff1cd'
    c.lineWidth = 14
    c.lineCap = 'round'
    for (const [x, gown] of [
      [171, true],
      [574, false],
    ] as const) {
      c.beginPath()
      c.arc(x, 66, 17, 0, Math.PI * 2)
      c.fill()
      c.beginPath()
      c.moveTo(x - 38, 144)
      c.lineTo(x - 21, 101)
      c.lineTo(x + 21, 101)
      c.lineTo(x + 38, 144)
      c.moveTo(x - 11, 146)
      c.lineTo(x - 11, 190)
      c.moveTo(x + 11, 146)
      c.lineTo(x + 11, 190)
      c.stroke()
      c.beginPath()
      c.moveTo(x - 17, 97)
      c.lineTo(x + 17, 97)
      c.lineTo(x + (gown ? 34 : 18), 160)
      c.lineTo(x - (gown ? 34 : 18), 160)
      c.fill()
      c.font = 'bold 37px "Microsoft YaHei"'
      c.textAlign = 'center'
      c.fillText(gown ? '女 卫' : '男 卫', x, 255)
    }
    c.fillStyle = '#d9b576'
    c.fillRect(373, 45, 2, 204)
    c.font = 'bold 44px Arial'
    c.fillText('WC', 374, 175)
  })
}

export function washroom(b: Build, w: number) {
  const span = Math.min(3.65, w * 0.344)
  const alcove = span * 0.5 + 1.27
  // The neighbouring east shop returns directly against this wall.
  // Set the two closed doors in shallow reveals on the public side.
  b.box(0, 1.706, -0.059, w, 3.423, 0.172, '#684f40', 'oak')
  b.box(0, 3.196, 0.038, w, 0.28, 0.283, '#e8d9c3', 'oak')
  b.box(0, 4.445, -0.084, w, 1.17, 0.438, '#f1e4d1', 'marble')
  for (const k of [-1, 1]) {
    const dw = w / 2 - alcove
    b.box(k * (alcove + dw / 2), 1.608, -0.003, dw + 0.018, 3.22, 0.244, '#d5bb9c', 'travertine')
    const n = Math.floor(dw * 5.87)
    for (let j = 0; j < n; j++)
      b.box(k * (alcove + (dw * (j + 0.5)) / n), 1.605, 0.142, 0.075, 3.199, 0.081, '#af865b', 'oak')
    b.box(k * (alcove + 0.016), 1.596, 0.193, 0.076, 3.158, 0.071, ivory, 'glow')
    const x = k * (alcove - 0.637)
    b.box(x, 1.43, 0.046, 1.188, 2.86, 0.034, '#362d2a', 'matte')
    b.box(x, 1.377, 0.068, 1.061, 2.721, 0.049, '#8e634b', 'oak')
    b.box(x, 0.137, 0.098, 1.034, 0.199, 0.026, '#a38b75', 'satin')
    for (const sign of [-1, 1]) b.box(x + sign * 0.563, 1.435, 0.106, 0.043, 2.865, 0.067, champagne, 'brass')
    b.form('rod', x - k * 0.386, 1.064, 0.134, 0.056, 0.091, 0.056, bronze, 'brass', 0, Math.PI / 2)
    b.beam([x - k * 0.386, 1.066, 0.181], [x - k * 0.179, 1.066, 0.181], 0.028, bronze, 'brass')
    b.box(x, 1.862, 0.104, 0.322, 0.35, 0.024, champagne, 'brass')
    const plate = paint(192, 192, (c) => {
      c.fillStyle = k === -1 ? '#965741' : '#41586a'
      c.fillRect(0, 0, 192, 192)
      c.fillStyle = '#fff4d9'
      c.textAlign = 'center'
      c.font = 'bold 105px "Microsoft YaHei"'
      c.fillText(k === -1 ? '女' : '男', 96, 136)
    })
    b.panel(x, 1.862, 0.119, 0.298, 0.329, plate)
    b.box(x, 2.873, 0.097, 1.234, 0.143, 0.171, '#875f47', 'oak')
    b.box(x, 2.799, 0.155, 0.852, 0.037, 0.04, ivory, 'glow')
    b.box(x, 3.011, 0.079, 1.255, 0.157, 0.162, bronze, 'brass')
    b.box(k * (span / 2 - 0.041), 1.451, 0.153, 0.044, 2.905, 0.06, ivory, 'glow')
  }
  b.box(0, 1.452, 0.035, span, 2.919, 0.195, '#c19e83', 'travertine')
  b.box(0, 0.156, 0.132, span, 0.32, 0.049, bronze, 'brass')
  b.box(0, 2.948, 0.014, span, 0.044, 0.298, ivory, 'glow')
  b.box(0, 1.69, 0.151, 2.186, 0.923, 0.094, bronze, 'brass')
  b.panel(0, 1.69, 0.207, 2.121, 0.872, symbols())
  b.box(0, 3.635, 0.022, w, 1.014, 0.345, '#463e37')
  b.box(0, 3.173, 0.201, w - 0.03, 0.031, 0.026, '#dab780', 'brass')
  b.panel(0, 3.64, 0.206, 5.057, 0.91, letters('卫生间   WC', 'RESTROOMS', '#463e37', '#fff9e1', 86))
}

// The basement has no view of the skyline. A shallow lightbox fits the
// space shared with the returning shop wall. Its mouldings, glass front
// and ribs stay inside the same wall allowance as an upstairs window.
export function mural(b: Build, span: number, index: number) {
  const width = span - 0.46,
    height = 3.628
  const w = Math.min(2048, Math.round((655 * width) / height)),
    h = 656
  const art = paint(w, h, (c) => {
    const r = new Random(index * 223 + 75)
    const style = index % 3
    const palette = [
      ['#d3e1e7', '#fff4d6', '#d1c8b9', '#9ca6a9', '#78858f', '#596875', '#e79159'],
      ['#e6d1bb', '#fff0c8', '#dcb79a', '#c18564', '#a66954', '#784a4a', '#d97443'],
      ['#d4dbce', '#fff4d6', '#c1bd9c', '#8fa499', '#66878b', '#4d6371', '#d48b4a'],
    ][style]
    const horizon = h * 0.63,
      phase = r.next() * Math.PI * 2
    const sky = c.createLinearGradient(0, 0, 0, h)
    sky.addColorStop(0, palette[0])
    sky.addColorStop(0.48, palette[1])
    sky.addColorStop(1, palette[2])
    c.fillStyle = sky
    c.fillRect(0, 0, w, h)
    const sun = w * (0.33 + 0.332 * r.next())
    c.fillStyle = palette[6]
    c.beginPath()
    c.arc(sun, 218, 84, 0, Math.PI * 2)
    c.fill()
    c.strokeStyle = '#fff4cfa8'
    c.lineWidth = 2
    for (const radius of [98, 106]) {
      c.beginPath()
      c.arc(sun, 218, radius, 0, Math.PI * 2)
      c.stroke()
    }
    for (let i = 0; i < 40; i++) {
      const x = r.next() * w,
        y = 132 + r.next() * 207
      const cloud = c.createLinearGradient(x - 100, 0, x + 100, 0)
      cloud.addColorStop(0, '#fff9e000')
      cloud.addColorStop(0.5, '#fffff38e')
      cloud.addColorStop(1, '#ffffee00')
      c.fillStyle = cloud
      c.fillRect(x - 100, y, 200, 2 + r.next() * 6)
    }
    const ridge = (k: number, y: number, amp: number) => {
      c.beginPath()
      c.moveTo(-1, h)
      const a = phase + 2.627 * k
      for (let x = 0; x < w + 5; x += 3) {
        const t = x / 470
        const variation =
          Math.sin(4 * t + a) +
          0.344 * Math.cos(t * 8.7 - a) +
          0.147 * Math.sin(t * 21 + a) +
          0.052 * Math.sin(87 * t)
        c.lineTo(x, y + amp * variation + 2.6 * r.next())
      }
      c.lineTo(w, h)
      const ink = c.createLinearGradient(0, y - amp, 0, y + 1.281 * amp)
      ink.addColorStop(0, palette[2 + k])
      ink.addColorStop(1, k < 3 ? palette[2 + k] + '56' : palette[5])
      c.fillStyle = ink
      c.fill()
      c.lineWidth = k === 3 ? 2.9 : 1.9
      c.strokeStyle = '#ffda94b9'
      c.stroke()
    }
    ridge(0, 294, 62)
    ridge(1, 337, 45)
    ridge(2, 397, 53)
    c.fillStyle = palette[1] + 'c9'
    c.fillRect(0, horizon + 42, w, h * 0.34)
    for (let i = 0; i < 271; i++) {
      const y = horizon + 45 + r.next() * 120
      const x = i % 3 ? r.next() * w : sun + (r.next() - 0.5) * 267
      c.fillStyle = i % 3 ? palette[4] + '4f' : '#f8b6648a'
      c.fillRect(x, y, 7 + r.next() * 94, 0.633 + r.next() * 2.8)
    }
    ridge(3, 577, 36)
    // A flock and near reeds give an eye-height reference for the gallery.
    c.lineWidth = 3.2
    c.lineCap = 'round'
    c.strokeStyle = palette[5]
    for (let j = 0; j < 9; j++) {
      const x = sun + (j - 4) * 54 - 110,
        y = 161 + Math.sin(j * 0.69) * 47 + 39 * r.next(),
        u = 8 + r.next() * 12
      c.beginPath()
      c.moveTo(x - u, y - 0.5 * u)
      c.quadraticCurveTo(x - u * 0.22, y - 0.42 * u, x, y + 0.14 * u)
      c.quadraticCurveTo(x + 0.36 * u, y - 0.46 * u, x + u, y - 0.29 * u)
      c.stroke()
    }
    for (let j = 0; j < 42; j++) {
      const x = (j % 2 ? w * 0.83 : 0) + w * 0.165 * r.next(),
        dir = j % 2 ? -1 : 1
      const y = 352 + r.next() * 260
      c.strokeStyle = palette[5]
      c.fillStyle = palette[5]
      c.lineWidth = 2
      c.beginPath()
      c.moveTo(x, h)
      c.quadraticCurveTo(x - 13 * dir, y + 68, x + dir * 48, y)
      c.stroke()
      for (let k = 0; k < 5; k++) {
        c.beginPath()
        c.ellipse(x + dir * (54 - 6 * k), y + 11 * k, 4, 14, -dir * 0.692, 0, Math.PI * 2)
        c.fill()
      }
    }
    for (let i = 0; i < 14000; i++) {
      c.fillStyle = i % 2 ? '#ffffff13' : '#6c4e3314'
      c.fillRect(w * r.next(), h * r.next(), 1.741, 1.462)
    }
  })
  b.box(0, 2.418, 0.038, span, 4.853, 0.167, '#ceb497', 'travertine')
  b.box(0, 2.391, 0.129, width + 0.16, height + 0.19, 0.074, bronze, 'brass')
  b.box(0, 2.391, 0.17, width + 0.057, height + 0.064, 0.022, '#ffefd3', 'glow')
  b.panel(0, 2.391, 0.185, width, height, art)
  b.box(0, 2.391, 0.201, width, height, 0.019, '#f2f2ee', 'glazing')
  for (const sign of [-1, 1]) {
    const y = 2.39 + sign * (height / 2 + 0.146)
    b.box(0, y, 0.135, width + 0.241, 0.072, 0.19, oak, 'oak')
    b.box(0, y + 0.039 * sign, 0.151, width + 0.218, 0.035, 0.107, ivory, 'glow')
    for (let j = 0; j < 3; j++)
      b.box(0, y + sign * (0.125 + 0.083 * j), 0.124, width + 0.136, 0.028, 0.051, champagne, 'oak')
  }
  const panels = Math.max(3, Math.round(width / 2.16))
  for (let j = 0; j <= panels; j++) {
    const x = width * (j / panels - 0.5)
    b.box(x, 2.389, 0.213, 0.037, height + 0.128, 0.041, bronze, 'brass')
    for (const sign of [-1, 1]) {
      b.form(
        'rod',
        x,
        2.393 + sign * (height / 2 - 0.053),
        0.237,
        0.053,
        0.034,
        0.053,
        champagne,
        'metal',
        0,
        Math.PI * 0.5,
      )
    }
  }
  b.box(0, 0.118, 0.136, span, 0.211, 0.212, '#b09c82', 'brass')
}
