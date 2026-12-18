import test from 'node:test'
import assert from 'node:assert/strict'
import { Simulator } from '../src/core/simulator'
import { catalogue, dist, point, heading } from '../src/core/mall'
import { encode, decode } from '../src/core/storage'
import { guideAction } from '../src/core/tour'
import { plan } from '../src/core/route'

function handsOff(s: Simulator, seconds = 16) {
  const at = point(s.truth),
    yaw = s.yaw,
    walked = s.walked
  for (let i = 0; i < seconds * 30; i++) s.tick(1 / 30, undefined, 1 / 30)
  assert.deepEqual(s.truth, at)
  assert.equal(s.yaw, yaw)
  assert.equal(s.walked, walked)
  assert.equal(s.moving, false)
  assert.equal(s.transfer, null)
}
for (const mode of ['demo', 'personal', 'aquarium'] as const) {
  test(mode + ' 起点、导览、暂停、换装与读档都不能代替佩戴者移动', () => {
    const s = new Simulator(mode)
    const at = point(s.truth),
      yaw = s.yaw
    assert.equal(s.goal, null)
    handsOff(s)
    assert.ok(guideAction('begin', s))
    assert.ok(s.goal)
    assert.ok(guideAction('manta', s))
    s.settings.speed = 8
    handsOff(s)
    s.pauseGuidance(true)
    handsOff(s)
    const restored = decode(encode(s), mode)
    assert.equal(restored.guidancePaused, true)
    assert.deepEqual(restored.truth, at)
    assert.equal(restored.yaw, yaw)
    restored.pauseGuidance(false)
    assert.ok(guideAction('dismiss', restored))
    handsOff(restored)
    assert.equal(restored.walked, 0)
    assert.equal(restored.yaw, yaw)
    assert.deepEqual(restored.truth, at)
  })
}
for (const [mode, id, policy] of [
  ['demo', '2-s6', 'lift'],
  ['demo', '2-s6', 'escalator'],
  ['aquarium', '7-moon', 'lift'],
] as const) {
  test(mode + ' ' + policy + ' 经过、停留或修改目的地均不换层，手动选层后保留目的地', () => {
    const start = new Simulator(mode)
    const goal = catalogue.get(id)!
    const path = plan(start.truth, goal, policy)
    const index = path.findIndex((p) => p.floor !== start.truth.floor)
    assert.ok(index > 0)
    const landing = path[index - 1],
      floor = path[index].floor
    const s = new Simulator(mode, landing)
    s.settings.policy = policy
    assert.ok(s.navigate(goal))
    assert.equal(s.suggestedFloor, floor)
    assert.ok(s.landing)
    handsOff(s, 21)
    assert.equal(s.board(landing.floor), false)
    assert.equal(s.board(99), false)
    if (policy === 'escalator') assert.equal(s.board(landing.floor + 2), false)
    assert.equal(s.board(floor), true)
    assert.equal(s.board(floor), false)
    for (let i = 0; i < 3000 && s.transfer; i++) s.tick(1 / 30)
    assert.equal(s.truth.floor, floor)
    assert.equal(s.goal?.id, id)
    handsOff(s)
  })
}
test('暂停路线仍能靠方向键行走，松手后停步，原路返回不接管视线', () => {
  const s = new Simulator()
  const dest = catalogue.get('1-s3')!
  assert.ok(s.navigate(dest))
  s.pauseGuidance(true)
  const first = point(s.truth)
  const angle = heading(s.truth, s.legs[0])
  for (let i = 0; i < 36; i++) s.tick(1 / 30, { x: Math.sin(angle), z: -Math.cos(angle) })
  assert.ok(dist(first, s.truth) > 1)
  s.tick(0.05)
  handsOff(s)
  assert.ok(s.backtrack())
  handsOff(s)
  s.tick(0.1, { x: NaN, z: Infinity })
  assert.equal(s.moving, false)
  s.cancel()
  handsOff(s)
})
test('到站阅读时间使用真实秒数，不随环境倍速缩短', () => {
  const p = catalogue.get('1-s3')!
  const s = new Simulator('demo', p)
  s.yaw = -2
  assert.ok(s.navigate(p))
  for (let i = 0; i < 160; i++) s.tick(0.05, undefined, 0.05 / 8)
  assert.ok(s.reached)
  assert.ok(Math.abs(s.secondsAtStop - 1) < 1e-6)
  assert.equal(s.yaw, -2)
})
test('两庭扶梯按入口方向逐层搭乘，顶层与地下层禁止越界，横穿不搭乘', () => {
  for (const west of [true, false])
    for (let floor = 0; floor <= 5; floor++) {
      const start = (lane: number) =>
        new Simulator('demo', west ? { x: -13 + lane, z: -9.4, floor } : { x: 28.4, z: 1 + lane, floor })
      const diagonal = start(0)
      for (let i = 0; i < 32; i++) diagonal.tick(0.05, west ? { x: 1, z: 0.67 } : { x: -0.67, z: 1 })
      assert.equal(diagonal.transfer, null)
      const across = start(-1.155)
      for (let i = 0; i < 34; i++) across.tick(0.05, west ? { x: 1, z: 0 } : { x: 0, z: 1 })
      assert.equal(across.transfer, null)
      for (const sign of [-1, 1]) {
        const s = start(-sign * 1.155)
        handsOff(s, 1)
        for (let i = 0; i < 22 && !s.transfer; i++) s.tick(0.05, west ? { x: 0, z: 1 } : { x: -1, z: 0 })
        const target = floor + sign
        if (target < 0 || target > 5) {
          assert.equal(s.transfer, null)
          continue
        }
        assert.equal(s.transfer?.to.floor, target)
        s.tick(11)
        assert.equal(s.truth.floor, target)
        handsOff(s, 2)
      }
    }
})
