import { Build, paint, letters } from './build'
import { level, FLOORS, THEMES, floors } from '../core/mall'
import { dimensions, rise, returnFlight } from './ride'

const steel = '#b2b3b2',
  rubber = '#2d2b30',
  alloy = '#888787'
function newel(b: Build, x: number, y: number, z: number, exit: boolean) {
  // The belt turns around a bowed end pane and disappears into the skirt.
  const sign = exit ? -1 : 1
  const center = x + 0.13 * sign
  const height = 0.647
  b.form('tube', center, y + height, z, 0.866, 0.046, 0.855, '#c1dde1', 'glazing', 0, Math.PI / 2)
  b.box(x + 0.155 * sign, y + 0.136, z, 0.76, 0.24, 0.164, alloy, 'brass')
  b.box(x + 0.139 * sign, y + 0.067, z, 0.802, 0.09, 0.189, '#34343a', 'metal')
  b.box(x + 0.32 * sign, y + 0.201, z, 0.207, 0.146, 0.174, rubber)
  b.beam([x - 0.02 * sign, y + 1.093, z], [center + 0.015 * sign, y + 1.093, z], 0.101, rubber, 'metal')
  b.form('ball', x, y + 1.093, z, 0.107, 0.108, 0.108, rubber, 'metal')
  const rotation = exit ? Math.PI : 0
  b.form('return', center, y + height, z, 1, 1, 1, rubber, 'metal', rotation)
  b.form('return', center, y + height, z, 0.879, 0.879, 0.58, steel, 'brass', rotation)
  b.beam([center - 0.06 * sign, y + 0.201, z], [center + 0.083 * sign, y + 0.201, z], 0.105, rubber, 'metal')
}
function landing(b: Build, start: number, floor: number) {
  // Extend the threshold beneath the moving tread for its entire cycle.
  b.box(start + 0.538, 0.019, 0, 1.788, 0.059, 4.642, alloy, 'metal')
  b.box(start + 0.042, 0.059, 0, 0.489, 0.022, 4.397, '#858580', 'metal')
  b.box(start + 0.274, 0.068, 0, 0.047, 0.012, 4.378, '#eab652')
  const grooves = paint(512, 512, (c) => {
    const g = c.createLinearGradient(0, 0, 481, 0)
    for (const [i, color] of ['#5f6264', '#bdbeba', '#828382', '#b2b1aa', '#666a6e'].entries())
      g.addColorStop(i / 4, color)
    c.fillStyle = g
    c.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 512; i += 5) {
      c.fillStyle = '#2d3038a8'
      c.fillRect(i, 0, 2, 512)
      c.fillStyle = '#ffffff72'
      c.fillRect(i + 2, 0, 1, 512)
    }
    for (const h of [5, 129, 254, 382, 504]) {
      c.fillStyle = '#424448'
      c.fillRect(0, h, 512, 3)
      c.fillStyle = '#c1c3be'
      c.fillRect(0, h + 3, 512, 1)
    }
    c.fillStyle = '#e9b34a'
    c.fillRect(2, 11, 508, 14)
  })
  const led = (entry: boolean, down: boolean) =>
    paint(120, 120, (c) => {
      c.fillStyle = '#29282a'
      c.fillRect(0, 0, 120, 120)
      c.lineCap = 'round'
      c.fillStyle = entry ? '#74efbe' : '#ff715b'
      c.beginPath()
      c.arc(60, 60, 48, 0, 2 * Math.PI)
      c.fill()
      c.strokeStyle = '#232322'
      c.lineWidth = 13
      c.beginPath()
      if (entry) {
        if (down) {
          c.translate(120, 120)
          c.rotate(Math.PI)
        }
        c.moveTo(60, 91)
        c.lineTo(60, 30)
        c.moveTo(36, 54)
        c.lineTo(60, 30)
        c.lineTo(84, 54)
      } else {
        c.moveTo(32, 60)
        c.lineTo(88, 60)
      }
      c.stroke()
    })
  for (const k of [-1, 1]) {
    b.box(start + 0.816, 0.026, k * 1.155, 1.195, 0.048, 2.077, '#4b4845', 'metal')
    b.panel(start + 0.816, 0.052, k * 1.155, 2.035, 1.16, grooves, Math.PI / 2, -Math.PI / 2, true)
    b.box(start + 0.688, 0.052, k * 2.232, 1.48, 0.022, 0.077, '#878886', 'brass')
    const z = k * 2.221
    b.form('round', start + 0.409, 0.291, z, 0.455, 0.497, 0.253, '#33343b', 'metal')
    b.box(start + 0.635, 0.307, z, 0.027, 0.31, 0.186, '#2a2829')
    b.panel(start + 0.652, 0.337, z, 0.165, 0.165, led(k === 1 ? floor > 0 : floor < 5, k === 1), Math.PI / 2)
    b.box(start + 0.648, 0.156, z, 0.024, 0.023, 0.176, '#f9ecd5', 'glow')
  }
}

