import { SphereGeometry } from 'three'
import { Assembly, milk, bone, carbon, graphite, lens, gilding, pi } from './guideHull'
import { bezel, glow, plume, pos, surface } from './guideForms'

const garnet = '#ae1833',
  gold = '#edb36e',
  honey = '#d48a47',
  maroon = '#6d1429'
const pearlBlue = '#d8e3ef',
  silver = '#a1b7d8'
const blue = '#213fa3',
  azure = '#304fc5',
  cobalt = '#122461'
const snow = '#f6f5ff'
const smooth = (x: number) => {
  const f = Math.min(1, Math.max(0, x))
  return f * f * (3 - 2 * f)
}

// The smoked visor is part of the helmet surface. Its single light trace
// narrows into the ear covers. The cheek and chin share the same shell.
function face(a: Assembly) {
  const hawk = a.suit === 'falcon',
    owl = a.suit === 'alloy'
  const body = hawk ? garnet : owl ? milk : blue
  const jaw = hawk ? gold : owl ? pearlBlue : silver
  const border = hawk ? honey : owl ? '#ccd3e1' : '#657cad'
  const line = hawk
    ? ['#b53908', '#ff9c17', '#fff697']
    : owl
      ? ['#066782', '#1df9ff', '#b6fffd']
      : ['#0866cb', '#11cfff', '#90ffff']
  const glass = hawk ? '#100c14' : '#041125'
  const count = 96
  const wide = owl ? 1.08 : 1
  const rows = Array.from({ length: count + 1 }, (_, i) => {
    const theta = pi * ((2 * i) / count - 1),
      r = Math.abs(theta)
    const s = Math.sin(theta)
    const lift = smooth(r / 1.33)
    const peak = (Math.sqrt(s * s + 0.01) - 0.1) * smooth((1.86 - r) / 0.78)
    const light = 122 + 30 * Math.sin(theta * 0.9) ** 2
    const half = 8.1 * (0.06 + 0.94 * Math.pow(Math.max(0, 1 - (r / 1.113) ** 2), 0.76))
    const mask = (owl ? 67 : 54) + (owl ? 48 : 61) * lift
    const arch = 163 + (owl ? 49 : hawk ? 37 : 29) * peak + 13 * smooth((r - 1.1) / 0.78)
    const rear = smooth((r - 1.38) / 1.08)
    const top = owl ? 6 : 0
    const seam = hawk ? honey : owl ? '#c3cddd' : cobalt
    // Vary the angular extent of the glazing with height. The glass
    // curls into the cheek instead of ending at a vertical cut.
    const edge = (18 * pi) / 48
    const station = (
      y: number,
      w: number,
      d: number,
      o: number,
      color: string | ReturnType<typeof glow>,
      bend = 0,
    ) => {
      const t = theta + Math.sign(theta) * bend * smooth(1 - Math.abs(r - edge) / 0.94)
      const x = w * Math.sin(t) * wide
      const taper = smooth((153 - y) / 140)
      const nose = (hawk ? 9 : 4) * smooth((0.47 - r) / 0.47) * smooth((94 - y) / 58)
      const z = o + d * Math.cos(t) + rear * (19 * taper - 5) + nose
      return { p: pos(x, y + rear * 41 * taper, z), color }
    }
    const lightAt = (u: number, color: string | ReturnType<typeof glow>) => {
      const y = light + u * half,
        k = (y - 132) * 0.001
      return station(y, 115 - 1460 * k * k, 148 - 1800 * k * k, 19, color, 0.14)
    }
    const metal = jaw
    return [
      station(8, 0.01, 0.01, 31, carbon),
      station(10, 32, 54, 39, carbon),
      station(13 + 11 * lift, 42, 78, 49, bone),
      station(17 + 27 * lift, 55 + 12 * lift, 97 + 10 * lift, 41, body),
      station(22 + 47 * lift, 64 + 24 * lift, 109 + 11 * lift, 37, body),
      station(mask - 28 + 19 * lift, 76 + 23 * lift, 119 + 10 * lift, 33, metal, -0.17),
      station(mask - 20 + 14 * lift, 86 + 17 * lift, 127 + 6 * lift, 30, metal, -0.15),
      station(mask - 11 + 7 * lift, 95 + 10 * lift, 133 + 3 * lift, 26, metal, -0.13),
      station(mask - 4 + 2 * lift, 100 + 8 * lift, 137, 24, metal, -0.1),
      station(mask, 103 + 6 * lift, 138, 24, border, -0.085),
      station(mask + 3, 103 + 6 * lift, 137, 24, glass, -0.045),
      station((mask + light) * 0.5 - 3, 111 + 3 * lift, 143, 21, glass, 0.098),
      lightAt(-1.5, glow(line[0])),
      lightAt(-1.17, glow(line[1])),
      lightAt(-0.86, glow(line[2])),
      lightAt(0.86, glow(line[1])),
      lightAt(1.17, glow(line[0])),
      lightAt(1.5, glass),
      station((light + arch) * 0.5 + 4, 114, 147, 19, glass, 0.105),
      station(arch - 3, 112, 143, 20, glass, -0.06),
      station(arch, 113, 143, 22, seam, -0.14),
      station(arch + 4, 115, 144, 21, body, -0.17),
      station(arch + 12, 116, 141, 19, body),
      station(191 + 27 * peak, 111, 132, 14, body),
      station(214 + 15 * peak, 99, 115, 10, body),
      station(233 + top, 80, 91, 7, body),
      station(246 + top, 55, 61, 4, body),
      station(253 + top, 30, 32, 2, body),
      station(256 + top, 0.01, 0.01, 0, body),
    ]
  })
  surface(
    a,
    count,
    rows[0].length - 1,
    (i, j) => rows[i][j].p,
    (i, j) => {
      const t = Math.abs(i + 0.5 - count / 2)
      if (t >= 18 && j >= 5 && j <= 20) {
        if (j === 9) return t > 43 ? glow(line[1]) : gilding(a.suit)
        if (j === 20) return bone
        return body
      }
      if (t >= 17 && j >= 12 && j <= 16) return glass
      return rows[i][j].color
    },
    1,
    true,
  )
}

