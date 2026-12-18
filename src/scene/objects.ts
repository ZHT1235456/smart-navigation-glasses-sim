import { Build } from './build'

const leaves = ['#315d38', '#518449', '#87a857', '#a2bf63', '#648942', '#5b8d47', '#44783b']
const outfits = [
  '#e88a53',
  '#406295',
  '#e6c684',
  '#748993',
  '#c56d59',
  '#488a89',
  '#c496af',
  '#f1dfc5',
  '#6f6767',
  '#4b5b7a',
]
export function plant(b: Build, x: number, z: number, s = 1, base = 0) {
  const y = base + s * 0.46
  b.shade(x, z, s * 1.5, s * 1.5, base + 0.015)
  b.form('pot', x, base + 0.25 * s, z, s * 0.73, s * 0.55, s * 0.73, '#f8f3df')
  b.tube(x, base + 0.52 * s, z, 0.32 * s, 0.025, '#6b5341')
  for (let i = 0; i < 11; i++) {
    const a = i * 2.4,
      r = s * (0.12 + 0.19 * b.random())
    const h = (0.48 + b.random() * 0.47) * s
    b.form(
      'leaf',
      x + Math.sin(a) * r,
      y + h * 0.46,
      z + Math.cos(a) * r,
      0.23 * s,
      h,
      0.34 * s,
      b.choice(leaves),
      'matte',
      a,
      0.46 + r,
    )
  }
}
export function tree(b: Build, x: number, z: number, s = 1, base = 0) {
  const phase = 1.678 * x + 2.839 * z + 23.31 * s
  const hue = Math.sin(phase)
  const wood = hue > 0.16 ? '#967656' : hue < -0.4 ? '#786049' : '#83614b'
  b.shade(x, z, 3.42 * s, 3.56 * s, base + 0.023)
  const rise = 1 + 0.044 * Math.cos(phase * 2.613)
  const point = (angle: number, r: number, h: number) => [
    x + s * (r * Math.cos(angle) + h * 0.058 * Math.sin(phase)),
    base + h * rise * s,
    z + s * (r * Math.sin(angle) + h * 0.047 * Math.cos(phase)),
  ]
  const join = (p: number[], q: number[], width: number) => b.beam(p, q, width * s, wood, 'bark')
  const foot = point(0, 0, -0.104),
    fork = point(phase, 0.063, 1.26),
    mid = point(phase + 0.86, 0.127, 2.018),
    tip = point(phase + 0.41, 0.153, 2.959)
  join(foot, fork, 0.247)
  join(fork, mid, 0.163)
  join(mid, tip, 0.109)
  for (let j = 0; j < 5; j++) {
    const a = phase + 2.4 * j
    join(point(a, 0.308 + 0.095 * Math.sin(a), -0.068), point(phase, 0.011, 0.208 + 0.033 * (j % 3)), 0.113)
  }
  // Vary both the branching rhythm and the space between foliage clusters.
  for (let i = 0; i < 10; i++) {
    const a = i * 2.39996 + phase
    const high = i >= 5
    const from = high ? mid : fork
    const wide = 0.819 + 0.221 * Math.sin(a + phase * 1.65)
    const h = 1.641 + 0.117 * i + 0.067 * hue
    const split = point(a, wide * (0.463 + 0.231 * b.random()), h)
    join(from, split, 0.108 - i * 0.0047)
    for (let j = 0; j < 3; j++) {
      const theta = a + (j - 1) * (0.281 + 0.099 * hue)
      const r = 0.37 + wide * (0.651 + b.random() * 0.512) - i * 0.021
      const pos = point(theta, r, h + 0.369 + 0.313 * b.random() + (j === 1 ? 0.277 : 0))
      join(split, pos, 0.051)
      const size = s * (0.843 + 0.475 * b.random())
      const color = leaves[high ? 1 + Math.floor(b.random() * 5) : b.choice([0, 1, 4, 5, 6])]
      b.form(
        'crown',
        pos[0],
        pos[1],
        pos[2],
        size * (1.19 + 0.141 * hue),
        size * (0.99 + 0.249 * Math.sin(a)),
        1.26 * size,
        color,
        'matte',
        theta,
        0.218 * j,
        0.142 * Math.cos(a),
      )
    }
  }
  b.form(
    'crown',
    tip[0],
    tip[1] + 0.132 * s,
    tip[2],
    1.681 * s,
    1.536 * s,
    1.63 * s,
    hue > 0 ? '#9db865' : '#81a651',
    'matte',
    phase,
  )
}