function upperLanding(b: Build, west: boolean) {
  const { start } = dimensions(west)
  const { head, foot, end, half, length } = returnFlight(west)
  const slope = Math.atan2(rise, length)
  const span = Math.hypot(rise, length)
  b.box((head + start) / 2, 0.026, 0, start - head + 0.042, 0.081, 4.518, '#56595e', 'metal')
  for (let i = 0; i < 4; i++)
    b.box(head + 0.062 + i * 0.143, 0.071, 0, 0.126, 0.039, 4.248, '#7e7e7a', 'metal')
  b.box(head + 0.077, 0.094, 0, 0.037, 0.018, 4.246, '#f9ba54')
  // The return pair is open to the atrium. Steel stringers carry the
  // treads to a landing on 4F, clear of the crosswalk's southern rail.
  const dx = (head + foot) / 2,
    y = -rise / 2
  const cladding = (
    depth: number,
    offset: number,
    height: number,
    z: number,
    color: string,
    mat: 'metal' | 'satin' | 'brass' | 'glow',
  ) => b.form('box', dx, y + offset, z, span, height, depth, color, mat, 0, 0, slope)
  cladding(2 * half - 0.028, -0.539, 0.769, 0, '#776f69', 'metal')
  const edge = west ? end : -10.025
  const length4 = foot - edge + 0.11,
    center = (foot + edge) / 2
  b.box(center, -rise - 0.165, 0, length4, 0.388, half * 2 + 0.081, '#ae9d87', 'metal')
  b.box(center, -rise + 0.043, 0, length4, 0.019, half * 2 + 0.063, '#e1cdb2', 'travertine')
  b.box(foot - 0.31, -rise + 0.063, 0, 0.52, 0.029, half * 2 - 0.057, '#838587', 'satin')
  b.box(foot - 0.103, -rise + 0.081, 0, 0.051, 0.016, half * 2 - 0.067, '#efbc55')
  for (const s of [-1, 1]) {
    const z = s * half
    cladding(0.073, -0.45, 0.95, z, '#a4a3a1', 'satin')
    cladding(0.055, -0.18, 0.237, z + s * 0.041, '#e0c6a3', 'metal')
    cladding(0.048, -0.661, 0.061, z + s * 0.04, '#6e5943', 'brass')
    cladding(0.043, -0.723, 0.042, z + s * 0.043, '#fff1c7', 'glow')
    for (let i = 1; i < 8; i++) {
      const u = i / 8
      b.form(
        'box',
        head - length * u,
        -rise * u - 0.44,
        z + s * 0.042,
        0.014,
        0.784,
        0.026,
        '#6f665f',
        'metal',
        0,
        0,
        slope,
      )
    }
    b.box(center, -rise - 0.244, z, length4, 0.06, 0.041, '#fff0c5', 'glow')
    b.box(end + 0.04, -rise + 1.48, z - 0.097 * s, 0.084, 2.96, 0.082, '#b89265', 'brass')
    if (!west) {
      b.box(center, -rise + 0.609, z, length4, 1.115, 0.036, '#c4e0e4', 'glazing')
      b.box(center, -rise + 1.164, z, length4, 0.079, 0.089, '#815533', 'oak')
      for (let j = 0; j < 6; j++)
        b.box(foot - 0.05 - j * 1.49, -rise + 0.599, z, 0.045, 1.097, 0.056, '#a48052', 'brass')
    }
  }
  b.box(end, -rise + 2.755, 0, 0.156, 0.744, 4.477, '#886440', 'brass')
  b.box(end, -rise + 2.383, 0, 0.143, 0.044, 4.318, '#ffeabd', 'glow')
  for (const side of [1, -1])
    b.panel(
      end + 0.082 * side,
      -rise + 2.755,
      0,
      4.38,
      0.686,
      letters(
        side === 1 ? '4F    人气美食' : '上行扶梯   5F',
        side === 1 ? 'FOOD GALLERY' : 'CINEMA  /  ENTERTAINMENT',
        '#624130',
        '#fff5da',
        87,
      ),
      (side * Math.PI) / 2,
    )
  for (const k of [-1, 0, 1]) {
    const z = k * 2.186
    newel(b, start, 0, z, false)
    b.beam([start, 1.093, z], [head, 1.093, z], 0.107, rubber, 'metal')
    b.box((head + start) / 2, 0.57, z, start - head, 0.876, 0.048, '#c9edf3', 'glazing')
    b.box((head + start) / 2, 0.149, z, start - head, 0.184, 0.182, '#a6927a', 'brass')
    b.form(
      'box',
      (head + foot) / 2,
      -rise * 0.5 - 0.062,
      z,
      span,
      0.652,
      0.276,
      '#aba3a1',
      'satin',
      0,
      0,
      slope,
    )
    b.form(
      'box',
      (head + foot) / 2,
      -rise * 0.5 + 0.679,
      z,
      span,
      0.739,
      0.031,
      '#b3d7df',
      'glazing',
      0,
      0,
      slope,
    )
    b.form(
      'box',
      (head + foot) / 2,
      -rise * 0.5 + 0.249,
      z,
      span,
      0.035,
      0.206,
      '#ffe3a9',
      'glow',
      0,
      0,
      slope,
    )
    b.beam([head, 1.093, z], [foot, 1.093 - rise, z], 0.107, rubber, 'metal')
    newel(b, foot, -rise, z, true)
  }
}