// Low paired plumes follow the cranium back to the nape. The gold lower
// face is sculpted into the chin so that even in profile the beak is flush.
function falcon(a: Assembly, s: number) {
  plume(
    a,
    s,
    [
      [12, 188, 148, 13, 167, 156, 10],
      [43, 223, 111, 52, 189, 135, 19],
      [73, 241, 40, 90, 182, 92, 27],
      [79, 239, -34, 116, 163, 11, 28],
      [69, 222, -95, 119, 153, -73, 23],
      [46, 184, -130, 89, 128, -120, 21],
      [6, 152, -123, 41, 108, -111, 19],
    ],
    { color: garnet, inner: maroon, edge: gold, back: honey, toe: 20 },
  )
  plume(
    a,
    s,
    [
      [87, 190, 72, 91, 170, 77, 13],
      [111, 199, 39, 114, 160, 21, 19],
      [121, 184, -23, 131, 145, -32, 22],
      [113, 161, -86, 124, 119, -83, 22],
      [69, 119, -107, 79, 85, -107, 13],
    ],
    { color: gold, inner: honey, toe: 19 },
  )
  plume(
    a,
    s,
    [
      [107, 169, 12, 105, 145, 6, 12],
      [116, 177, -38, 116, 132, -39, 18],
      [103, 158, -88, 111, 96, -81, 18],
      [74, 138, -121, 85, 77, -108, 16],
      [36, 100, -125, 50, 71, -112, 14],
      [9, 98, -102, 21, 65, -86, 9],
    ],
    { color: garnet, inner: maroon, edge: honey, back: gold, toe: 20 },
  )
}

