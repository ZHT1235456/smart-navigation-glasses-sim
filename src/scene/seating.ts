import type { RestStop } from '../core/rest'
import { Build, letters } from './build'
import { plant } from './objects'

import { buttonOffset } from './upholstery'

const oak = '#ac7852',
  metal = '#57423b',
  brass = '#bc915e',
  cream = '#fff1c8'

/** Local origin is the centre of the back row at ground height. Cushion top
 * and usable seat pitch are shared by the characters and the rest anchors. */
export function bench(b: Build, s: RestStop) {
  const sofa = s.block.type === 'lounge'
  const w = s.count * s.spacing
  const tone = ['#b36143', '#7e98a4', '#a46248', '#cc925a', '#7e6962'][
    (s.floor + Math.abs(Math.round(s.block.x))) % 5
  ]
  b.at(0, s.offset, 0, () => {
    b.shade(0, 0, w + 0.77, 1.65, 0.038)
    if (sofa) {
      b.box(0, 0.069, -0.084, w + 0.069, 0.076, 0.702, '#644633', 'oak')
      b.box(0, 0.102, -0.079, w + 0.103, 0.033, 0.732, cream, 'glow')
      b.form('round', 0, 0.16, -0.047, w + 0.31, 0.229, 0.793, metal, 'oak')
      b.form('round', 0, 0.222, -0.044, w + 0.34, 0.037, 0.795, brass, 'brass')
      b.form('round', 0, 0.293, -0.023, w + 0.37, 0.135, 0.808, tone)
      b.form('round', 0, 0.607, -0.321, w + 0.331, 0.752, 0.212, tone, 'matte', 0, -0.134)
      for (let i = 0; i < s.count; i++) {
        const x = (i - (s.count - 1) / 2) * s.spacing
        b.form('seat', x, 0.387, 0.028, s.spacing - 0.007, 0.151, 0.567, '#deb08a', 'linen')
        b.form('backrest', x, 0.681, -0.234, s.spacing - 0.009, 0.497, 0.161, tone, 'linen', 0, -0.126)
        for (const u of [-1, 1])
          b.ball(x + u * buttonOffset * (s.spacing - 0.009), 0.688, -0.169, 0.033, 0.032, 0.017, metal)
      }
      for (const side of [-1, 1]) {
        b.form('round', side * (w / 2 + 0.077), 0.444, -0.009, 0.155, 0.446, 0.775, tone)
        const x = side * (w / 2 + 0.078)
        b.form('round', x, 0.681, -0.009, 0.163, 0.042, 0.758, oak, 'oak')
        b.box(x, 0.657, -0.012, 0.162, 0.013, 0.715, brass, 'brass')
        b.box(x, 0.702, 0.157, 0.108, 0.01, 0.132, metal, 'metal')
        b.box(x, 0.708, 0.128, 0.056, 0.003, 0.006, '#afeddf', 'glow')
        for (const j of [-1, 1]) {
          b.box(x + j * 0.021, 0.708, 0.181, 0.027, 0.003, 0.046, brass, 'brass')
          b.box(x + j * 0.021, 0.711, 0.181, 0.016, 0.004, 0.034, '#28272b')
        }
        b.box(x, 0.459, 0.381, 0.098, 0.112, 0.015, brass, 'brass')
        b.box(x, 0.459, 0.391, 0.075, 0.09, 0.009, metal, 'metal')
        for (const j of [-1, 1]) b.box(x, 0.46 + j * 0.021, 0.398, 0.044, 0.013, 0.008, '#231b1b')
      }
      const z = -0.61
      b.form('round', 0, 0.383, z, w + 0.29, 0.731, 0.374, '#edd6bd', 'marble')
      b.box(0, 0.715, z, w + 0.318, 0.05, 0.408, brass, 'brass')
      b.box(0, 0.77, z, w + 0.221, 0.073, 0.328, '#4b4731')
      b.box(0, 0.697, z - 0.191, w + 0.252, 0.036, 0.034, cream, 'glow')
      for (let i = 0; i < 13; i++)
        b.form(
          'leaf',
          ((i - 6) * w) / 13,
          0.854,
          z,
          0.643,
          0.509 + 0.097 * Math.sin(i * 12),
          0.495,
          b.choice(['#658553', '#92a967', '#52674a']),
          'matte',
          i * 2.4,
        )
      b.at(0, -0.98, Math.PI, () => {
        b.form('round', 0, 0.784, 0, w * 0.71, 0.13, 0.385, oak, 'oak')
        b.box(0, 0.704, 0.027, w * 0.68, 0.038, 0.363, cream, 'glow')
      })
    } else if (s.block.type === 'planter') {
      // Short slats follow the changing tangent around a tree. Leave a
      // small brass joint between the back panels and light the toe kick.
      s.angles.forEach((angle, i) => {
        const x = (i - (s.count - 1) / 2) * s.spacing
        b.at(x, -x * angle * 0.5, angle, () => {
          const span = s.spacing
          b.form('round', 0, 0.221, -0.025, span * 0.79, 0.346, 0.428, '#e0c7ad', 'travertine')
          b.box(0, 0.085, 0, span * 0.74, 0.086, 0.471, metal, 'brass')
          b.shade(0, 0, span * 1.49, 0.82, 0.043)
          b.box(0, 0.306, 0.203, span * 0.9, 0.043, 0.046, cream, 'glow')
          b.box(0, 0.354, 0.02, span * 0.977, 0.075, 0.47, metal, 'metal')
          for (let j = -2; j <= 2; j++) {
            b.form(
              'round',
              0,
              0.417,
              j * 0.112,
              span * (0.992 + j * 0.022),
              0.084,
              0.105,
              j === 0 ? '#b68456' : oak,
              'oak',
            )
            for (const k of [-1, 1]) b.tube(k * span * 0.371, 0.459, j * 0.112, 0.008, 0.004, metal, 'metal')
          }
          for (const sign of [-1, 1])
            b.beam([sign * 0.265, 0.345, -0.189], [sign * 0.265, 0.938, -0.345], 0.035, metal, 'metal', true)
          for (let j = 0; j < 4; j++)
            b.form(
              'round',
              0,
              0.564 + j * 0.099,
              -0.231 - j * 0.024,
              span * (0.937 - 0.005 * j),
              0.092,
              0.068,
              oak,
              'oak',
              0,
              -0.24,
            )
          for (const sign of [-1, 1])
            if (i === (sign === -1 ? 0 : s.count - 1)) {
              b.tube(sign * span * 0.468, 0.467, 0.174, 0.036, 0.018, metal, 'brass')
              b.box(sign * span * 0.468, 0.692, -0.024, 0.052, 0.016, 0.413, oak, 'oak')
              b.tube(sign * span * 0.468, 0.544, 0.174, 0.021, 0.248, brass, 'brass')
              b.form('round', sign * span * 0.468, 0.665, -0.024, 0.058, 0.049, 0.451, metal, 'metal')
            }
        })
      })
    } else {
      for (const x of [-w * 0.405, 0, w * 0.405]) {
        b.form('round', x, 0.209, 0, 0.079, 0.355, 0.459, metal, 'metal')
        b.form('round', x, 0.081, 0, 0.167, 0.055, 0.508, '#855e44', 'brass')
        b.shade(x, 0, 0.7, 0.9, 0.043)
        b.box(x, 0.234, 0.237, 0.056, 0.075, 0.015, brass, 'brass')
        b.form('rod', x, 0.234, 0.247, 0.023, 0.016, 0.023, metal, 'metal', 0, Math.PI / 2)
        b.beam([x, 0.331, -0.193], [x, 0.938, -0.345], 0.061, metal, 'metal', true)
      }
      b.box(0, 0.328, 0.017, w - 0.08, 0.094, 0.413, metal, 'metal')
      b.box(0, 0.345, 0.232, w - 0.08, 0.022, 0.022, cream, 'glow')
      for (let i = -2; i <= 2; i++) b.form('round', 0, 0.419, i * 0.105, w, 0.08, 0.096, oak, 'oak')
      for (let i = 0; i < 4; i++)
        b.form('round', 0, 0.564 + 0.099 * i, -0.23 - 0.024 * i, w, 0.092, 0.068, oak, 'oak', 0, -0.24)
      for (const end of [-1, 1]) {
        const x = end * (w / 2 + 0.012)
        b.tube(x, 0.516, 0.17, 0.025, 0.302, metal, 'brass')
        b.form('round', x, 0.68, -0.035, 0.064, 0.044, 0.48, metal, 'brass')
      }
    }
    // The high, double-sided sign is behind the seat and visible over heads.
    const x = w * 0.413,
      signZ = sofa ? -0.522 : s.block.type === 'planter' ? -0.395 - 0.107 * x * x : -0.395
    b.tube(x, 1.32, signZ, 0.022, 1.63, brass, 'brass')
    b.tube(x, 1.694, signZ, 0.044, 0.142, metal, 'metal')
    b.box(x, 1.744, signZ, 0.326, 0.029, 0.08, brass, 'brass')
    b.form('round', x, 1.946, signZ, 1.153, 0.374, 0.094, brass, 'brass')
    const tag =
      s.floor >= 6
        ? letters('休息区', 'LOUNGE', '#112b44', '#c4eaff', 84)
        : letters('休息区', 'LOUNGE', '#714933', '#fff4d8', 84)
    for (const side of [-1, 1])
      b.panel(x, 1.946, signZ + side * 0.05, 1.097, 0.315, tag, side === 1 ? 0 : Math.PI)
    b.form('round', x, 2.102, signZ, 1.094, 0.021, 0.126, cream, 'glow')
    if (sofa) plant(b, w * 0.354, -1.008, 0.412, 0.864)
  })
}