// The west truss uses the same local axes as the steps. Positive X points
// towards the entrance, and Z spans the two lanes.
export function waterFooting(b: Build) {
  // The rear edge stays clear of the moving treads, even at the bottom step.
  b.box(4.74, 0.09, 0, 2.72, 0.18, 4.974, '#725646', 'brass')
  b.box(4.74, 0.155, 0, 2.74, 0.031, 5.007, '#ffe5a9', 'glow')
  b.box(4.74, 0.202, 0, 2.76, 0.068, 5.034, '#e9d4b5', 'marble')
  const bed = 3.624
  b.form('round', bed, 0.134, 0, 1.277, 0.25, 5.098, '#7e634b', 'brass')
  b.form('round', bed, 0.229, 0, 1.3, 0.043, 5.126, '#ffecbe', 'glow')
  b.form('round', bed, 0.331, 0, 1.316, 0.16, 5.158, '#dfc39e', 'travertine')
  b.form('round', bed, 0.411, 0, 1.352, 0.065, 5.198, '#f2e2c5', 'marble')
  b.form('round', bed, 0.442, 0, 1.127, 0.049, 4.944, '#5a4933')
  const greens = ['#617f43', '#91a25c', '#576e38', '#729850', '#4f713d']
  for (let i = 0; i < 19; i++) {
    const z = (i - 9) * 0.249
    const a = i * 2.39996
    const w = 0.53 + 0.21 * Math.cos(a) ** 2
    b.form(
      'leaf',
      bed - 0.176 + 0.127 * Math.sin(a),
      0.479,
      z,
      w,
      0.421 + 0.24 * Math.sin(3 * a) ** 2,
      0.572,
      greens[i % 5],
      'matte',
      a,
    )
    if (i % 3 === 1) {
      const y = 0.627 + 0.065 * Math.cos(a * 2)
      b.form(
        'bloom',
        bed - 0.218,
        y,
        z + 0.05,
        0.216,
        0.182,
        0.216,
        i % 2 ? '#ffebcd' : '#ffcbad',
        'matte',
        a,
      )
    }
    b.form(
      'ball',
      bed - 0.411 + 0.038 * Math.cos(a * 4),
      0.477,
      z + 0.095,
      0.181,
      0.104,
      0.14,
      i % 2 ? '#b8a48d' : '#827c72',
      'matte',
      a,
    )
  }
}