function manta(a: Assembly, s: number) {
  // The rolled leading edge rises as it sweeps back. Its end is an
  // ellipsoid several centimetres wide, with no exposed taper.
  plume(
    a,
    s,
    [
      [6, 164, 167, 8, 198, 117, 8],
      [55, 182, 148, 49, 212, 77, 17],
      [100, 195, 105, 74, 197, -42, 24],
      [137, 202, 80, 105, 159, -97, 34],
      [170, 221, 52, 136, 163, -120, 37],
      [193, 251, 12, 159, 186, -103, 36],
      [193, 274, -31, 161, 221, -87, 28],
      [177, 279, -58, 158, 248, -82, 19],
    ],
    {
      color: azure,
      inner: blue,
      edge: glow('#45edff'),
      back: glow('#3dbce8'),
      toe: 22,
      steps: 4,
      spots: [
        [0.43, 18, 1.8],
        [0.5, 18, 1.3],
        [0.54, 17, 2.5],
        [0.61, 17, 1.4],
        [0.61, 16, 2],
        [0.68, 16, 2.3],
        [0.71, 15, 1.3],
        [0.75, 15, 2],
        [0.79, 14, 1.4],
        [0.83, 14, 1.1],
        [0.86, 13, 1.9],
      ],
    },
  )
  plume(
    a,
    s,
    [
      [102, 186, 45, 110, 153, 18, 12],
      [128, 182, -5, 116, 135, -32, 26],
      [145, 182, -56, 111, 113, -88, 32],
      [122, 171, -98, 76, 97, -114, 24],
      [75, 148, -125, 41, 92, -123, 17],
      [16, 132, -114, 17, 96, -103, 13],
    ],
    { color: blue, edge: silver, back: glow('#38ccee'), inner: cobalt, toe: 18 },
  )
}

function owl(a: Assembly, s: number) {
  // A double scallop around the visor suggests the facial disc. The
  // cheek feathers overlap from the centre out, just above the jaw.
  plume(
    a,
    s,
    [
      [7, 190, 155, 7, 164, 162, 10],
      [44, 227, 122, 40, 186, 145, 17],
      [86, 237, 62, 79, 202, 105, 18],
      [121, 215, -6, 107, 184, 47, 19],
      [127, 187, -65, 111, 154, -40, 16],
      [82, 163, -99, 88, 137, -82, 13],
    ],
    { color: snow, inner: pearlBlue, toe: 16 },
  )
  for (let i = 0; i < 3; i++) {
    const k = 30 * i
    plume(
      a,
      s,
      [
        [85, 201 - k, 52, 91, 174 - k, 42, 12],
        [118, 209 - k, 1, 119, 154 - k, 5, 16],
        [113, 193 - k, -62, 114, 136 - k, -62, 18],
        [88, 181 - k, -101, 96, 119 - k, -99, 17],
        [52, 163 - k, -129, 53, 108 - k * 0.87, -124, 17],
        [9, 145 - k, -116, 15, 107 - k * 0.75, -106, 13],
      ],
      { color: milk, edge: snow, inner: pearlBlue, toe: 14 },
    )
  }
  plume(
    a,
    s,
    [
      [102, 90, 71, 98, 102, 72, 12],
      [125, 123, 31, 110, 144, 64, 14],
      [123, 167, 3, 112, 179, 35, 18],
      [103, 200, -28, 95, 207, 21, 15],
    ],
    { color: milk, inner: pearlBlue, heel: 13, toe: 14 },
  )
  // Continuous rounded facial disc. Carve shallow, swept seams into a
  // single cheek surface, keeping both ends tucked into the shell.
  const steps = 60
  const rows = [
    [0, 84, 111, 0],
    [0.06, 97, 128, 2],
    [0.13, 105, 137, 4],
    [0.25, 112, 142, 6],
    [0.53, 119, 145, 6],
    [0.81, 121, 147, 4],
    [0.94, 120, 146, 1],
    [1, 118, 143, 0],
    [1.02, 114, 139, 0],
    [0.95, 101, 126, 0],
  ]
  surface(
    a,
    steps,
    rows.length - 1,
    (i, j) => {
      const u = i / steps
      const [v, w, d, r] = rows[j]
      const t = u * 1.47 + 0.37 * (1 - v) * Math.sin(u * pi)
      const lower = 19 + 57 * smooth(t / 1.48)
      const upper = 67 + 52 * smooth(t / 1.26) + 56 * smooth((t - 0.79) / 0.65)
      const scallop = 1 - Math.cos((2 * pi * i) / 10)
      const crease = Math.sin((pi * i) / 10) ** 2
      const y = lower + (upper - lower) * v - 4.6 * scallop * (1 - v)
      const radius = r * (Math.pow(crease, 0.53) - 0.25) + 6 * Math.sin(t) ** 2
      return pos((w + radius) * Math.sin(t), y, 21 + (d + radius) * Math.cos(t))
    },
    (i, j) => (j === 0 || j === 8 ? pearlBlue : i % 10 === 0 ? '#adb6cc' : i % 10 === 9 ? '#f9f8fe' : milk),
    s,
  )
}

