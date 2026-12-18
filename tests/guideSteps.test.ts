import test from 'node:test'
import assert from 'node:assert/strict'
import { Escort } from '../src/core/escort'
import { dist, wrap } from '../src/core/mall'
import { GuideSteps, size } from '../src/scene/guideSteps'

test('导游绕弯和原地转向时支撑脚留在地面，跨过正负 π 时保持连续', () => {
  for (const hz of [20, 30, 60, 90]) {
    const g = new GuideSteps(),
      b = new Escort()
    b.pose = { x: 0, z: 0, floor: 1 }
    b.yaw = 3.05
    g.update(b)
    const contact = () =>
      g.feet.map((f) => ({
        x: b.pose!.x - size * (Math.cos(b.yaw) * f.x - Math.sin(b.yaw) * f.z),
        z: b.pose!.z - size * (Math.sin(b.yaw) * f.x + Math.cos(b.yaw) * f.z),
        yaw: wrap(b.yaw - f.yaw),
        on: f.lift < 1e-6,
      }))
    let last = contact(),
      steps = 0,
      pivots = 0
    for (let i = 0; i < 8 * hz; i++) {
      const dt = 1 / hz,
        turn = i >= 5 * hz
      b.age += dt
      b.yaw = wrap(b.yaw + dt * (turn ? 2.4 : 0.73))
      const step = turn ? 0 : 1.36 * dt
      b.travel += step
      b.pose.x += step * Math.sin(b.yaw)
      b.pose.z -= step * Math.cos(b.yaw)
      g.update(b)
      const pair = contact()
      assert.ok(pair.some((a) => a.on))
      for (const [j, a] of pair.entries()) {
        if (a.on && last[j].on) {
          assert.ok(dist(last[j], a) < 0.0001)
          assert.ok(Math.abs(wrap(last[j].yaw - a.yaw)) < 0.0001)
        }
        if (a.on && !last[j].on) {
          if (turn) pivots++
          else steps++
        }
      }
      last = pair
    }
    assert.ok(steps >= 9 && pivots >= 5)
  }
})
test('暂停时不自行迈步，跨层与离场后清除上一次的支撑点', () => {
  const g = new GuideSteps(),
    b = new Escort()
  const rest = new GuideSteps().feet
  b.pose = { x: 1, z: -1, floor: 1 }
  g.update(b)
  b.pose.z -= 0.21
  b.travel += 0.21
  b.age += 0.15
  g.update(b)
  const before = g.feet.map((f) => ({ ...f }))
  assert.ok(before.some((f) => f.lift > 0.01))
  for (let i = 0; i < 60; i++) g.update(b)
  assert.deepEqual(g.feet, before)
  b.pose.floor = 2
  b.age += 0.01
  g.update(b)
  assert.deepEqual(g.feet, rest)
  assert.equal(g.walking, 0)
  b.pose.x += 0.14
  b.travel += 0.14
  b.age += 0.1
  g.update(b)
  b.pose = undefined
  g.update(b)
  assert.deepEqual(g.feet, rest)
})
