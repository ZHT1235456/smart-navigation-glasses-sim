import { Assembly, graphite, carbon, milk, bone, lens, led, gilding, pi } from './guideHull'
import { cowl, bezel, glow } from './guideForms'

// Continuous rolled bands replace individual projecting breastplates.
// Band heights are given at the flank. The last dimension drops the
// front centre, so adjacent ribbons can follow the same curved seam.
export function breastplate(a: Assembly) {
  const hot = a.suit === 'falcon',
    cold = a.suit === 'manta'
  const metal = hot ? '#eabb83' : cold ? '#afc9ee' : '#cbd6e4'
  const enamel = hot ? '#ad1530' : cold ? '#192f85' : milk
  const depth = hot ? '#641025' : cold ? '#122069' : '#8090ac'
  cowl(
    a,
    [
      [-10, 104, 96, 0, 0, carbon],
      [8, 111, 104, 1, 5, graphite],
      [40, 118, 111, 3, 27, graphite],
      [54, 122, 114, 3, 27, carbon],
      [58, 119, 111, 3, 27, graphite],
      [63, 124, 115, 3, 28, cold ? depth : graphite],
      [88, 130, 122, 4, 30, carbon],
      [93, 126, 119, 4, 30, graphite],
      [101, 133, 124, 4, 33, depth],
      [137, 146, 132, 7, 43, bone],
      [142, 144, 129, 7, 44, carbon],
      [152, 156, 135, 9, 47, depth],
      [163, 162, 138, 8, 51, enamel],
      [181, 176, 146, 10, 66, enamel],
      [206, 187, 149, 11, 72, metal],
      [228, 196, 151, 13, 70, metal],
      [231, 197, 150, 13, 74, depth],
      [235, 195, 148, 13, 74, graphite],
      [242, 199, 150, 14, 74, enamel],
      [269, 203, 153, 16, 80, enamel],
      [280, 205, 153, 17, 74, depth],
      [284, 205, 152, 17, 74, carbon],
      [287, 205, 152, 17, 74, hot ? metal : glow('#69efff')],
      [291, 204, 153, 17, 74, enamel],
      [302, 203, 154, 16, 78, enamel],
      [319, 198, 152, 15, 64, metal],
      [323, 192, 151, 14, 60, depth],
      [326, 187, 148, 13, 59, graphite],
      [335, 178, 143, 12, 56, enamel],
      [347, 158, 133, 10, 47, enamel],
      [359, 130, 119, 8, 37, metal],
      [366, 116, 108, 5, 34, depth],
      [369, 101, 96, 4, 30, graphite],
      [375, 84, 79, 2, 16, bone],
      [378, 76, 74, 1, 4, carbon],
      [378, 61, 61, 0, 0, carbon],
    ],
    72,
  )

  // Three navigation badges share a domed lens with a rolled surround.
  a.ball(0, 0.222, 0.16, 0.087, 0.09, 0.041, depth)
  bezel(a, 0, 222, 186, 79, graphite, metal, hot ? '#b3591b' : cold ? '#3252af' : '#2d768f')
  a.disk(0, 0.222, 0.203, 0.051, 0.008, hot ? '#ab3b0f' : lens, 'z')
  if (hot) {
    a.disk(0, 0.222, 0.207, 0.049, 0.004, '#ed720e', 'z', true)
    for (let j = 0; j < 18; j++) {
      const point = (t: number, r: number): [number, number, number] => [
        r * Math.cos(t),
        222 + r * Math.sin(t),
        210,
      ]
      const t = (j * pi) / 9
      a.light(1, j % 2 ? '#ffa91c' : '#ffd247', [point(t, 48), point(t - 0.112, 22), point(t + 0.112, 22)])
    }
    a.ball(0, 0.222, 0.211, 0.022, 0.022, 0.004, '#fff17c', true)
  } else if (cold) {
    for (let j = 0; j < 4; j++) {
      const point = (u: number, v: number): [number, number, number] => [
        u * (j === 3 ? 27 : 43),
        235 - 14 * j + Math.sin(0.68 - u * 4.2) * (j === 0 ? 10 : 4) + v * (1 - u * u * 0.93),
        209,
      ]
      const w = j === 0 ? 8 : 1.4
      for (let i = -16; i < 16; i++) {
        a.light(1, j === 0 ? '#44fffa' : '#129de1', [
          point(i / 16, w),
          point(i / 16, -w),
          point((i + 1) / 16, -w),
          point((i + 1) / 16, w),
        ])
      }
    }
    a.ball(-0.019, 0.239, 0.209, 0.003, 0.003, 0.002, '#d7fcff', true)
  } else
    for (const s of [-1, 1]) {
      a.light(s, led, [
        [0, 264, 209],
        [38, 211, 209],
        [19, 219, 209],
        [0, 242, 209],
      ])
      a.light(s, '#c1ffff', [
        [0, 230, 209],
        [15, 210, 209],
        [0, 191, 209],
      ])
    }
}