export function animalHelm(a: Assembly) {
  face(a)
  const bird = a.suit === 'falcon'
  // A recessed rear cushion closes the gap above the neck. The narrow
  // continuous line follows the curve of the helmet as it turns.
  a.ball(0, 0.113, -0.06, 0.098, 0.062, 0.064, bone)
  plume(
    a,
    1,
    [
      [-89, 97, -45, -91, 122, -51, 8],
      [-64, 78, -88, -66, 107, -99, 10],
      [-34, 71, -103, -35, 91, -118, 9],
      [0, 66, -104, 0, 86, -121, 10],
      [34, 71, -103, 35, 91, -118, 9],
      [64, 78, -88, 66, 107, -99, 10],
      [89, 97, -45, 91, 122, -51, 8],
    ],
    {
      color: carbon,
      inner: graphite,
      edge: glow(bird ? '#ffaf38' : '#4aeeff'),
      back: gilding(a.suit),
      toe: 10,
    },
  )
  for (const side of [-1, 1]) {
    if (bird) falcon(a, side)
    else if (a.suit === 'manta') manta(a, side)
    else owl(a, side)
    const x = a.suit === 'alloy' ? 130 : 122
    a.ball(side * (x - 28) * 0.001, 0.112, 0, 0.039, 0.064, 0.062, carbon)
    bezel(a, x, 112, 1, 51, graphite, bird ? garnet : bone, glow(bird ? '#ffb92e' : '#4defff'), side)
  }
  if (bird)
    plume(
      a,
      1,
      [
        [-10, 178, 151, 10, 178, 151, 7],
        [-23, 205, 142, 23, 205, 142, 9],
        [-36, 239, 92, 36, 239, 92, 13],
        [-41, 254, 29, 41, 254, 29, 14],
        [-39, 250, -40, 39, 250, -40, 13],
        [-29, 218, -94, 29, 218, -94, 10],
        [-16, 177, -115, 16, 177, -115, 10],
      ],
      { color: gold, inner: gold, edge: honey, back: honey, toe: 12 },
    )
  if (a.suit === 'alloy')
    plume(
      a,
      1,
      [
        [-9, 79, 158, 9, 79, 158, 10],
        [-21, 65, 160, 21, 65, 160, 15],
        [-21, 49, 156, 21, 49, 156, 15],
        [-12, 32, 147, 12, 32, 147, 11],
      ],
      { color: graphite, inner: lens, toe: 11 },
    )
}

