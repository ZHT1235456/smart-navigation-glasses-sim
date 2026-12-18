import assert from 'node:assert/strict'
import test from 'node:test'
import { Simulator } from '../src/core/simulator'
import { dist, portalsAt, point } from '../src/core/mall'
import { riderPose, rise } from '../src/scene/ride'

for (const floor of [1, 6, 7])
  for (const p of portalsAt(floor).filter((p) => p.kind === 'lift')) {
    test(p.name + ' ' + floor + ' 乘客和导游同乘、出梯后继续跟随', () => {
      const s = new Simulator(floor >= 6 ? 'aquarium' : 'demo', { ...p, floor })
      const sign = floor === 7 ? -1 : 1
      s.escort.enable(s, true)
      const bot = s.escort
      const guest = s.passengers.find((a) => a.port.key === p.key)!
      const tick = (n: number, k = 0) => {
        for (let i = 0; i < n; i++) {
          const prev = bot.pose
          s.tick(0.05, k ? { x: -Math.sin(p.face) * k, z: -Math.cos(p.face) * k } : undefined)
          assert.ok(bot.pose)
          if (prev) assert.ok(dist(prev, bot.pose) < 0.25, JSON.stringify([prev, bot.pose]))
          assert.equal(bot.pose.floor, s.truth.floor)
        }
      }
      assert.ok(s.callLift(sign))
      tick(88)
      assert.equal(bot.role, 'ride')
      tick(40, 1)
      assert.ok(s.lift?.inside)
      assert.ok(s.pressFloor(floor + sign))
      const at = point(s.eyes)
      tick(75)
      assert.equal(s.lift.open, 0)
      assert.ok(guest.aboard)
      assert.equal(bot.boarding, false)
      assert.ok(dist(bot.pose!, s.lift.position(floor, 3.12, -1.03)) < 0.1)
      assert.ok(dist(bot.pose!, guest.position) > 1.6)
      assert.deepEqual(point(s.eyes), at)
      tick(315)
      assert.equal(s.truth.floor, floor + sign)
      assert.ok(s.lift.ready)
      assert.equal(guest.floor, floor + sign)
      tick(56, -1)
      tick(108)
      assert.equal(s.lift, undefined)
      assert.notEqual(bot.role, 'ride')
      assert.ok(dist(bot.pose!, s.truth) < 5)
    })
  }
test('未呼梯时乘客自主乘梯往返，佩戴者不移动', () => {
  const s = new Simulator()
  const start = point(s.truth)
  const guest = s.passengers[0]
  const states = new Set<string>(),
    floors = new Set<number>()
  for (let i = 0; i < 1250; i++) {
    s.tick(0.05)
    states.add(guest.state)
    floors.add(guest.floor)
    if (guest.state === 'ride') assert.equal(guest.open, 0)
  }
  assert.equal(states.size, 5)
  assert.ok(floors.size >= 2)
  assert.deepEqual(point(s.truth), start)
  assert.equal(s.transfer, null)
})
test('东庭西庭双向扶梯，站立时人脚跟随梯级，进出平台时行走', () => {
  for (const floor of [0, 4, 5])
    for (const west of [true, false]) {
      let up = false,
        down = false,
        walking = false
      let previous = riderPose(west, floor, 0, 0, 6)
      for (let i = 1; i <= 7800; i++) {
        const p = riderPose(west, floor, i / 60, 0, 6)
        assert.ok(dist(previous, p) < 0.03)
        const dy = p.y - previous.y
        if (Math.abs(dy) > 0.001) {
          assert.ok(Math.abs(dy) <= rise / 600 + 1e-7)
          up ||= dy > 0
          down ||= dy < 0
        } else if (p.walk > 0.9) walking = true
        previous = p
      }
      assert.ok(up && down && walking)
    }
})

test('路人已叫开直梯时可直接进厢选层', () => {
  const p = portalsAt(1).find((p) => p.kind === 'lift')!
  const s = new Simulator('demo', { ...p, floor: 1 })
  const guest = s.passengers.find((a) => a.port.key === p.key)!
  for (let i = 0; i < 1200 && !(guest.floor === 1 && guest.open === 1); i++) s.tick(0.05)
  assert.equal(guest.open, 1)
  for (let i = 0; i < 44; i++) s.tick(0.05, { x: -Math.sin(p.face), z: -Math.cos(p.face) })
  assert.ok(s.lift?.inside)
  assert.ok(s.pressFloor(2))
  for (let i = 0; i < 400; i++) s.tick(0.05)
  assert.equal(s.truth.floor, 2)
})