export function bouquet(b: Build, x: number, y: number, z: number, s: number, index: number) {
  const colors = ['#e58771', '#fcba80', '#fac7c9', '#f3dc98', '#be5978', '#fdf4e5', '#b499c7']
  b.shade(x, z, s * 1.08, s * 1.12, y + 0.004)
  b.form('pot', x, y + 0.223 * s, z, 0.545 * s, 0.45 * s, 0.545 * s, index % 2 ? '#fff6d7' : '#b78561')
  b.tube(x, y + 0.43 * s, z, 0.277 * s, 0.038 * s, '#bd9456', 'metal')
  for (let j = 0; j < 12; j++) {
    const a = 2.4 * j
    const r = 0.4 * Math.sqrt(j / 12),
      h = 1.05 + b.random() * 0.124 - r * 0.57
    const xx = x + s * r * Math.cos(a),
      zz = z + s * r * Math.sin(a)
    b.beam([x, y + s * 0.34, z], [xx, y + s * h, zz], s * 0.018, '#4b6e34')
    if (j % 2)
      b.form('leaf', xx, y + s * 0.72, zz, 0.567 * s, 0.555 * s, 0.54 * s, b.choice(leaves), 'matte', a)
    const side = s * (0.207 + b.random() * 0.155)
    b.form(
      'bloom',
      xx,
      y + s * h,
      zz,
      side,
      side,
      side,
      colors[(index + (j % 3 === 1 ? 1 : 0)) % colors.length],
      'matte',
      a,
      r * 2,
    )
  }
}

export function mannequin(b: Build, x: number, z: number, angle: number, base: number) {
  const finish = '#f0e8d8'
  const coat = b.choice(outfits),
    pants = b.choice(['#343946', '#3f5371', '#515e69', '#b8a088'])
  const s = 0.95 + 0.12 * b.random()
  b.at(x, z, angle, () => {
    b.shade(0, 0, 0.93, 0.72, base)
    for (const side of [-1, 1]) {
      const zOff = side * 0.095
      b.beam([side * 0.103, base + 0.87 * s, 0], [side * 0.106, base + 0.491 * s, zOff * 0.405], 0.174, pants)
      b.beam([side * 0.106, base + 0.499 * s, zOff * 0.405], [side * 0.139, base + 0.113, zOff], 0.144, pants)
      b.round(side * 0.135, base + 0.083, zOff + 0.051, 0.135, 0.13, 0.269, '#f7f4e9')
      b.ball(side * 0.184, base + 1.337 * s, 0, 0.155, 0.163, 0.179, coat)
      b.beam([side * 0.184, base + 1.334 * s, 0], [side * 0.24, base + 1.04 * s, -0.036], 0.136, coat)
      b.beam([side * 0.24, base + 1.042 * s, -0.036], [side * 0.251, base + 0.87 * s, 0.044], 0.109, coat)
      b.ball(side * 0.255, base + 0.807 * s, 0.06, 0.082, 0.167, 0.102, finish)
    }
    b.round(0, base + 0.924 * s, 0, 0.371, 0.241 * s, 0.261, pants)
    b.form('pot', 0, base + 1.171 * s, 0, 0.431, 0.463 * s, 0.279, coat)
    b.ball(0, base + 1.358 * s, 0, 0.492, 0.169 * s, 0.287, coat)
    b.tube(0, base + 1.436 * s, 0, 0.068, 0.153, finish)
    b.tube(0, base + 1.415 * s, 0, 0.108, 0.046, coat)
    b.ball(0, base + 1.605 * s, 0, 0.185, 0.272, 0.215, finish)
    b.ball(0, base + 1.552 * s, 0.044, 0.155, 0.168, 0.156, finish)
  })
}

