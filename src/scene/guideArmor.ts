import type * as T from 'three'
import { belt, breastplate } from './guideCrest'
import { shade } from './guideOcclusion'
import { animalHelm } from './guideFauna'
import type { GuideSuit } from '../core/escort'
import { Assembly, pivot, carbon, graphite, milk, steel, bone, lens, led, gilding } from './guideHull'

export function helmet(chest: T.Group, suit: GuideSuit) {
  const head = pivot(chest, 0, 0.401, 0.011)
  const h = new Assembly(suit)
  animalHelm(h)
  shade(h, 'helmet')
  h.build(head)
  return head
}

// Rolled armour over dark bearings. The back carries a physical direction
// indicator, visible even when the user is looking straight at the guide.
export function torso(hips: T.Group, suit: GuideSuit) {
  const waist = new Assembly(suit)
  belt(waist)
  waist.build(hips)
  const chest = pivot(hips, 0, 0.174)
  const b = new Assembly(suit)
  breastplate(b)
  shade(b, 'chest')
  b.disk(0, 0.379, 0, 0.065, 0.103, carbon)
  b.disk(0, 0.38, 0, 0.073, 0.014, graphite)
  b.disk(0, 0.391, 0, 0.072, 0.006, led, 'y', true)
  b.plate(
    1,
    steel,
    [
      [0, 138, -150],
      [79, 189, -152],
      [100, 282, -155],
      [0, 318, -152],
      [-100, 282, -155],
      [-79, 189, -152],
    ],
    3,
    0,
    -1,
  )
  b.plate(
    1,
    lens,
    [
      [0, 149, -159],
      [73, 193, -158],
      [91, 276, -161],
      [0, 311, -159],
      [-91, 276, -161],
      [-73, 193, -158],
    ],
    2,
    0,
    -1,
  )
  for (let i = 0; i < 3; i++)
    b.box(0, 0.194 - i * 0.009, -0.163, 0.081 - i * 0.022, 0.004, 0.005, 0.002, steel)
  for (const side of [-1, 1])
    b.box(side * 0.129, 0.255, -0.139, 0.01, 0.072, 0.011, 0.004, graphite, 0, -side * 0.45, side * -0.19)

  // A rolled collar and independent lugs carry the mantle. They sit on
  // the thorax, clear of the shoulder pivots and of the navigation dial.
  b.disk(0, 0.398, 0, 0.069, 0.011, steel)
  for (const s of [-1, 1]) {
    b.plate(
      s,
      graphite,
      [
        [34, 346, -109],
        [57, 375, -91],
        [103, 391, -72],
        [154, 329, -86],
        [137, 298, -122],
        [73, 331, -146],
      ],
      4,
      2,
      -1,
    )
    b.plate(
      s,
      milk,
      [
        [54, 342, -134],
        [77, 361, -114],
        [103, 383, -84],
        [146, 331, -105],
        [115, 321, -127],
      ],
      2,
      3,
      -1,
    )
    b.plate(
      s,
      gilding(suit),
      [
        [60, 347, -138],
        [80, 358, -122],
        [103, 378, -95],
        [125, 351, -110],
        [101, 364, -115],
        [82, 352, -130],
      ],
      1,
      0,
      -1,
    )
    b.plate(
      s,
      bone,
      [
        [111, 210, -149],
        [177, 230, -164],
        [213, 268, -148],
        [220, 302, -91],
        [187, 306, -92],
        [134, 268, -136],
      ],
      3,
      3,
      -1,
    )
    b.plate(
      s,
      gilding(suit),
      [
        [118, 210, -155],
        [176, 237, -169],
        [208, 273, -161],
        [211, 291, -143],
        [169, 271, -173],
      ],
      2,
      3,
      -1,
    )
    b.disk(0.183 * s, 0.261, -0.14, 0.033, 0.066, graphite, 'z')
    b.disk(0.183 * s, 0.261, -0.178, 0.032, 0.009, gilding(suit), 'z')
    b.disk(0.183 * s, 0.261, -0.184, 0.024, 0.006, bone, 'z')
    b.disk(0.183 * s, 0.261, -0.189, 0.017, 0.004, carbon, 'z')
    b.light(
      s,
      led,
      [
        [171, 258, -193],
        [183, 272, -193],
        [195, 258, -193],
        [183, 263, -193],
      ],
      -1,
    )
  }
  b.build(chest)
  const signal = pivot(chest, 0, 0.248, -0.167)
  const icon = new Assembly()
  for (const s of [-1, 1]) {
    icon.light(
      s,
      '#f1ffff',
      [
        [0, 45, 0],
        [46, -21, 0],
        [18, -12, 0],
        [0, 13, 0],
      ],
      -1,
    )
    icon.light(
      s,
      '#aebfcd',
      [
        [0, -12, 0],
        [27, -30, 0],
        [18, -34, 0],
        [0, -23, 0],
      ],
      -1,
    )
  }
  icon.build(signal)
  const standby = pivot(chest, 0, 0.245, -0.168)
  const bars = new Assembly()
  for (const s of [-1, 1]) bars.box(s * 0.019, 0, 0, 0.021, 0.072, 0.003, 0.001, '#ffb663', 0, 0, 0, true)
  bars.build(standby)
  return { chest, signal, standby }
}
