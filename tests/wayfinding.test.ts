import { test } from 'node:test'
import assert from 'node:assert/strict'
import { transform } from '../src/core/layout'
import { FLOORS, facilityAt, heading, wrap, point } from '../src/core/mall'
import { walkable, CLEARANCE, visible } from '../src/core/geometry'
import { plan, stats } from '../src/core/route'
import { underCove } from '../src/scene/concourse'
import { boardEntries, boards, suspension } from '../src/scene/wayfinding'

test('六层全部吊牌避让展台和柱子，两支吊杆都安装在平顶上', () => {
  for (const floor of FLOORS) {
    const signs = boards(floor)
    assert.equal(new Set(signs.map((s) => s.bay)).size, 5)
    for (const sign of signs) {
      const at = (x: number) => ({ ...transform(sign, sign.yaw, x, 0), floor })
      const reason = floor + ' ' + sign.bay
      assert(walkable(sign, CLEARANCE), reason)
      assert(visible(at(-2.75), at(2.75), CLEARANCE), reason)
      for (const side of [-1, 1]) {
        const anchor = at(side * suspension(sign))
        assert.equal(underCove(anchor.x, anchor.z, 0.15), false, reason)
      }
    }
  }
})

test('六十面吊牌共 120 个路标，箭头跟随起步路线，距离按通道计算', () => {
  let count = 0
  for (const f of FLOORS)
    for (const b of boards(f))
      for (const front of [true, false]) {
        const items = boardEntries(b, front)
        const reason = f + ' ' + b.bay + ' ' + front
        assert.equal(new Set(items.map((d) => d.place.id)).size, 2, reason)
        assert(items[0].turn <= items[1].turn, reason)
        if (b.bay === 'south' && !front) {
          const gate = facilityAt(f, 'gate')
          assert(
            items.some((e) => e.place.id === gate.id && e.turn === 0),
            reason,
          )
          assert.equal(
            items.some((e) => e.place.name.includes('南门')),
            f === 1,
            reason,
          )
        }
        for (const { place, turn, meters } of items) {
          assert.equal(place.floor, f)
          const route = plan(point(b), point(place))
          assert.deepEqual(route[0], point(b))
          assert.deepEqual(route.at(-1), point(place))
          assert.equal(stats(route).transfers, 0)
          assert.equal(meters, Math.round(stats(route).meters))
          assert(meters > 0 && Math.abs(turn) <= 2, reason)
          const facing = (front ? 0 : Math.PI) - b.yaw
          const delta = wrap(heading(b, route[1]) - facing - (turn * Math.PI) / 4)
          assert(Math.abs(delta) <= Math.PI / 8 + 1e-6, reason + ' ' + place.name)
          count++
        }
      }
  assert.equal(count, 120)
})