export function escalators(b: Build, west: boolean, f: number) {
  const { start, run } = dimensions(west)
  const top = f === 5
  landing(b, start, f)
  if (top) return upperLanding(b, west)
  const upper = start - run
  const middle = start - run / 2,
    angle = Math.atan2(rise, run),
    length = Math.hypot(rise, run)
  if (f <= 1) b.shade(0.2, 0, 13.2, 7.8)
  const inclined = (
    z: number,
    y: number,
    h: number,
    d: number,
    color: string,
    mat: 'glow' | 'metal' | 'brass' | 'glazing' | 'lacquer' | 'satin' | 'oak' | 'matte',
  ) => b.form('box', middle, rise / 2 + y, z, length, h, d, color, mat, 0, 0, -angle)
  inclined(0, -0.54, 0.77, 4.61, '#c3b9a8', 'lacquer')
  b.box(start - 1, 0.085, 0, 2.05, 0.17, 4.67, '#8c989c', 'metal')
  // The two lowest floors have solid basins beneath the flights. Run
  // the timber between the existing metal skirts and outer strips.
  if (f <= 1) {
    const oak = ['#bc9166', '#c49c73', '#c59a6e', '#ad815b']
    inclined(0, -0.994, 0.034, 3.612, '#674733', 'oak')
    for (let i = -14; i <= 14; i++) {
      const lamp = Math.abs(i) === 8
      inclined(
        i * 0.124,
        -1.027,
        0.047,
        lamp ? 0.036 : 0.091,
        lamp ? '#ffe5ba' : oak[(i + 17) % 4],
        lamp ? 'glow' : 'oak',
      )
    }
    for (const side of [-1, 1]) inclined(side * 1.839, -1.003, 0.069, 0.067, '#bd955c', 'brass')
    if (west) waterFooting(b)
  }
  const landingX = (upper - 12.1) / 2
  b.box(landingX, rise - 0.36, 0, 12.1 + upper, 0.71, 5.32, '#e9e2d6', 'marble')
  b.box(landingX, rise - 0.714, 0, 12 + upper, 0.043, 4.84, '#a8886c', 'oak')
  for (const k of [-1, 1]) {
    b.box(landingX, rise - 0.745, k * 1.88, 12 + upper, 0.035, 0.089, '#fff3d1', 'glow')
    const railingEnd = west && (f === 1 || f === 3) ? -6.035 : upper
    const railingX = (railingEnd - 12.1) * 0.5
    b.box(railingX, rise + 0.591, k * 2.57, 12 + railingEnd, 1.18, 0.047, '#86aeba', 'glazing')
    b.box(railingX, rise + 1.2, k * 2.57, 12 + railingEnd, 0.081, 0.091, '#705e40', 'brass')
    for (let j = 0; j < 5; j++)
      b.tube(upper - 1.04 - j * 1.52, rise - 0.756, k * 1.18, 0.093, 0.044, '#fff8df', 'glow')
    // Satin fascia, narrow joints and concealed linear lights follow the
    // slope. The inner handrail is shared by the two opposite belts.
    inclined(k * 2.288, -0.455, 0.973, 0.078, '#989799', 'satin')
    inclined(k * 2.335, -0.125, 0.381, 0.036, '#d3cec6', 'lacquer')
    inclined(k * 2.334, -0.688, 0.085, 0.047, '#595654', 'metal')
    inclined(k * 2.364, -0.676, 0.04, 0.024, '#ffefc6', 'glow')
    inclined(k * 1.968, -1.004, 0.069, 0.067, '#fff2cb', 'glow')
    for (let j = 1; j < 9; j++) {
      const t = j / 9
      b.form(
        'box',
        start - run * t,
        rise * t - 0.412,
        k * 2.341,
        0.012,
        0.648,
        0.026,
        '#726961',
        'metal',
        0,
        0,
        -angle,
      )
      b.form(
        'box',
        start - run * t,
        rise * t - 0.804,
        k * 2.351,
        0.012,
        0.095,
        0.015,
        '#f7eeda',
        'glow',
        0,
        0,
        -angle,
      )
    }
  }
  for (const k of [-1, 0, 1]) {
    const z = k * 2.2
    inclined(z, -0.136, 0.665, k ? 0.233 : 0.377, steel, 'brass')
    inclined(z, 0.676, 0.787, 0.036, '#d7edf1', 'glazing')
    inclined(z, 0.143, 0.087, k ? 0.27 : 0.387, '#64625e', 'metal')
    inclined(z, 0.221, 0.036, k ? 0.255 : 0.398, '#ffefc8', 'glow')
    inclined(z, 0.262, 0.042, 0.093, steel, 'brass')
    inclined(z, 1.027, 0.062, 0.076, steel, 'brass')
    b.beam([start, 1.093, z], [upper, rise + 1.093, z], 0.109, rubber, 'metal')
    for (let j = 1; j < 9; j++) {
      const t = j / 9
      b.box(start - run * t, rise * t + 0.661, z, 0.012, 0.734, 0.043, '#73908f', 'glass')
      b.box(start - run * t, rise * t + 0.316, z, 0.072, 0.142, 0.069, steel, 'brass')
    }
    newel(b, start, 0, z, false)
    newel(b, upper, rise, z, true)
  }
}

