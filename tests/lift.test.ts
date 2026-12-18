import test from 'node:test'
import assert from 'node:assert/strict'
import { Simulator } from '../src/core/simulator'
import { portalsAt, point } from '../src/core/mall'

for (const floor of [0, 1, 5, 6, 7]) {
  for (const port of portalsAt(floor).filter((p) => p.kind === 'lift')) {
    test(port.name + ' ' + floor + ' 呼梯、等门、步入、选层、出门', () => {
      const s = new Simulator(floor >= 6 ? 'aquarium' : 'demo', { ...port, floor })
      const sign = floor === 5 || floor === 7 ? -1 : 1
      const step = (n: number, t = 0) => {
        for (let i = 0; i < n; i++)
          s.tick(0.05, t ? { x: -Math.sin(port.face) * t, z: -Math.cos(port.face) * t } : undefined)
      }
      if (floor !== 1) assert.equal(s.callLift(-sign), false)
      assert.equal(s.callLift(sign), true)
      assert.equal(s.callLift(sign), false)
      step(30, 1)
      assert.equal(s.lift?.crossing, false)
      assert.equal(s.pressFloor(floor + sign), false)
      step(80)
      assert.ok(s.lift?.ready)
      assert.equal(s.pressFloor(floor + sign), false)
      step(8, 1)
      step(340)
      assert.ok(s.lift?.ready)
      step(28, 1)
      assert.ok(s.lift?.inside)
      assert.equal(s.pressFloor(floor), false)
      assert.equal(s.pressFloor(999), false)
      assert.ok(s.pressFloor(floor + sign))
      const at = point(s.eyes)
      step(38, -1)
      assert.equal(s.lift?.open, 0)
      assert.deepEqual(point(s.eyes), at)
      step(290)
      assert.equal(s.truth.floor, floor + sign)
      assert.ok(s.lift?.arrived && s.lift.ready)
      assert.equal(s.eyes.x, at.x)
      assert.equal(s.eyes.z, at.z)
      step(60, -1)
      assert.equal(s.lift?.crossing, false)
      step(120)
      assert.equal(s.lift, undefined)
    })
  }
}
test('呼梯后没进门，稍候自动关门，可重新呼梯', () => {
  const s = new Simulator('demo', { ...portalsAt(1)[0], floor: 1 })
  assert.ok(s.callLift(1))
  for (let i = 0; i < 430; i++) s.tick(0.05)
  assert.equal(s.lift, undefined)
  assert.equal(s.truth.floor, 1)
  assert.ok(s.callLift(-1))
})