export function belt(a: Assembly) {
  const metal = gilding(a.suit)
  cowl(a, [
    [-47, 95, 83, 0, 0, carbon],
    [-34, 135, 104, 0, 5, graphite],
    [-21, 156, 112, 0, 6, graphite],
    [7, 166, 117, 0, 16, bone],
    [32, 163, 122, 0, 27, milk],
    [55, 154, 123, 1, 34, milk],
    [64, 149, 123, 2, 32, metal],
    [77, 140, 121, 2, 34, metal],
    [81, 132, 116, 0, 33, carbon],
    [94, 121, 112, 0, 36, carbon],
    [121, 115, 117, 0, 33, bone],
    [147, 118, 121, 0, 37, milk],
    [157, 117, 122, 0, 37, metal],
    [162, 116, 120, 0, 36, carbon],
    [172, 108, 99, 0, 32, graphite],
    [205, 103, 94, 0, 20, carbon],
  ])
  bezel(a, 0, 33, 126, 51, graphite, metal, metal)
  for (const s of [-1, 1])
    a.light(s, led, [
      [0, 56, 139],
      [22, 23, 139],
      [9, 29, 139],
      [0, 42, 139],
    ])
}

// Tuck the soft ends of the cuff toward the wrist and elbow bearings.
export function gauntlet(a: Assembly) {
  const gold = gilding(a.suit)
  const light = a.suit === 'falcon' ? '#ffe070' : '#40f7ff'
  cowl(
    a,
    [
      [-245, 17, 18, 0, 0, graphite],
      [-247, 26, 27, 0, 0, graphite],
      [-244, 34, 35, 0, 0, graphite],
      [-239, 38, 39, 0, 0, graphite],
      [-229, 40, 42, 0, 0, graphite],
      [-224, 45, 45, 0, 0, gold],
      [-215, 46, 46, 0, 0, bone],
      [-204, 48, 49, 0, 5, milk],
      [-177, 54, 56, 0, 16, milk],
      [-160, 57, 59, 0, 25, gold],
      [-149, 59, 60, 0, 26, bone],
      [-145, 60, 61, 0, 26, milk],
      [-114, 65, 66, 0, 29, milk],
      [-109, 66, 67, 0, 29, graphite],
      [-106, 64, 65, 0, 29, glow(light)],
      [-102, 66, 67, 0, 29, milk],
      [-76, 66, 68, 0, 28, milk],
      [-65, 63, 66, 0, 23, gold],
      [-56, 58, 60, 0, 19, bone],
      [-47, 50, 52, 0, 12, graphite],
      [-40, 33, 34, 0, 0, graphite],
    ],
    32,
  )
}

