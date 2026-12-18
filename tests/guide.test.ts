import { stepInput, enRoute } from '../scripts/step-input'
import test from 'node:test'
import assert from 'node:assert/strict'
import { Simulator } from '../src/core/simulator'
import { byId, heading, wrap, dist, point } from '../src/core/mall'
import { visible, walkable } from '../src/core/geometry'
import { guideAction, itinerary, story } from '../src/core/tour'
import { interpret, type Turn } from '../src/core/dialogue'
import { encode, decode } from '../src/core/storage'

test('机器人识别明确的陪同和导览请求，保留多轮候选，评价与询问不会移动', () => {
  const s = new Simulator()
  const request = (q: string, last?: Turn) =>
    interpret(q, {
      pos: s.pos,
      policy: 'fast',
      goal: s.goal,
      trailLength: 1,
      chapter: -1,
      running: false,
      memory: s.memory,
      last,
    })
  for (const [q, suit] of [
    ['导游，换上蓝色披风', 'manta'],
    ['导游，换上蝠鲼铠甲', 'manta'],
    ['换成猎隼披风', 'falcon'],
    ['机器人，换回雪鸮款装甲', 'alloy'],
    ['换回赤隼', 'falcon'],
    ['机器人，换成银翼吧', 'alloy'],
    ['给导游换上红披风', 'falcon'],
    ['把导游的披风换成澜鳐', 'manta'],
  ] as const) {
    const t = request(q)
    assert.equal(t.guide, suit, q)
    const preview = new Simulator()
    assert.ok(guideAction(t.guide!, preview))
    assert.equal(preview.escort.suit, suit)
    assert.ok(preview.escort.active && !preview.moving)
  }
  for (const q of [
    '导游这件披风真好看',
    '我喜欢蓝色披风',
    '导游不要换上红披风',
    '去买红披风',
    '这件蓝色披风多少钱',
    '我想看蝠鲼',
    '把目的地换成蝠鲼',
    '导游不要换成雪鸮铠甲',
    '可以看一下银翼吗',
  ])
    assert.equal(request(q).guide, undefined, q)
  for (const q of ['叫导游', '请导游陪我走走', '机器人，你好', '请一个机器人导游'])
    assert.equal(request(q).guide, 'welcome', q)
  for (const q of ['带我参观', '导游，带我逛一圈', '开始导览', '机器人可以陪我逛逛吗'])
    assert.equal(request(q).guide, 'begin', q)
  for (const q of ['结束导览', '导游，不用跟了', '不要机器人导游', '机器人别跟着我了', '导游不要再跟着我了'])
    assert.equal(request(q).guide, 'dismiss', q)
  for (const q of [
    '不要带我参观',
    '机器人挺好看的',
    '这个导游很酷',
    '导游，二楼书店在哪里',
    '导游先等一下',
    '不用坐扶梯',
  ])
    assert.equal(request(q).guide, undefined, q)
  const r = request('请导游带我去有铃铛标志的店')
  assert.equal(r.guide, 'join')
  assert.equal(r.location?.id, '1-s3')
  const a = request('机器人带我去书店')
  assert.ok(a.options?.length)
  assert.equal(request('第二个', a).location?.id, a.options[1].id)
  assert.equal(request('第二个', a).guide, 'join')
  assert.equal(request('机器人，介绍一下这里').guide, 'explain')
  assert.equal(request('机器人下一站').guide, 'next')
  assert.equal(request('导游，二楼书店在哪里').action, 'where')
  assert.equal(request('继续带路').action, undefined, '尚未选择目的地')
  assert.ok(s.navigate(r.location!))
  assert.equal(request('导游，等一下').action, 'pause')
  assert.equal(request('继续带路').action, 'resume')
  assert.equal(s.escort.active, false)
})
test('五站导览途中连续跟随、过弯、换层，导游不修改佩戴者的步态、估计和记忆', () => {
  const s = new Simulator(),
    t = new Simulator()
  const list = itinerary(s.pos)
  assert.ok(guideAction('begin', s))
  for (const id of list) {
    const dest = byId.get(id)!
    const bot = s.escort
    assert.equal(s.goal?.id, id)
    assert.ok(story(dest))
    assert.ok(t.navigate(dest))
    assert.equal(guideAction('next', s), false)
    let seen = 0,
      total = 0
    for (let i = 0; i < 4500 && enRoute(s); i++) {
      const prev = bot.pose
      stepInput(s, 0.05)
      stepInput(t, 0.05)
      assert.deepEqual(point(s.truth), point(t.truth))
      assert.equal(s.yaw, t.yaw)
      if (s.transfer) {
        assert.equal(bot.pose, undefined)
        continue
      }
      const b = bot.pose
      assert.ok(b && b.floor === s.truth.floor && walkable(b))
      if (prev && prev.floor === b.floor) assert.ok(dist(b, prev) < 0.131 && visible(prev, b, 0.16))
      assert.ok(dist(b, s.truth) > 0.76)
      total++
      if (
        Math.abs(wrap(heading(s.truth, b) - s.yaw)) < 0.8 &&
        dist(s.truth, b) < 3.65 &&
        visible(b, s.truth, 0.15)
      )
        seen++
    }
    assert.ok(total && seen / total > 0.79, id + ' ' + seen + '/' + total)
    assert.equal(s.reached?.id, id)
    assert.equal(
      s.memory.some((m) => m.id === id),
      false,
    )
    for (let i = 0; i < 90; i++) {
      s.tick(0.05)
      t.tick(0.05)
    }
    assert.deepEqual(point(s.pos), point(t.pos))
    assert.equal(s.memory[0].id, id)
    assert.deepEqual(
      s.memory.map((m) => m.id),
      t.memory.map((m) => m.id),
    )
    assert.equal(bot.role, 'show')
    assert.ok(bot.gesture > 0.9)
    assert.ok(bot.pose && dist(s.truth, bot.pose) > 1.3)
    const after = decode(encode(s), s.mode)
    assert.equal(after.escort.current, id)
    assert.equal(after.reached?.id, id)
    assert.equal(guideAction('next', s), id !== list.at(-1))
  }
})
test('暂停时导游等候，换目标、取消、关闭、损坏记录均不会误续导览', () => {
  const s = new Simulator('personal')
  const b = s.escort
  guideAction('begin', s)
  for (let i = 0; i < 60; i++) stepInput(s, 0.05)
  for (let i = 0; i < 70; i++) s.tick(0.05)
  assert.equal(b.role, 'wait')
  assert.equal(b.speed, 0)
  const data = encode(s),
    restored = decode(data, s.mode)
  assert.equal(restored.escort.current, '1-west')
  assert.equal(restored.moving, false)
  assert.equal(restored.escort.active, true)
  assert.equal(restored.goal?.id, s.goal?.id)
  assert.equal(decode(data.replace('2-s6', 'absent'), s.mode).escort.pending, false)
  assert.equal(decode(data.replace('"index":0', '"index":200'), s.mode).escort.pending, false)
  s.navigate(byId.get('1-s3')!)
  assert.ok(b.active && !b.pending)
  guideAction('dismiss', s)
  assert.ok(!b.active && !b.pose)
  assert.ok(s.goal && !s.moving)
  guideAction('begin', s)
  s.cancel()
  assert.equal(b.pending, false)
})

