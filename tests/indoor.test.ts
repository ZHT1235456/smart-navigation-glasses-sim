import { stepInput, enRoute } from '../scripts/step-input'
import test from 'node:test'
import assert from 'node:assert/strict'
import { floors, byId, dist, places, point, type Pose, level } from '../src/core/mall'
import { visible, walkable, move } from '../src/core/geometry'
import { Tracker, Sensor, metrics, sample } from '../src/core/localization'
import { remember, StayDetector } from '../src/core/memory'
import { DEMO_GOAL, DEMO_START, Simulator } from '../src/core/simulator'
import { plan, stats, policies } from '../src/core/route'
import { encode, decode, restart } from '../src/core/storage'
import { checkPath } from './check-path'

const book = byId.get('2-s6')!,
  cinema = byId.get('5-s2')!
const advance = (s: Simulator, t: number) => {
  for (let i = 0; i < Math.round(t * 20); i++) s.tick(0.05)
}
function finish(s: Simulator) {
  for (let i = 0; i < 5400 && enRoute(s); i++) stepInput(s, 0.05)
  s.tick(0.05)
  assert.ok(!s.moving && s.reached && !s.goal)
}

test('六层目录、微型展位和通行边界一致', () => {
  assert.equal(floors.length, 6)
  assert.equal(level(0), 'B1')
  assert.equal(places.length, 216)
  assert.equal(places.filter((p) => p.room).length, 96)
  assert.equal(byId.size, places.length)
  assert.ok(places.every((p) => walkable(p)))
  const west = { x: -16, z: 1, floor: 1 }
  for (const floor of [0, 1, 2, 3, 4, 5]) assert.equal(walkable({ ...west, floor }), [2, 4].includes(floor))
  assert.ok(!visible({ x: -30, z: 1, floor: 1 }, { x: -4, z: 1, floor: 1 }))
  assert.ok(visible({ x: -30, z: 1, floor: 2 }, { x: -4, z: 1, floor: 2 }))
  const wall = move({ x: -25, z: -10, floor: 1 }, 0, 18)
  assert.ok(wall.z < 0 && walkable(wall))
  assert.equal(plan(DEMO_START, { floor: 9, x: 1, z: 1 }).length, 0)
})
test('跨层 A* 与 Dijkstra 一致，扶梯只跨相邻层，直梯或扶梯偏好有效', () => {
  for (const policy of policies) {
    for (const to of [book, cinema, byId.get('2-escalatorWest')!, byId.get('0-gate')!]) {
      for (const from of [DEMO_START, byId.get('1-escalatorWest')!]) {
        const p = plan(from, to, policy)
        checkPath(p, from, to, policy)
        assert.ok(Math.abs(stats(p).seconds - stats(plan(from, to, policy, true)).seconds) < 1e-6)
      }
    }
  }
  const a = byId.get('1-escalatorWest')!,
    b = byId.get('2-escalatorWest')!
  assert.ok(stats(plan(a, b)).seconds < stats(plan(a, b, 'lift')).seconds)
})
test('停留判定忽略路过、短暂停顿和跨层同名招牌，离开后可再次到访', () => {
  const d = new StayDetector()
  const p = point(DEMO_GOAL)
  const obs = { place: DEMO_GOAL, time: 0, score: 0.99, image: 'thumbnail' }
  for (let i = 0; i < 50; i++) assert.equal(d.advance(p, 1.4, 0.1, obs), undefined)
  assert.equal(d.advance(p, 0, 1.6, obs), undefined)
  assert.equal(d.advance(p, 0, 0.05, obs)?.evidence, 'sight')
  assert.equal(d.advance(p, 0, 30, obs), undefined)
  d.advance(DEMO_START, 1, 1)
  const far = { ...p, floor: 2 }
  assert.equal(d.advance(far, 0, 2, obs), undefined)
  d.advance(DEMO_START, 1, 1)
  assert.equal(d.advance(p, 0, 2.99), undefined)
  assert.equal(d.advance(p, 0, 0.01)?.evidence, 'stay')
  const m = remember(remember([], DEMO_GOAL, 21, 'sight', 'a'), DEMO_GOAL, 32)
  assert.deepEqual([m.length, m[0].visits, m[0].photo], [1, 2, 'a'])
})
test('从仅乘直梯改成仅乘扶梯，按新偏好返回并能恢复存档', () => {
  const s = new Simulator()
  s.setPolicy('lift')
  assert.ok(s.navigate(cinema))
  finish(s)
  s.setPolicy('escalator')
  assert.ok(s.backtrack())
  assert.equal(s.retracing, false)
  const resumed = decode(encode(s), 'demo')
  assert.equal(resumed.settings.policy, 'escalator')
  assert.ok(resumed.goal)
  checkPath(resumed.route, resumed.pos, resumed.goal, 'escalator')
  finish(resumed)
  assert.equal(resumed.truth.floor, 1)
  assert.ok(dist(resumed.truth, DEMO_START) < 0.55)
})
test('长时间驻足自动记录，无移动不重复记录', () => {
  const s = new Simulator()
  s.cancel()
  advance(s, 20)
  assert.equal(s.memory.length, 1)
  // The eastbound path now passes an identified seating area. Walk north
  // to check the fallback for a pause with no named destination nearby.
  for (let i = 0; i < 68; i++) s.tick(0.05, { x: 0, z: -1 })
  advance(s, 6.5)
  assert.equal(s.memory.length, 2)
  assert.equal(s.memory[0].evidence, 'pause')
  advance(s, 55)
  assert.equal(s.memory[0].visits, 1)
})
test('连续到店、自动记忆、跨层与原路返回', () => {
  const s = new Simulator()
  assert.equal(s.memory.length, 1)
  assert.ok(s.navigate(DEMO_GOAL))
  for (let i = 0; i < 50; i++) stepInput(s, 0.05)
  const saved = point(s.truth)
  advance(s, 1)
  assert.deepEqual(s.truth, saved)
  finish(s)
  advance(s, 3.4)
  assert.equal(s.memory[0].id, DEMO_GOAL.id)
  s.navigate(book)
  finish(s)
  advance(s, 3.3)
  assert.equal(s.memory[0].id, book.id)
  assert.ok(s.memory.some((m) => m.id === DEMO_GOAL.id))
  assert.ok(s.backtrack())
  assert.ok(s.retracing)
  finish(s)
  assert.ok(dist(s.truth, DEMO_START) < 0.15 && s.truth.floor === 1)
})
test('手动偏离路线，松开方向键停步，重新规划后继续指引', () => {
  const s = new Simulator()
  assert.ok(s.navigate(DEMO_GOAL))
  for (let i = 0; i < 80; i++) stepInput(s, 0.05)
  for (let i = 0; i < 32; i++) s.tick(0.05, { x: 0, z: 1 })
  s.tick(0.05)
  assert.equal(s.moving, false)
  assert.equal(s.goal?.id, DEMO_GOAL.id)
  finish(s)
})
test('相同机位重复识别只校正一次，定位拒绝跨层或离群观测', () => {
  const s = new Simulator('personal', DEMO_GOAL)
  const image = 'data:image/png;base64,AA=='
  const obs = { place: DEMO_GOAL, time: 0, score: 0.99, image }
  const fix = { id: DEMO_GOAL.id, sigma: 0.13, offset: { x: 0.01, z: 0.02 } }
  for (let i = 0; i < 40; i++) {
    s.observe({ ...obs, time: s.time }, fix)
    s.tick(0.05)
  }
  assert.equal(s.tracker.fixes, 1)
  assert.equal(s.memory.length, 1)
  assert.equal(s.memory[0].evidence, 'sight')
  assert.equal(s.memory[0].photo, image)
  const before = point(s.pos)
  for (const f of [
    { ...fix, id: book.id },
    { ...fix, offset: { x: 100, z: 100 } },
    { ...fix, sigma: 0 },
    { ...fix, offset: { x: NaN, z: 0 } },
  ]) {
    assert.ok(!s.tracker.correct(f))
  }
  assert.deepEqual(s.pos, before)
  assert.equal(s.tracker.rejected, 4)
})
test('同一合成观测流下可复现实验，不把通道投影反馈到步长', () => {
  const run = (seed: number) => {
    const sensor = new Sensor(seed),
      t = new Tracker(DEMO_START)
    const rows = []
    let from: Pose = point(DEMO_START)
    for (const q of plan(DEMO_START, DEMO_GOAL).slice(1)) {
      const first = from,
        n = Math.ceil(dist(q, first) / 0.66)
      for (let i = 1; i <= n; i++) {
        const to = {
          x: first.x + ((q.x - first.x) * i) / n,
          z: first.z + ((q.z - first.z) * i) / n,
          floor: 1,
        }
        t.update(sensor.step(from, to, 'normal'))
        rows.push(sample(i, to, t))
        assert.ok(t.variance > 0 && Number.isFinite(t.variance) && walkable(t.estimate))
        from = to
      }
    }
    return [metrics(rows, 8).rmse, metrics(rows, 9).rmse]
  }
  const [raw, fusion] = run(55)
  assert.ok(fusion < raw)
  assert.deepEqual(run(55), [raw, fusion])
})
test('恢复时保留已访地点、偏好和目的地，保持静止并拒绝损坏位置', () => {
  const s = new Simulator()
  s.settings.speed = 4
  s.navigate(cinema)
  for (let i = 0; i < 40; i++) stepInput(s, 0.05)
  const t = decode(encode(s), 'demo')
  assert.ok(!t.moving)
  assert.deepEqual(t.goal, s.goal)
  assert.deepEqual(t.memory, s.memory)
  assert.equal(t.settings.speed, 4)
  assert.deepEqual(t.truth, s.truth)
  assert.equal(restart(t).memory.length, t.memory.length)
  assert.throws(() => decode('{"pos":{"floor":99,"x":0,"z":0}}', 'demo'))
})
test('视觉与合成校正可独立启用，关闭定位校正仍会自动记住店招', () => {
  for (const visual of [false, true])
    for (const anchors of [false, true]) {
      const s = new Simulator('personal', DEMO_GOAL)
      s.settings.anchors = anchors
      s.settings.visual = visual
      const id = DEMO_GOAL.id
      const fix = { id, sigma: 0.17, offset: { x: 0.01, z: 0.01 } }
      s.tracker.update({ length: 0, angle: 0, sigma: 0.1, fix }, anchors)
      for (let j = 0; j < 38; j++) {
        s.observe({ place: DEMO_GOAL, image: 'data:image/png;base64,AA==', time: s.time, score: 0.99 }, fix)
        s.tick(0.05)
      }
      assert.equal(s.memory[0].evidence, 'sight')
      assert.equal(s.memory[0].id, id)
      const row = sample(s.time, s.truth, s.tracker)
      assert.equal(row.length, 14)
      assert.equal(row[10], row[11] + row[12])
      assert.equal(row[11], Number(anchors))
      assert.equal(row[12], Number(visual))
      assert.equal(row[13], 0)
      assert.deepEqual(decode(encode(s), 'personal').settings, s.settings)
    }
})