// A directory belongs to the physical lift core. Each row uses actual stores
// on that floor, sorted toward the wing where the sign is being read.
export function directory(f: number, east: boolean) {
  return FLOORS.map((i) => {
    const shops = floors[i].filter((p) => p.room).sort((a, b) => (east ? b.x - a.x : a.x - b.x))
    return { level: level(i), theme: THEMES[i], here: i === f, stores: shops.slice(0, 2).map((p) => p.name) }
  })
}

function board(f: number, east: boolean) {
  return paint(896, 1072, (c) => {
    c.fillStyle = '#342f30'
    c.fillRect(0, 0, 896, 1072)
    c.fillStyle = '#ebc78b'
    c.fillRect(39, 42, 7, 93)
    c.font = 'bold 50px "Microsoft YaHei"'
    c.fillStyle = '#fff8ea'
    c.fillText('楼层导览', 77, 85)
    c.font = '22px Arial'
    c.fillText('F L O O R    D I R E C T O R Y', 78, 129)
    c.textAlign = 'right'
    c.font = 'bold 37px "Microsoft YaHei"'
    c.fillStyle = '#e4ba84'
    c.fillText(east ? '东翼   EAST' : '西翼   WEST', 849, 96)
    c.textAlign = 'left'
    for (const [j, row] of directory(f, east).entries()) {
      const y = 193 + 131 * j
      c.fillStyle = row.here ? '#975136' : '#51474a'
      if (row.here) c.fillRect(34, y - 11, 828, 125)
      else c.fillRect(41, y - 17, 813, 2)
      c.fillStyle = row.here ? '#ffedd2' : '#e4bd88'
      c.font = 'bold 63px Arial'
      c.fillText(row.level, 66, y + 74)
      c.fillStyle = '#fff6e7'
      c.font = 'bold 36px "Microsoft YaHei"'
      c.fillText(row.theme, 218, y + 43)
      c.font = '27px "Microsoft YaHei"'
      c.fillStyle = row.here ? '#ffe7d5' : '#cfc2b6'
      c.fillText(row.stores.join('   /   '), 218, y + 91, 569)
      if (row.here) {
        c.font = 'bold 28px "Microsoft YaHei"'
        c.fillText('◉   当前楼层', 637, y + 48)
      }
    }
    c.fillStyle = '#dfbd8f'
    c.fillRect(41, 966, 813, 2)
    c.font = 'bold 28px "Microsoft YaHei"'
    c.fillText('云屿环廊     /     I S L E   A R C', 64, 1027)
  })
}