test('三套铠甲逐馆保留，换装不改路线，存档中的陌生款式自动回到默认款', () => {
  for (const venue of ['demo', 'aquarium'] as const) {
    const s = new Simulator(venue)
    const standard = s.sea ? 'manta' : 'falcon'
    assert.equal(s.escort.appearance(s.truth.floor), standard)
    guideAction('begin', s)
    const before = [s.goal?.id, s.escort.current, s.moving]
    for (const suit of ['alloy', 'falcon', 'manta'] as const) {
      s.escort.suit = suit
      const copy = decode(encode(s), s.mode)
      assert.equal(copy.escort.appearance(copy.truth.floor), suit)
      assert.deepEqual([s.goal?.id, s.escort.current, s.moving], before)
    }
    guideAction('dismiss', s)
    assert.equal(decode(encode(s), s.mode).escort.suit, 'manta')
    const restored = decode(encode(s).replace('"suit":"manta"', '"suit":"bad"'), s.mode)
    assert.equal(restored.escort.appearance(s.truth.floor), standard)
  }
})

test('两馆迎接时完整留出肩宽，等待和调整窗口不会触发回追或跳位', () => {
  for (const mode of ['demo', 'aquarium'] as const)
    for (const halfView of [0.48, 0.525, 0.86]) {
      const s = new Simulator(mode)
      const bot = s.escort
      bot.fitToView(halfView)
      if (!bot.active) guideAction('welcome', s)
      const yaw = s.yaw
      s.tick(0.04)
      assert.ok(bot.pose && bot.waving)
      const spawn = point(bot.pose)
      assert.ok(dist(s.truth, spawn) > 3 && dist(s.truth, spawn) < 3.35)
      const angle = Math.abs(wrap(heading(s.truth, spawn) - s.yaw))
      assert.ok(angle > 0.1 && angle + 0.21 < halfView)
      bot.fitToView(halfView < 0.6 ? 0.86 : 0.48)
      for (let i = 0; i < 105; i++) {
        s.tick(0.05)
        assert.ok(bot.pose && dist(bot.pose, spawn) < 0.001)
        assert.equal(s.yaw, yaw)
        assert.ok(bot.role === 'wait' || bot.role === 'meet')
      }
      assert.equal(bot.waving, false)
    }
})

test('西侧长椅挡住首选站位时，导游从可通过的一侧绕开佩戴者', () => {
  for (const [from, to] of [
    ['4-s4', '4-benchWest'],
    ['5-s2', '5-benchWest'],
  ]) {
    for (const hz of [15, 60]) {
      const origin = byId.get(from)!,
        bench = byId.get(to)!
      const s = new Simulator('personal', origin)
      s.yaw = heading(origin, bench)
      assert.ok(s.escort.begin(s, [to]))
      for (let i = 0; i < 180 * hz && enRoute(s); i++) stepInput(s, 1 / hz)
      assert.equal(s.reached?.id, to)
      for (let i = 0; i < Math.ceil(4.5 * hz); i++) {
        stepInput(s, 1 / hz)
        const pose = s.escort.pose
        assert.ok(pose && walkable(pose) && dist(pose, s.truth) > 0.9, from + ' ' + hz)
      }
      assert.equal(s.escort.role, 'show')
      assert.ok(s.escort.pose && dist(s.escort.pose, s.truth) > 1.85, to + ' ' + hz)
    }
  }
})