export function cuisse(a: Assembly, s: number) {
  // Long tapered armour follows the lateral thigh and the calf; the
  // narrow gold edge stops before each bearing so the knee can flex.
  const metal = gilding(a.suit)
  a.plate(
    s,
    graphite,
    [
      [65, -93, 46],
      [76, -90, -24],
      [60, -176, -76],
      [44, -279, -12],
      [59, -246, 44],
    ],
    3,
    2,
    0,
  )
  a.plate(
    s,
    milk,
    [
      [74, -102, 48],
      [83, -95, 4],
      [69, -141, -52],
      [58, -233, 9],
      [62, -247, 55],
    ],
    3,
    4,
    0,
  )
  a.plate(
    s,
    metal,
    [
      [82, -113, 32],
      [88, -122, 0],
      [77, -161, -34],
      [84, -145, 11],
    ],
    1,
    1,
    0,
  )
  a.plate(
    s,
    metal,
    [
      [78, -181, 10],
      [62, -246, 56],
      [69, -198, 48],
    ],
    1,
    1,
    0,
  )
}
export function sabaton(shoe: Assembly, s: number) {
  const metal = gilding(shoe.suit)
  shoe.disk(0.062 * s, 0.002, -0.004, 0.045, 0.019, graphite, 'x')
  shoe.disk(0.073 * s, 0.002, -0.004, 0.033, 0.009, metal, 'x')
  shoe.disk(0.079 * s, 0.002, -0.004, 0.023, 0.007, bone, 'x')
  shoe.plate(
    s,
    milk,
    [
      [58, -21, 28],
      [63, -10, 99],
      [57, -32, 165],
      [67, -56, 155],
      [77, -43, 57],
    ],
    2,
    1,
    0,
  )
  shoe.plate(
    s,
    metal,
    [
      [68, -43, 112],
      [67, -46, 154],
      [76, -63, 91],
      [75, -49, 22],
    ],
    1,
    0,
    0,
  )
  shoe.plate(
    s,
    milk,
    [
      [62, -56, -89],
      [66, 8, -64],
      [55, 56, -45],
      [71, 24, -13],
      [73, -44, -18],
    ],
    3,
    1,
    0,
  )
  shoe.plate(
    s,
    metal,
    [
      [68, -53, -86],
      [78, -24, -22],
      [78, -42, -20],
      [65, -65, -81],
    ],
    1,
    1,
    0,
  )
  for (const s of [-1, 1]) {
    shoe.plate(
      s,
      metal,
      [
        [0, -39, 184],
        [53, -23, 171],
        [56, -37, 176],
        [0, -50, 185],
      ],
      1,
    )
    shoe.plate(
      s,
      bone,
      [
        [0, 39, 51],
        [52, 18, 43],
        [54, -19, 126],
        [0, -21, 145],
      ],
      2,
      2,
    )
    shoe.plate(
      s,
      metal,
      [
        [0, -12, 136],
        [42, -8, 107],
        [46, 0, 91],
        [0, 1, 109],
      ],
      1,
    )
  }
}
export function boot(b: Assembly, s: number) {
  const metal = gilding(b.suit)
  b.disk(0.061 * s, 0, 0, 0.057, 0.013, graphite, 'x')
  b.disk(0.071 * s, 0, 0, 0.046, 0.009, metal, 'x')
  b.disk(0.076 * s, 0, 0, 0.038, 0.008, carbon, 'x')
  b.disk(0.081 * s, 0, 0, 0.024, 0.004, bone, 'x')
  b.disk(0.085 * s, 0, 0, 0.012, 0.005, led, 'x', true)
  b.plate(
    s,
    graphite,
    [
      [42, -62, -64],
      [25, -77, -120],
      [46, -191, -74],
      [52, -299, 15],
      [58, -155, 59],
      [49, -80, 38],
    ],
    4,
    4,
    0,
  )
  b.plate(
    s,
    metal,
    [
      [49, -77, -13],
      [39, -62, -136],
      [58, -179, -74],
      [61, -257, 1],
      [56, -153, 29],
    ],
    2,
    3,
    0,
  )
  b.plate(
    s,
    milk,
    [
      [68, -117, 47],
      [55, -80, -23],
      [46, -89, -120],
      [67, -179, -64],
      [65, -275, 4],
    ],
    3,
    3,
    0,
  )
  b.plate(
    s,
    bone,
    [
      [64, -183, -40],
      [72, -132, 42],
      [66, -239, 38],
      [54, -309, 12],
    ],
    2,
    1,
    0,
  )
  b.plate(
    s,
    metal,
    [
      [62, -183, -78],
      [73, -141, -6],
      [77, -148, 14],
      [65, -211, -47],
    ],
    1,
    1,
    0,
  )
  b.light(
    s,
    led,
    [
      [75, -206, 17],
      [68, -263, 14],
      [73, -216, 2],
    ],
    0,
  )
  b.plate(
    s,
    metal,
    [
      [-54, 12, 66],
      [-31, -100, 89],
      [0, -149, 104],
      [55, -79, 88],
      [72, 29, 58],
      [0, 72, 75],
    ],
    4,
    3,
  )
  b.plate(
    s,
    milk,
    [
      [-48, 8, 72],
      [-28, -94, 98],
      [0, -124, 108],
      [50, -68, 99],
      [56, 27, 75],
      [0, 59, 88],
    ],
    4,
    7,
  )
  b.plate(
    s,
    metal,
    [
      [-37, -31, 106],
      [0, -71, 121],
      [47, -11, 106],
      [0, -38, 123],
    ],
    1,
  )
  b.plate(
    s,
    bone,
    [
      [-39, -117, 77],
      [-22, -296, 63],
      [30, -306, 58],
      [55, -103, 77],
      [1, -173, 94],
    ],
    2,
  )
  b.plate(
    s,
    milk,
    [
      [-24, -146, 90],
      [-3, -297, 75],
      [45, -135, 84],
      [0, -182, 102],
    ],
    2,
  )
  b.light(s, led, [
    [-5, -195, 99],
    [0, -242, 98],
    [12, -183, 101],
    [3, -195, 102],
  ])
  b.disk(0, -0.313, 0, 0.055, 0.023, metal)
  for (const d of [-1, 1])
    b.plate(
      d,
      metal,
      [
        [0, -245, -84],
        [41, -194, -84],
        [44, -157, -76],
        [0, -218, -97],
      ],
      2,
      1,
      -1,
    )
}