function liftDisplay(f: number) {
  return paint(384, 128, (c) => {
    c.fillStyle = '#212226'
    c.fillRect(0, 0, 384, 128)
    c.fillStyle = '#fff0c6'
    c.textAlign = 'center'
    c.font = 'bold 83px Arial'
    c.fillText(level(f), 205, 95)
    for (const sign of [-1, 1]) {
      c.fillStyle = '#ffda96'
      c.beginPath()
      c.moveTo(62, 64 + sign * 40)
      c.lineTo(83, 64 + sign * 10)
      c.lineTo(41, 64 + sign * 10)
      c.fill()
    }
    for (let i = 0; i < 6; i++) {
      c.fillStyle = i === f ? '#fff0b6' : '#75654a'
      c.fillRect(320, 99 - i * 15, 28, 7)
    }
  })
}
function callButtons(f: number) {
  return paint(212, 604, (c) => {
    c.fillStyle = '#343130'
    c.fillRect(0, 0, 212, 604)
    c.fillStyle = '#f1c997'
    c.font = 'bold 64px Arial'
    c.textAlign = 'center'
    c.fillText(level(f), 106, 105)
    c.fillStyle = '#847462'
    c.fillRect(29, 138, 154, 3)
    for (const sign of [-1, 1]) {
      const y = 327 + sign * 94
      const enabled = sign < 0 ? f < 5 : f > 0
      c.lineWidth = 7
      c.strokeStyle = enabled ? '#ffeac1' : '#5a524b'
      c.fillStyle = '#4e4c4b'
      c.beginPath()
      c.arc(106, y, 61, 0, Math.PI * 2)
      c.fill()
      c.stroke()
      c.beginPath()
      c.moveTo(79, y - 8 * sign)
      c.lineTo(106, y + 17 * sign)
      c.lineTo(133, y - 8 * sign)
      c.stroke()
    }
    for (let i = 0; i < 5; i++) {
      c.fillStyle = '#c6b795'
      c.fillRect(63 + i * 20, 541, 6, 10)
    }
  })
}
export function elevator(b: Build, f: number, east: boolean) {
  const trim = '#b98e5a',
    light = '#fff4d5',
    dark = '#423938'
  const name = east ? '东翼直梯' : '西翼直梯'
  const guide = board(f, east)
  const display = liftDisplay(f)
  const call = callButtons(f)
  const tag = letters(
    name + '    ' + level(f),
    east ? 'EAST    /    LIFT' : 'WEST    /    LIFT',
    dark,
    light,
    85,
  )
  b.box(0, 4, 0, 7.31, 2.12, 4.799, '#f5eee4', 'marble')
  for (const side of [-1, 1]) b.box(side * 2.9, 1.49, 0, 1.48, 2.98, 4.79, '#f5eee4', 'marble')
  for (const dir of [0, Math.PI])
    b.at(0, 0, dir, () => {
      if (dir === (east ? Math.PI : 0)) {
        for (const k of [-1, 1]) b.box(k * 2.33, 1.42, 2.383, 2.42, 2.84, 0.088, '#e4d3bf', 'travertine')
        b.box(0, 3.8, 2.383, 7.02, 2.03, 0.088, '#e4d3bf', 'travertine')
        b.panel(0, 3.732, 2.46, 3.77, 0.705, tag)
        b.box(0, 3.292, 2.453, 7.1, 0.024, 0.114, light, 'glow')
        return
      }
      b.box(0, 2.399, 2.383, 7.02, 4.78, 0.088, '#e4d3bf', 'travertine')
      for (const y of [0.094, 3.316, 4.117, 4.652]) {
        b.box(0, y, 2.434, 7.03, 0.046, 0.079, trim, 'brass')
      }
      b.box(0, 3.722, 2.417, 7.056, 0.733, 0.077, dark, 'lacquer')
      b.panel(0, 3.732, 2.46, 3.77, 0.705, tag)
      b.box(0, 3.292, 2.453, 7.1, 0.024, 0.114, light, 'glow')
      b.box(0, 4.285, 2.424, 7.12, 0.18, 0.276, '#dbccb8', 'marble')
      b.box(0, 4.177, 2.526, 7.05, 0.064, 0.041, light, 'glow')
      for (const side of [-1, 1]) {
        const x = 1.64 * side
        for (let j = 0; j < 6; j++) {
          b.box((2.932 + j * 0.095) * side, 1.682, 2.456, 0.048, 3.16, 0.06, trim, 'brass')
          b.box((2.234 + j * 0.157) * side, 3.73, 2.464, 0.034, 0.316, 0.018, trim, 'brass')
        }
        b.box(x, 1.422, 2.451, 2.43, 2.838, 0.086, '#615449', 'brass')
        b.box(x, 1.36, 2.485, 2.167, 2.728, 0.043, '#241f20', 'metal')
        for (const j of [-1, 1]) {
          const door = x + 0.532 * j
          b.box(door, 1.368, 2.506, 1.053, 2.677, 0.021, '#a29482', 'satin')
          b.box(door, 0.072, 2.518, 1.05, 0.113, 0.019, '#877761', 'brass')
          b.box(x + 1.179 * j, 1.424, 2.497, 0.035, 2.84, 0.039, light, 'glow')
          b.box(x + 1.109 * j, 1.411, 2.501, 0.073, 2.767, 0.048, '#c3aa88', 'brass')
          b.box(x + 0.028 * j, 1.368, 2.52, 0.009, 2.653, 0.007, '#5f524a', 'metal')
        }
        b.box(x, 0.023, 2.528, 2.48, 0.043, 0.268, '#938878', 'brass')
        for (let i = 0; i < 3; i++) b.box(x, 0.046, 2.496 + 0.051 * i, 2.24, 0.006, 0.013, '#433d39', 'metal')
        b.box(x, 2.781, 2.501, 2.23, 0.094, 0.036, trim, 'brass')
        b.box(x, 3.049, 2.444, 0.817, 0.308, 0.078, trim, 'brass')
        b.panel(x, 3.05, 2.489, 0.759, 0.253, display)
      }
      b.box(0, 1.285, 2.464, 0.291, 0.753, 0.073, trim, 'brass')
      b.panel(0, 1.285, 2.509, 0.25, 0.713, call)
      for (const s of [-1, 1]) {
        b.box(s * 0.132, 2.217, 2.441, 0.036, 0.446, 0.033, trim, 'brass')
        b.form('ring', s * 0.132, 2.537, 2.46, 0.224, 0.224, 0.373, trim, 'brass')
      }
      b.box(0, 1.971, 2.441, 0.486, 0.028, 0.037, trim, 'brass')
    })
  for (const side of [-1, 1]) {
    b.at(3.613 * side, 0, (side * Math.PI) / 2, () => {
      b.box(0, 2.426, 0, 4.477, 4.864, 0.072, '#865f46', 'oak')
      for (let j = -15; j <= 15; j++) b.box(j * 0.139, 2.423, 0.055, 0.064, 4.825, 0.108, '#aa8057', 'oak')
      for (const a of [-1, 1]) b.box(a * 2.113, 2.456, 0.092, 0.047, 4.912, 0.049, light, 'glow')
      b.box(0, 2.017, 0.126, 2.334, 2.776, 0.082, trim, 'brass')
      b.panel(0, 2.017, 0.171, 2.26, 2.702, guide)
      b.box(0, 3.607, 0.105, 2.71, 0.084, 0.133, trim, 'brass')
      b.box(0, 3.566, 0.172, 2.63, 0.035, 0.055, light, 'glow')
    })
  }
}