// A soft cap stays on the shoulder bearing, independent of arm roll.
// The side hem turns down to cover the bearing. Lift the wing as a unit
// as the arm rises so the forearm need not pass through the feathers.
export function shoulderWing(a: Assembly, s: number) {
  const ray = a.suit === 'manta',
    red = a.suit === 'falcon'
  const top = red ? garnet : ray ? blue : '#e3e5ef'
  const binding = red ? gold : ray ? silver : pearlBlue
  const rows = [
    [-20, 43, bone],
    [-34, 62, bone],
    [-40, 73, bone],
    [-42, 83, binding],
    [-39, 93, binding],
    [-33, 98, top],
    [-21, 101, top],
    [-11, 99, top],
    [18, 102, top],
    [44, 96, top],
    [67, 84, top],
    [83, 61, top],
    [94, 35, top],
    [98, 0.01, top],
  ] as const
  const count = 56
  function at(t: number, j: number) {
    const [h, r] = rows[j]
    const x = Math.sin(t),
      z = Math.cos(t)
    const out = Math.max(x, 0),
      t2 = j / (rows.length - 1)
    const y = h + (33 * z * z - 27 * out ** 3 - 29 * x) * (1 - t2) ** 1.64
    return pos(11 + x * r * (1 + out * (ray ? 0.42 : 0.29)), y, z * r * (ray ? 1.087 : 1))
  }
  surface(
    a,
    count,
    rows.length - 1,
    (i, j) => at((i * 2 * pi) / count, j),
    (_, j) => rows[j][2],
    s,
    true,
  )
  if (ray) {
    // The leading edge of a ray curls from the front of the shoulder
    // toward the cape. A loose constellation follows that same surface.
    plume(
      a,
      s,
      [
        [-26, 30, 90, -23, 75, 46, 14],
        [17, 34, 93, 27, 92, 4, 23],
        [75, 19, 76, 79, 89, -16, 30],
        [121, -14, 53, 115, 65, -34, 34],
        [147, -55, 18, 138, 26, -53, 29],
        [135, -79, -19, 134, -28, -66, 21],
      ],
      { color: blue, inner: cobalt, edge: silver, toe: 24 },
    )
    for (let i = 0; i < 12; i++) {
      const angle = i * 0.097 - 0.095
      const centre = at(angle, 5)
        .lerp(at(angle, 6), [0.12, 0.45, 0.31, 0.13][i % 4])
        .multiplyScalar(0.001)
      a.add(
        new SphereGeometry([0.0025, 0.0015, 0.002, 0.003][i % 4], 8, 5),
        centre.x * s,
        centre.y,
        centre.z,
        '#adf6ff',
        0,
        0,
        0,
        true,
      )
    }
    return
  }
  // Individual coverts wrap around the outside rather than sticking out
  // sideways. The lower layer runs further back than the one above.
  const under = red ? maroon : '#96a4be'
  plume(
    a,
    s,
    [
      [-27, -13, 95, -25, 24, 91, 12],
      [19, -33, 108, 27, 42, 98, 20],
      [70, -55, 90, 70, 38, 86, 23],
      [107, -80, 56, 113, 14, 54, 25],
      [124, -98, 7, 133, -22, 6, 22],
      [118, -105, -32, 128, -52, -37, 18],
    ],
    { color: red ? garnet : '#bfc9dd', edge: red ? gold : pearlBlue, inner: under, toe: 21 },
  )
  plume(
    a,
    s,
    [
      [-28, 14, 95, -12, 52, 80, 12],
      [24, -4, 109, 35, 73, 87, 26],
      [84, -20, 88, 81, 70, 68, 26],
      [132, -38, 49, 119, 52, 28, 27],
      [147, -59, -6, 132, 23, -29, 22],
      [130, -75, -59, 120, -21, -73, 20],
    ],
    { color: red ? gold : '#e5e8f7', inner: red ? honey : under, edge: red ? honey : '#bac6d6', toe: 20 },
  )
  plume(
    a,
    s,
    [
      [-39, 26, 104, -30, 65, 52, 20],
      [10, 31, 135, 16, 93, 23, 31],
      [64, 26, 124, 60, 94, -14, 32],
      [120, -3, 90, 111, 72, -28, 32],
      [154, -25, 29, 137, 50, -49, 25],
      [146, -51, -45, 121, 17, -94, 23],
      [104, -53, -94, 87, -4, -111, 18],
    ],
    { color: top, inner: under, edge: red ? gold : glow('#74f5ff'), back: binding, toe: 19 },
  )
  plume(
    a,
    s,
    [
      [-19, -33, 106, -23, 7, 102, 13],
      [22, -63, 116, 15, 0, 124, 18],
      [59, -81, 96, 52, -23, 116, 18],
      [86, -89, 67, 78, -50, 89, 16],
    ],
    { color: red ? gold : snow, inner: under, toe: 17 },
  )
}
