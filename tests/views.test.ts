import { stepInput, enRoute } from '../scripts/step-input'
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { StayDetector, type Reading } from '../src/core/memory'
import { Simulator } from '../src/core/simulator'
import { Sensor } from '../src/core/localization'
import { trialMemory, trialStops } from '../src/core/feedback'
import { guideAction } from '../src/core/tour'
import { catalogue, dist, nearest } from '../src/core/mall'
import { visible, walkable } from '../src/core/geometry'
import { ConfirmView, describe, width, height, passes, rankView } from '../src/vision/panorama'
import { readBank, inFrame, stations } from '../src/vision/views'
import { sightline } from '../src/scene/arrival'

const place = catalogue.get('1-west')!
const look: Reading = { place, time: 0, score: 0.94, source: 'view' }
const offset = Array.from({ length: 24 }, (_, i) => ({
  floor: 1,
  x: place.x + 3.72 * Math.cos((i / 12) * Math.PI),
  z: place.z + 3.72 * Math.sin((i / 12) * Math.PI),
})).find((p) => walkable(p) && visible(p, place) && dist(nearest(p)!, p) > 2.8)!

test('现场画面与当前楼层的参考库匹配，空白图、相似并列和背向拒绝', () => {
  const bank = readBank(readFileSync('public/vision/views.u8'))
  assert.equal(bank.length, 8)
  assert.throws(() => readBank(new Uint8Array(8)))
  assert.equal(describe(new Uint8ClampedArray(width * height * 4)), undefined)
  for (const p of stations) {
    const current = bank[p.floor]
    const v = current.filter((r) => r.id === p.id)
    const result = rankView(v[2].vector, current)!
    assert.equal(result.id, p.id)
    assert.equal(result.score, 1)
    assert.ok(!passes(rankView(v[2].vector, [v[2], { ...v[2], id: 'almost' }])))
    const view = sightline(p, 1)!
    assert.ok(inFrame(p, p, view.yaw, view.pitch), p.id)
    assert.ok(!inFrame(p, { ...p, floor: (p.floor + 1) % 8 }, view.yaw, view.pitch))
    assert.ok(!inFrame(p, p, view.yaw + 1.1, view.pitch))
  }
})
test('连续独立观测须同名、不超时，按时序重置，瞬间转头不算到访', () => {
  const pair = new ConfirmView()
  for (const [t, id, ok] of [
    [0, '1-west', false],
    [0.01, '1-west', false],
    [0.5, '1-east', false],
    [1, '1-east', true],
    [2.7, '1-east', false],
    [3.2, undefined, false],
    [3.7, '1-east', false],
    [4.2, '1-east', true],
  ] as const)
    assert.equal(pair.accept(id, t), ok)
  pair.reset()
  assert.equal(pair.accept('1-east', 4.7), false)
})
test('原地等待可与转头重叠，移动要重新计时，画面只提供地点而不更新坐标', () => {
  assert.ok(offset)
  const detector = new StayDetector()
  assert.equal(detector.advance(offset, 0, 2.25), undefined)
  assert.equal(detector.advance(offset, 0, 0.7, look), undefined)
  assert.equal(detector.advance(offset, 0, 0.05, look)?.target.id, place.id)
  detector.reset()
  detector.advance(offset, 0, 2.86)
  detector.advance(offset, 1.23, 0.1, look)
  assert.equal(detector.advance(offset, 0, 0.77, look), undefined)
  assert.equal(detector.advance(offset, 0, 0.88, look)?.target.id, place.id)
  const sim = new Simulator('personal', offset)
  const before = { ...sim.pos }
  assert.ok(sim.observe(look))
  assert.deepEqual(sim.pos, before)
  assert.equal(sim.tracker.visualFixes, 0)
})
test('加速时先记为附近的停留，可在同一停留中被确认，保留用户起过名的旧记录', () => {
  const sim = new Simulator('personal', offset)
  const d = sim.detector
  d.advance(offset, 0, 6.1)
  assert.equal(d.advance(offset, 0, 0.05, look)?.target.id, place.id)
  assert.equal(d.advance(offset, 0, 0.05, { ...look, place: catalogue.get('1-east')! }), undefined)
  for (const named of [false, true]) {
    const s = new Simulator('personal', offset)
    // An established pause may only replace its own unedited temporary point.
    Object.assign(s, { movedSinceMemory: 4 })
    for (let i = 0; i < 122; i++) s.tick(0.05)
    assert.equal(s.memory[0].evidence, 'pause')
    if (named) s.addAlias(s.memory[0].id, '等朋友的位置')
    s.observe({ ...look, time: s.time })
    s.tick(0.05)
    assert.equal(s.memory[0].id, place.id)
    assert.equal(s.memory.length, named ? 2 : 1)
    if (named) assert.ok(s.memory.some((m) => m.note === '等朋友的位置' || m.name === '等朋友的位置'))
  }
})
test('8 倍速下两次相机采样之间保持识别结果，走开时立即取消', () => {
  const s = new Simulator('personal', offset)
  s.settings.speed = 8
  s.observe(look)
  for (let i = 0; i < 89; i++) s.tick(0.05)
  assert.equal(s.reading?.place.id, place.id)
  s.tick(0.05, { x: 1, z: 0 })
  assert.ok(!s.reading)
})
test('识别失败时对照体验仍可继续，不从当前导览目标补写记忆', () => {
  const s = new Simulator('demo')
  s.settings.noise = 'high'
  s.settings.anchors = false
  s.sensor = new Sensor(20261216)
  assert.ok(s.escort.begin(s, trialStops(s)))
  for (let j = 0; enRoute(s) && j < 3200; j++) stepInput(s, 0.05)
  assert.equal(trialMemory(s), 'waiting')
  assert.equal(guideAction('next', s), false)
  s.time = s.arrivedAt + 6.51
  assert.equal(trialMemory(s), 'missed')
  assert.ok(guideAction('next', s))
  assert.ok(!s.memory.some((p) => p.id === place.id))
})