export function table(b: Build, x: number, z: number) {
  b.shade(x, z, 2.4, 2.1, 0.065)
  b.tube(x, 0.42, z, 0.09, 0.74, '#4b4946')
  b.tube(x, 0.09, z, 0.34, 0.07, '#565350')
  b.tube(x, 0.81, z, 0.65, 0.12, '#c3905d', 'oak')
  b.tube(x, 0.788, z, 0.654, 0.019, '#d0aa6a', 'brass')
  for (const [dx, dz] of [
    [-0.24, 0.24],
    [0.245, -0.13],
  ]) {
    b.shade(x + dx, z + dz, 0.46, 0.48, 0.875)
    b.tube(x + dx, 0.886, z + dz, 0.148, 0.019, '#fff2e3', 'lacquer')
    b.form('pot', x + dx, 0.958, z + dz, 0.182, 0.126, 0.182, '#fffae3', 'lacquer')
    b.tube(x + dx, 1.021, z + dz, 0.081, 0.007, '#763915', 'lacquer')
    b.form('ring', x + dx + 0.093, 0.964, z + dz, 0.104, 0.092, 0.196, '#fff0dc', 'lacquer')
    b.form('ring', x + dx, 1.026, z + dz, 0.111, 0.105, 0.129, '#e5b679', 'matte', 0, Math.PI / 2)
  }
  for (const side of [1, -1]) {
    const u = x + side * 0.93
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) b.box(u + sx * 0.174, 0.26, z + sz * 0.178, 0.047, 0.45, 0.047, '#624932')
    b.form('round', u, 0.51, z, 0.52, 0.095, 0.53, '#9c6a47', 'oak')
    b.round(u, 0.577, z, 0.51, 0.064, 0.527, '#c6855c')
    b.form('round', u + 0.24 * side, 0.754, z, 0.08, 0.52, 0.54, '#9c6a47', 'oak', 0, 0, -side * 0.125)
  }
}

export function handset(b: Build, x: number, y: number, z: number, tint: string, tablet = false) {
  const a = tablet ? -0.35 : -0.184
  const w = tablet ? 0.361 : 0.213,
    h = tablet ? 0.416 : 0.396
  const cy = y + h * 0.5 * Math.cos(a) + 0.026
  b.form('round', x, y + 0.015, z, 0.288, 0.03, 0.26, '#b8a48f', 'metal')
  b.form('round', x, cy, z, w, h, 0.037, '#232333', 'metal', 0, a)
  b.form(
    'screen',
    x,
    cy - 0.02 * Math.sin(a),
    z + 0.02 * Math.cos(a),
    w - 0.026,
    h - 0.033,
    1,
    tint,
    'display',
    0,
    a,
  )
  b.form('box', x, y + 0.109, z - 0.078, 0.104, 0.195, 0.042, '#c3b2a4', 'metal', 0, 0.39)
}

export function trainer(b: Build, x: number, y: number, z: number, angle: number, tone: string) {
  b.at(x, z, angle, () => {
    b.form('round', 0, y + 0.046, 0, 0.421, 0.085, 0.179, '#f4ead8', 'lacquer')
    b.form('round', 0, y + 0.017, 0, 0.395, 0.032, 0.181, '#65544f')
    b.form('ball', -0.019, y + 0.101, 0, 0.359, 0.143, 0.184, tone, 'matte', 0, 0, 0.11)
    b.form('round', 0.093, y + 0.153, 0, 0.177, 0.119, 0.183, tone, 'matte', 0, 0, 0.102)
    b.form('ball', 0.105, y + 0.208, 0, 0.119, 0.028, 0.133, '#383238')
    for (let i = 0; i < 4; i++)
      b.form('box', -0.088 + i * 0.029, y + 0.161 + i * 0.012, 0, 0.013, 0.012, 0.145, '#f7ebda')
    for (const s of [-1, 1])
      b.form('box', 0.002, y + 0.113, s * 0.091, 0.147, 0.018, 0.008, '#fff4cd', 'matte', 0, 0, 0.425)
  })
}
