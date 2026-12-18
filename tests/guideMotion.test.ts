import { stepInput, enRoute } from '../scripts/step-input'
import test from 'node:test'
import assert from 'node:assert/strict'
import { Simulator } from '../src/core/simulator'
import { heading, wrap, dist, point, catalogue as byId } from '../src/core/mall'
import { guideAction } from '../src/core/tour'
import { interpret } from '../src/core/dialogue'

const dt = 1 / 30
const radians = Math.PI / 180

test('找动物展区和给导游换动物铠甲是两种指令', () => {
  const s = new Simulator('aquarium')
  const ask = (q: string) =>
    interpret(q, {
      pos: s.pos,
      policy: 'fast',
      goal: s.goal,
      trailLength: 1,
      running: false,
      memory: s.memory,
    })
  for (const q of ['我想看蝠鲼', '导游带我去看蝠鲼']) {
    const t = ask(q)
    assert.equal(t.action, 'go')
    assert.equal(t.location?.id, '6-ray')
  }
  const t = ask('给导游换上蝠鲼铠甲')
  assert.equal(t.guide, 'manta')
  assert.equal(t.location, undefined)
  assert.equal(t.action, undefined)
})

test('两馆行进中暂停仅转头，举掌后自然放下，重新出发不会原地折返', () => {
  for (const mode of ['demo', 'aquarium'] as const) {
    const s = new Simulator(mode),
      b = s.escort
    if (mode === 'demo') guideAction('begin', s)
    else s.navigate(byId.get('6-ray')!)
    for (let i = 0; i < 90; i++) stepInput(s, dt)
    assert.ok(s.moving)
    let gesture = 0,
      drift = 0
    const before = b.yaw
    for (let i = 0; i < 150; i++) {
      s.tick(dt)
      assert.equal(b.role, 'wait')
      gesture = Math.max(gesture, b.halt)
      drift = Math.max(drift, Math.abs(wrap(before - b.yaw)))
    }
    assert.ok(drift < 0.001 && b.speed < 0.001, mode + ' drift ' + drift)
    assert.ok(gesture > 0.98 && b.halt === 0)
    const rel = wrap(heading(b.pose!, s.truth) - b.yaw)
    const head = wrap(b.look - b.yaw)
    assert.ok(Math.abs(head) > 65 * radians && Math.abs(head) < 88 * radians)
    if (Math.abs(rel) < 159 * radians) assert.equal(Math.sign(head), Math.sign(rel))
    const pose = point(b.pose!)
    for (let i = 0; i < 15; i++) {
      s.yaw = wrap(s.yaw + 0.11)
      s.tick(dt)
    }
    assert.ok(dist(pose, b.pose!) < 1e-4)
    assert.ok(Math.abs(wrap(b.yaw - before)) < 0.001)
    for (let i = 0; i < 27; i++) {
      stepInput(s, dt)
      assert.ok(Math.abs(wrap(b.yaw - before)) < Math.PI / 2)
      assert.equal(b.invite, 0, '刚等过用户，无需再一次招手')
    }
    assert.ok(dist(b.pose!, pose) > 0.35)
  }
})

test('后方跨越 ±π 时不左右甩头，用户站到身侧时转向相应方向', () => {
  for (const side of [-1, 1]) {
    const s = new Simulator('aquarium'),
      b = s.escort
    b.yaw = 0
    b.look = 0
    const a = b.pose!
    for (let i = 0; i < 100; i++) {
      // Standing 2.5 m away. Dither across the mathematical seam.
      const offset = i < 25 ? side * 0.55 : 0.021 * (i % 2 ? 1 : -1)
      s.truth.x = a.x + 2.5 * Math.sin(offset)
      s.truth.z = a.z + 2.5 * Math.cos(offset)
      const prev = b.look
      b.step(s, dt)
      assert.ok(Math.abs(wrap(b.look - prev)) < 3.43 * dt)
      assert.ok(Math.abs(b.yaw) < 1e-6)
      if (i > 20) assert.ok(side * wrap(b.look - b.yaw) > 1.31)
    }
    for (let i = 0; i < 45; i++) {
      s.truth.x = a.x - side * 2.5
      s.truth.z = a.z
      b.step(s, dt)
    }
    assert.ok(side * wrap(b.look - b.yaw) < -1.3)
  }
})

test('挥手按实际用时推进，行走加速不加速招呼', () => {
  for (const speed of [1, 2, 4, 8]) {
    const s = new Simulator('aquarium'),
      b = s.escort
    for (let i = 0; i < 30 * speed; i++) s.tick(dt, undefined, dt / speed)
    assert.ok(b.waving)
    assert.ok(Math.abs(b.clock - 1) < 0.001)
    for (let i = 0; i < 55 * speed; i++) s.tick(dt, undefined, dt / speed)
    assert.equal(b.waving, false)
  }
})

test('导游在长直段回看和招手，靠近弯道时改为指路，讲解时保持站位', () => {
  for (const mode of ['demo', 'aquarium'] as const) {
    const s = new Simulator(mode),
      b = s.escort
    guideAction('begin', s)
    let body = 0,
      still = 0,
      invites = 0,
      stopCount = 0,
      pointing = 0
    for (let i = 0; i < 9000; i++) {
      const yaw = b.yaw,
        glance = b.invite > 0.8,
        floor = b.pose?.floor
      stepInput(s, dt)
      const same = floor !== undefined && b.pose?.floor === floor
      const turn = same ? Math.abs(wrap(b.yaw - yaw)) : 0
      assert.ok(turn <= dt * 3.73)
      body += turn
      if (b.speed < 0.2) still += turn
      if (b.invite > 0.8 && !glance) {
        invites++
        assert.equal(b.role, 'lead')
        assert.equal(b.turnSide, 0)
      }
      if (b.turnSide && b.gesture > 0.8) pointing++
      if (!enRoute(s)) {
        stopCount++
        for (let k = 0; k < 120; k++) {
          if (k === 51) s.yaw = wrap(s.yaw + 2.8)
          const last = b.yaw
          s.tick(dt)
          if (k > 50) assert.ok(Math.abs(wrap(last - b.yaw)) < 0.001)
        }
        assert.ok(b.gesture > 0.95)
        if (!guideAction('next', s)) break
      }
    }
    assert.equal(stopCount, mode === 'demo' ? 5 : 6)
    assert.ok(invites >= 4)
    assert.ok(pointing >= 25, '导览路线要有足够长的手势预告')
    assert.ok(still < 2.2, mode + ' still ' + still)
    assert.ok(body < (mode === 'demo' ? 30 : 26), mode + ' turn ' + body)
  }
})
