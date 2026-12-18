import * as T from 'three'
import { Form, mix, tau, type V3 } from './seaForm'
export type Species =
  'whale' | 'shark' | 'ray' | 'turtle' | 'silver' | 'amber' | 'dory' | 'clown' | 'butterfly'
type Rib = [number, number, number, number?]
type Station = [number, number, number, number, number]
const sides = [-1, 1]
// Each rib is a transverse section along the animal. The last component
// offsets the spine. The head can flatten without flattening the tail.
function hull(f: Form, ribs: Rib[], skin: string, n = 18, boxy = false) {
  const curve = (i: number, k: number) => ribs[Math.min(ribs.length - 1, Math.max(0, i))][k] ?? 0
  const at = (t: number, k: number) => {
    const x = t * (ribs.length - 1),
      i = Math.floor(x),
      s = x - i
    const a = curve(i - 1, k),
      b = curve(i, k),
      c = curve(i + 1, k),
      d = curve(i + 2, k)
    return b + 0.5 * s * (c - a + s * (2 * a - 5 * b + 4 * c - d + s * (3 * (b - c) + d - a)))
  }
  f.grid(
    (ribs.length - 1) * (n >= 16 ? 4 : 1),
    n,
    (u, v) => {
      const x = at(u, 0),
        a = v * tau
      const round = (c: number) => Math.sign(c) * Math.pow(Math.abs(c), boxy && x > 0.19 ? 0.72 : 1)
      return [
        x,
        at(u, 3) + Math.max(0.0001, at(u, 1)) * round(Math.cos(a)),
        Math.max(0.0001, at(u, 2)) * round(Math.sin(a)),
      ]
    },
    skin,
    1,
  )
}
// Tapered airfoil sections. Upright fins sweep along y; pectoral fins
// span along z. Thickness falls off toward the trailing edge.
function foil(f: Form, rows: Station[], color: string, lateral = false, zone = 2, n = 8) {
  f.grid(
    rows.length - 1,
    n,
    (u, v) => {
      const [x, y, z, r, h] = rows[Math.round(u * (rows.length - 1))],
        c = Math.cos(v * tau)
      const d = Math.sin(v * tau) * h * (0.85 + 0.23 * c)
      return [x + r * c, y + (lateral ? d : 0), z + (lateral ? 0 : d)]
    },
    color,
    zone,
  )
}
function eye(f: Form, x: number, y: number, z: number, r: number, iris: string, n = 10) {
  for (const side of sides) {
    f.ball(x, y, z * side, r * 1.07, r, 0.53 * r, '#142838', 0, n)
    f.ball(x + 0.057 * r, y + 0.02 * r, (z + 0.34 * r) * side, 0.87 * r, r * 0.84, r * 0.48, iris, 0, n)
    f.ball(x + 0.15 * r, y, (z + 0.685 * r) * side, 0.62 * r, r * 0.61, r * 0.24, '#011221', 0, n)
    if (n > 7)
      f.ball(
        x + r * 0.365,
        y + 0.31 * r,
        (z + 0.87 * r) * side,
        0.19 * r,
        0.17 * r,
        r * 0.085,
        '#efffff',
        0,
        7,
      )
  }
}
function shark(large: boolean) {
  const f = new Form()
  const skin = large ? '#537488' : '#8fa8b1',
    fin = large ? '#465f73' : '#718b9a'
  const ribs: Rib[] = large
    ? [
        [-0.425, 0.006, 0.005, 0.014],
        [-0.389, 0.021, 0.012, 0.003],
        [-0.31, 0.028, 0.023],
        [-0.21, 0.044, 0.037],
        [-0.12, 0.064, 0.054],
        [0, 0.084, 0.074],
        [0.12, 0.094, 0.091],
        [0.23, 0.09, 0.101],
        [0.324, 0.073, 0.096],
        [0.38, 0.058, 0.091],
        [0.421, 0.041, 0.083],
        [0.446, 0.018, 0.069, -0.001],
        [0.451, 0.002, 0.05, -0.003],
      ]
    : [
        [-0.452, 0.004, 0.002, 0.04],
        [-0.409, 0.018, 0.014, 0.015],
        [-0.357, 0.024, 0.016],
        [-0.285, 0.037, 0.03],
        [-0.178, 0.058, 0.047],
        [-0.058, 0.074, 0.061],
        [0.08, 0.077, 0.067],
        [0.197, 0.066, 0.063],
        [0.304, 0.054, 0.055],
        [0.376, 0.038, 0.045, 0.006],
        [0.441, 0.017, 0.024, 0.01],
        [0.483, 0.001, 0.001, 0.013],
      ]
  hull(f, ribs, skin, large ? 32 : 24, large)
  const tailHeight = large ? 0.176 : 0.14
  foil(
    f,
    [
      [-0.39, 0.001, 0, 0.031, 0.014],
      [-0.417, 0.035, 0, 0.036, 0.012],
      [-0.447, 0.082, 0, 0.029, 0.009],
      [-0.49, tailHeight * 0.82, 0, 0.017, 0.004],
      [-0.519, tailHeight, 0, 0.002, 0.001],
    ],
    fin,
  )
  foil(
    f,
    [
      [-0.39, 0, 0, 0.033, 0.015],
      [-0.414, -0.029, 0, 0.027, 0.008],
      [-0.444, -0.075, 0, 0.018, 0.005],
      [-0.48, large ? -0.135 : -0.087, 0, 0.002, 0.001],
    ],
    fin,
  )
  foil(
    f,
    [
      [-0.065, 0.048, 0, 0.082, 0.021],
      [-0.056, 0.086, 0, 0.054, 0.018],
      [-0.066, 0.116, 0, 0.037, 0.012],
      [-0.092, 0.163, 0, 0.016, 0.005],
      [-0.109, 0.18, 0, 0.002, 0.001],
    ],
    fin,
  )
  if (!large)
    foil(
      f,
      [
        [-0.085, 0.152, 0, 0.021, 0.006],
        [-0.109, 0.181, 0, 0.002, 0.001],
      ],
      '#233948',
    )
  foil(
    f,
    [
      [-0.287, 0.02, 0, 0.039, 0.012],
      [-0.287, 0.045, 0, 0.021, 0.006],
      [-0.312, 0.076, 0, 0.002, 0.001],
    ],
    fin,
  )
  for (const s of sides) {
    foil(
      f,
      [
        [0.094, -0.04, 0.033 * s, 0.091, 0.018],
        [0.071, -0.045, 0.092 * s, 0.069, 0.013],
        [0.046, -0.049, 0.136 * s, 0.052, 0.01],
        [-0.019, -0.062, 0.194 * s, 0.032, 0.007],
        [-0.077, -0.057, 0.235 * s, 0.002, 0.001],
      ],
      fin,
      true,
    )
    foil(
      f,
      [
        [-0.172, -0.031, 0.018 * s, 0.044, 0.012],
        [-0.187, -0.045, 0.045 * s, 0.035, 0.007],
        [-0.228, -0.055, 0.076 * s, 0.003, 0.001],
      ],
      fin,
      true,
    )
    const gx = large ? 0.158 : 0.172
    for (let i = 0; i < 5; i++) {
      const offset = gx + i * (large ? 0.018 : 0.0128)
      const column = Array.from({ length: 10 }, (_, k) => {
        const u = k / 9,
          x = offset - 0.007 * Math.sin(u * Math.PI)
        const y = large ? 0.036 - u * 0.084 : 0.025 - u * 0.061
        let r = 1
        while (r + 1 < ribs.length && ribs[r][0] < x) r++
        const [x0, h0, d0] = ribs[r - 1],
          [x1, h1, d1] = ribs[r]
        const h = mix(h0, h1, (x - x0) / (x1 - x0)),
          d = mix(d0, d1, (x - x0) / (x1 - x0))
        const beta = large && x > 0.19 ? 2.77 : 2
        const z = d * (1 - (Math.abs(y) / h) ** beta) ** (1 / beta)
        return [x, y, (z + 0.00045) * s] as V3
      })
      f.tube(column, large ? 0.00235 : 0.00163, large ? 0.00175 : 0.00115, '#293e51')
    }
    f.tube(
      [
        [-0.361, 0.004, 0.017 * s],
        [-0.29, 0.012, 0.026 * s],
        [-0.14, 0.025, 0.05 * s],
        [0.015, 0.033, 0.071 * s],
        [0.13, 0.038, (large ? 0.087 : 0.053) * s],
      ],
      0.0024,
      0.0018,
      fin,
    )
  }
  if (large) {
    // Flat terminal mouth, lower lip and nostrils.
    f.ball(0.432, -0.023, 0, 0.016, 0.016, 0.075, '#d3ddd6', 0, 28)
    f.tube(
      Array.from({ length: 17 }, (_, i) => {
        const a = i / 8 - 1
        return [0.452 - 0.016 * a * a, -0.01 - 0.009 * a * a, 0.079 * a] as V3
      }),
      0.0046,
      0.0046,
      '#132b3a',
      0,
      10,
    )
    for (const s of sides) f.ball(0.442, 0.002, s * 0.074, 0.003, 0.003, 0.007, '#1d3547')
    eye(f, 0.379, 0.008, 0.091, 0.0073, '#acb59c', 12)
  } else {
    for (const s of sides) {
      f.tube(
        [
          [0.377, -0.029, 0.002 * s],
          [0.361, -0.031, 0.024 * s],
          [0.328, -0.029, 0.042 * s],
          [0.317, -0.022, 0.047 * s],
        ],
        0.002,
        0.001,
        '#142837',
      )
      f.ball(0.383, 0.007, 0.045 * s, 0.018, 0.012, 0.006, '#687f83')
    }
    eye(f, 0.384, 0.009, 0.046, 0.0092, '#f7c48d')
  }
  return f.build()
}
function manta() {
  const f = new Form()
  // A continuous ray disc. Width is our unit. Only the outer two thirds
  // fold vertically, with a travelling wave following the leading edge.
  f.grid(
    44,
    30,
    (u, v) => {
      const z = u - 0.5,
        a = Math.abs(z) * 2
      const front = 0.275 - 0.207 * a - 0.074 * Math.sin(Math.PI * a)
      const back = -0.23 + 0.297 * Math.pow(a, 1.31)
      const y =
        0.046 * Math.pow(1 - a, 1.1) * Math.sin(Math.PI * v) * Math.sin(Math.PI * v) +
        0.014 * (0.46 - Math.abs(0.55 - v))
      return [mix(back, front, v), y, z]
    },
    '#24465e',
    1,
    false,
  )
  f.grid(
    44,
    20,
    (u, v) => {
      const z = u - 0.5,
        a = Math.abs(z) * 2
      const front = 0.275 - 0.207 * a - 0.074 * Math.sin(Math.PI * a),
        back = -0.23 + 0.297 * Math.pow(a, 1.31)
      return [
        mix(back, front, v),
        -0.049 * Math.pow(1 - a, 1.2) * Math.sin(Math.PI * v) + 0.014 * (0.46 - Math.abs(0.55 - v)),
        z,
      ]
    },
    '#d7e7e7',
    1,
    false,
  )
  for (const side of sides) {
    foil(
      f,
      [
        [0.19, 0, side * 0.061, 0.057, 0.026],
        [0.244, -0.013, side * 0.084, 0.052, 0.023],
        [0.298, -0.027, 0.088 * side, 0.038, 0.013],
        [0.341, -0.02, 0.062 * side, 0.016, 0.007],
        [0.361, -0.016, 0.056 * side, 0.002, 0.002],
      ],
      '#344e67',
      true,
    )
    f.tube(
      [
        [0.29, -0.029, 0.083 * side],
        [0.329, -0.023, 0.069 * side],
        [0.352, -0.021, 0.055 * side],
      ],
      0.011,
      0.004,
      '#dde2d2',
    )
    for (let j = 0; j < 5; j++) {
      const x = 0.171 - j * 0.026
      f.tube(
        [
          [x, -0.031, 0.03 * side],
          [x + 0.003, -0.033, 0.056 * side],
          [x + 0.012, -0.027, 0.084 * side],
        ],
        0.002,
        0.001,
        '#536b80',
      )
    }
  }
  eye(f, 0.205, -0.003, 0.113, 0.011, '#e3ce81')
  f.tube(
    [
      [0.262, -0.003, -0.051],
      [0.273, -0.004, 0],
      [0.262, -0.003, 0.051],
    ],
    0.006,
    0.006,
    '#11232e',
  )
  f.tube(
    [
      [-0.175, 0.002, 0],
      [-0.26, 0.003, 0.005],
      [-0.388, -0.018, 0.017],
      [-0.57, -0.047, -0.015],
      [-0.712, -0.052, 0.026],
    ],
    0.009,
    0.0005,
    '#203a4f',
  )
  foil(
    f,
    [
      [-0.154, 0.023, 0, 0.039, 0.007],
      [-0.158, 0.042, 0, 0.025, 0.005],
      [-0.181, 0.065, 0, 0.001, 0.001],
    ],
    '#1b354b',
  )
  return f.build()
}
function turtle() {
  const f = new Form()
  f.ball(-0.048, 0.002, 0, 0.349, 0.135, 0.284, '#795e37', 1, 28)
  f.ball(-0.05, -0.043, 0, 0.354, 0.083, 0.285, '#e0cc91', 0, 28)
  const patch = (x: number, z: number, r: number, w: number, tone: string) => {
    const cap = (a: number, b: number) =>
      0.004 + 0.136 * Math.sqrt(Math.max(0.002, 1 - ((a + 0.048) / 0.349) ** 2 - (b / 0.284) ** 2))
    const at = (u: number, v: number): V3 => {
      const n = v * 6,
        i = Math.floor(n),
        a = (i * tau) / 6,
        b = a + tau / 6
      const dx = x + mix(Math.cos(a), Math.cos(b), n - i) * u * r
      const dz = z + mix(Math.sin(a), Math.sin(b), n - i) * u * w
      return [dx, cap(dx, dz) + 0.014 * (1 - u * u), dz]
    }
    f.grid(
      5,
      18,
      at,
      (u, v) => new T.Color(tone).multiplyScalar((1 - u * 0.18) * (1 + 0.12 * Math.sin(v * 19))),
      1,
    )
    const edge = Array.from({ length: 19 }, (_, i) => at(1, i / 18))
    f.tube(edge, 0.004, 0.004, '#dfbf70', 0, 5)
  }
  for (let i = -2; i <= 2; i++) patch(i * 0.128 - 0.045, 0, 0.086, 0.098, i % 2 ? '#988346' : '#876633')
  for (const sign of sides) {
    for (let i = -2; i < 2; i++)
      patch(-0.045 + (i + 0.5) * 0.128, 0.138 * sign, 0.089, 0.092, i % 2 ? '#816130' : '#a27a37')
    for (let i = -2; i <= 2; i++)
      patch(-0.045 + i * 0.095, sign * (0.222 - 0.015 * i * i), 0.064, 0.044, '#927842')
    foil(
      f,
      [
        [0.108, -0.005, 0.124 * sign, 0.109, 0.046],
        [0.169, -0.005, 0.247 * sign, 0.098, 0.039],
        [0.199, 0.001, 0.35 * sign, 0.084, 0.028],
        [0.184, -0.017, 0.468 * sign, 0.067, 0.021],
        [0.132, -0.011, 0.56 * sign, 0.047, 0.016],
        [0.069, -0.02, 0.66 * sign, 0.009, 0.002],
      ],
      '#889451',
      true,
      4,
      12,
    )
    foil(
      f,
      [
        [-0.281, -0.035, 0.084 * sign, 0.081, 0.031],
        [-0.325, -0.048, 0.168 * sign, 0.073, 0.027],
        [-0.376, -0.068, 0.237 * sign, 0.056, 0.014],
        [-0.394, -0.079, 0.261 * sign, 0.009, 0.005],
      ],
      '#7a8747',
      true,
      4,
    )
    for (let i = 0; i < 6; i++) {
      const a = i * 0.04 + 0.317
      f.ball(
        0.16 + 0.03 * Math.sin(i * 0.78),
        0.027 - 0.005 * i,
        a * sign,
        0.019,
        0.004,
        0.015,
        '#435337',
        4,
        6,
      )
    }
  }
  f.ball(0.266, 0.012, 0, 0.15, 0.07, 0.074, '#adab60', 0, 14, 0.12)
  f.ball(0.393, 0.046, 0, 0.11, 0.088, 0.084, '#adb168', 5, 22, 0.08)
  f.ball(0.42, 0.007, 0, 0.093, 0.054, 0.078, '#ead89d', 0, 16)
  f.ball(0.492, 0.034, 0, 0.032, 0.026, 0.044, '#deb77e', 0, 12, -0.23)
  for (const s of sides) {
    f.tube(
      [
        [0.426, 0.001, 0.077 * s],
        [0.48, 0.01, 0.061 * s],
        [0.511, 0.016, 0.021 * s],
      ],
      0.004,
      0.002,
      '#5a5035',
    )
    f.ball(0.493, 0.065, 0.023 * s, 0.008, 0.005, 0.006, '#1a271c')
    f.ball(0.417, 0.067, 0.071 * s, 0.031, 0.03, 0.016, '#efe7bc')
    for (let i = 0; i < 3; i++)
      f.ball(0.33 + i * 0.024, 0.094 + 0.009 * i, 0.048 * s, 0.012, 0.01, 0.013, '#53623c', 0, 7)
  }
  eye(f, 0.431, 0.07, 0.074, 0.023, '#ceb163', 12)
  f.tube(
    [
      [-0.36, -0.025, 0],
      [-0.416, -0.055, 0.014],
      [-0.446, -0.071, 0.019],
    ],
    0.032,
    0.002,
    '#848c51',
  )
  return f.build()
}
function fish(kind: Species) {
  const f = new Form()
  const small = kind === 'silver',
    clown = kind === 'clown',
    dory = kind === 'dory'
  const tropical = clown || dory || kind === 'butterfly'
  const h = small ? 0.092 : clown ? 0.164 : dory ? 0.218 : tropical ? 0.234 : 0.115
  const tint = small
    ? '#b4d7d8'
    : clown
      ? '#ff6d14'
      : dory
        ? '#196fd8'
        : kind === 'butterfly'
          ? '#ffdc3e'
          : '#ffbf39'
  const fin = small ? '#84b6bf' : dory ? '#1d314c' : clown ? '#fd7211' : '#f1ac26'
  const tail = small ? '#9fc8c9' : clown ? '#f47a20' : '#ffdc3b'
  const width = h * (small ? 0.61 : 0.46)
  hull(
    f,
    [
      [-0.336, 0.04, 0.015],
      [-0.258, h * 0.31, width * 0.34],
      [-0.117, h * 0.76, width * 0.77],
      [0.035, h, width],
      [0.18, h * 0.986, width * 0.97],
      [0.296, h * 0.75, width * 0.8],
      [0.395, h * 0.43, width * 0.42],
      [0.466, 0.004, 0.002],
    ],
    tint,
    small ? 7 : tropical ? 16 : 10,
  )
  const t = small ? 0.133 : clown ? 0.144 : dory ? 0.182 : 0.207
  if (tropical) {
    foil(
      f,
      [
        [-0.313, -0.022, 0, 0.048, 0.018],
        [-0.352, 0.004, 0, 0.051, 0.016],
      ],
      tail,
    )
    f.grid(
      6,
      8,
      (u, v) => [
        -0.28 - 0.242 * u + (0.052 + 0.111 * u) * (v - 0.5) ** 2,
        0.032 * (v * 2 - 1) + t * u * (v * 2 - 1) * 0.86,
        0.012 * Math.sin(v * tau * u),
      ],
      tail,
      2,
      false,
    )
    foil(
      f,
      [
        [0.013, h * 0.42, 0, 0.224, 0.021],
        [0.009, h * 0.67, 0, 0.204, 0.016],
        [0.028, h * 0.94, 0, 0.154, 0.012],
        [0.022, h * 1.13, 0, 0.16, 0.009],
        [0.008, h * 1.21, 0, 0.132, 0.006],
        [-0.009, h * 1.25, 0, 0.095, 0.003],
        [-0.014, h * 1.264, 0, 0.043, 0.002],
      ],
      fin,
    )
    foil(
      f,
      [
        [-0.062, -h * 0.43, 0, 0.16, 0.024],
        [-0.058, -h * 0.776, 0, 0.146, 0.016],
        [-0.07, -h * 0.96, 0, 0.121, 0.013],
        [-0.093, -h * 1.066, 0, 0.076, 0.007],
        [-0.128, -h * 1.117, 0, 0.018, 0.002],
      ],
      fin,
    )
    for (const s of sides)
      foil(
        f,
        [
          [0.106, -0.016, width * 0.75 * s, 0.067, 0.02],
          [0.04, -0.055, width * 1.37 * s, 0.061, 0.009],
          [-0.023, -0.109, width * 1.56 * s, 0.009, 0.001],
        ],
        tail,
        true,
      )
    eye(f, 0.313, 0.032, width * 0.739, 0.033, '#efa359', 12)
    for (const s of sides)
      f.tube(
        [
          [0.381, -0.025, width * 0.45 * s],
          [0.448, -0.012, 0.014 * s],
        ],
        0.005,
        0.003,
        '#693b25',
        0,
        4,
      )
  } else {
    for (const s of sides)
      foil(
        f,
        [
          [-0.3, 0, 0, 0.041, 0.016],
          [-0.344, s * t * 0.37, 0, 0.042, 0.01],
          [-0.494, s * t, 0, 0.006, 0.001],
        ],
        tail,
        false,
        2,
        5,
      )
    foil(
      f,
      [
        [-0.012, h * 0.76, 0, 0.094, 0.021],
        [-0.042, h * 1.58, 0, 0.01, 0.004],
      ],
      fin,
      false,
      2,
      5,
    )
    for (const s of sides) {
      f.ball(0.303, 0.016, width * 0.735 * s, 0.022, 0.022, 0.013, '#ebecdc', 0, 6)
      f.ball(0.307, 0.017, (width * 0.735 + 0.008) * s, 0.017, 0.017, 0.009, '#0d2236', 0, 6)
    }
  }
  return f.build()
}
export function sculpt(kind: Species) {
  if (kind === 'shark' || kind === 'whale') return shark(kind === 'whale')
  if (kind === 'ray') return manta()
  if (kind === 'turtle') return turtle()
  return fish(kind)
}
