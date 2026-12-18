import { stepInput, enRoute } from '../scripts/step-input'
import assert from 'node:assert/strict'
import test from 'node:test'
import { interpret, type Turn } from '../src/core/dialogue'
import { Simulator } from '../src/core/simulator'
import { dist, places, wrap, heading } from '../src/core/mall'
import { remember, PHOTO_LIMIT } from '../src/core/memory'
import { decode, encode } from '../src/core/storage'
import { arrivalTurn, landmarkVisit } from '../src/scene/arrival'
import { decks } from '../src/core/layout'

function ask(sim: Simulator, text: string, last?: Turn) {
  return interpret(text, {
    pos: sim.pos,
    goal: sim.goal,
    policy: sim.settings.policy,
    memory: sim.memory,
    running: sim.moving,
    trailLength: sim.trail.length,
    last,
  })
}

test('从入口按中文指令游览两层玻璃桥、花园、展台与地铁门厅', () => {
  const sim = new Simulator('demo')
  const stops = [
    ['去二楼西庭玻璃连桥', '2-west'],
    ['去三楼东庭花园', '3-east'],
    ['去四楼西庭玻璃连桥', '4-west'],
    ['带我去花艺展廊', '1-display12'],
    ['去有金色圆环的喷泉', '1-west'],
    ['带我去有折纸飞鸟的水池', '0-west'],
    ['去地铁连廊口', '0-gate'],
  ]
  for (const [input, id] of stops) {
    const turn = ask(sim, input)
    assert.equal(turn.action, 'go', input)
    const place = turn.location
    assert(place)
    assert.equal(place.id, id, input)
    assert(sim.navigate(place))
    for (let i = 0; i < 30 * 240 && enRoute(sim); i++) stepInput(sim, 1 / 30)
    assert.equal(sim.reached?.id, id, input)
    assert.equal(sim.truth.floor, place.floor, input)
    assert(dist(sim.truth, place) < 1.2, input)
    for (let i = 0; i < 30 * 4; i++) sim.tick(1 / 30)
    assert.equal(sim.memory[0].id, id, input)
  }
  assert.deepEqual(
    sim.memory.slice(0, stops.length).map((m) => m.id),
    stops.map(([, id]) => id).reverse(),
  )
  const recent = ask(sim, '刚才有折纸飞鸟的水池在哪一层')
  assert.equal(recent.action, 'where')
  assert.equal(recent.location?.id, '0-west')
  assert(recent.say.includes('B1'))
  assert.equal(ask(sim, '带我过去', recent).location?.id, '0-west')
  assert.equal(ask(sim, '带我回刚才有金色圆环的喷泉').location?.id, '1-west')
})

test('地标外观能区分重名中庭，按楼层、换层偏好和实际记忆筛选', () => {
  const sim = new Simulator('demo')
  for (const [q, id] of [
    ['我想去有飞鸟的水景', '0-west'],
    ['导航到有山水灯柱的西庭光瀑', '0-west'],
    ['去金色环形装置那边', '1-west'],
    ['找最近的喷泉', '1-west'],
    ['去二楼那座透明的桥', '2-west'],
    ['带我到三楼有蓝色环灯的花园', '3-east'],
  ])
    assert.equal(ask(sim, q).location?.id, id, q)
  assert.equal(ask(sim, '去有折纸飞鸟的水池，不走扶梯').preference, 'lift')
  const bridge = ask(sim, '想去能看到喷泉的玻璃桥')
  assert.deepEqual(bridge.options?.map((p) => p.floor).sort(), [2, 4])
  assert.equal(ask(sim, '四楼', bridge).location?.id, '4-west')
  assert.deepEqual(
    ask(sim, '蓝色环灯在哪里')
      .options?.map((p) => p.floor)
      .sort(),
    [1, 2, 3, 4, 5],
  )
  for (const q of [
    '去一楼有纸鹤的水池',
    '去地下一层蓝色环灯边的花园',
    '带我回刚才的喷泉',
    '带我回有折纸飞鸟的地方',
    '不想去有山水灯柱的地方',
  ]) {
    const answer = ask(sim, q)
    assert.equal(answer.location, undefined, q)
    assert.equal(answer.options, undefined, q)
  }
})

test('评价景物不会启动导航，带地点描述的请求和询问仍能响应', () => {
  const sim = new Simulator('demo')
  for (const q of [
    '这些折纸飞鸟真好看',
    '那个金色圆环很漂亮',
    '我喜欢这里的喷泉',
    '好喜欢刚才去过的玻璃桥',
    '三楼花园的蓝色环灯真美',
  ]) {
    const reply = ask(sim, q)
    assert.equal(reply.action, undefined, q)
    assert.equal(reply.location, undefined, q)
    assert.equal(reply.options, undefined, q)
  }
  const request = ask(sim, '带我去那个很好看的喷泉')
  assert.equal(request.action, 'go')
  assert.equal(request.location?.id, '1-west')
  const question = ask(sim, '漂亮的折纸飞鸟在几楼')
  assert.equal(question.action, 'where')
  assert.equal(question.location?.id, '0-west')
  assert.equal(ask(sim, '金色圆环的喷泉哪一层').action, 'where')
})

test('地标、展台与门厅只在到达时转动视线，来向相反也不在桥上回头', () => {
  let count = 0
  for (const p of places) {
    const bridge = p.id.endsWith('-west') && decks[p.floor].bridge
    const display = p.id.match(/-display(\d+)$/)
    const scenic = (p.kind === 'gate' && !p.room) || /-(east|west)$/.test(p.id) || !!display
    if (!scenic) {
      assert.equal(arrivalTurn(p, 0, 0), undefined, p.id)
      continue
    }
    count++
    for (const incoming of [-Math.PI + 0.01, -Math.PI / 2, 0.31, Math.PI / 2, Math.PI - 0.01]) {
      const turn = arrivalTurn(p, incoming, 0.07)
      assert(turn)
      let prev = turn.step(0)
      assert(Math.abs(wrap(prev.yaw - incoming)) < 1e-7)
      assert.equal(prev.pitch, 0.07)
      for (let frame = 1; frame < 120 && !prev.done; frame++) {
        const dt = frame % 5 === 0 ? 0.096 : 0.016
        const cur = turn.step(dt)
        assert(Math.abs(wrap(cur.yaw - prev.yaw)) <= (dt * 2 * Math.PI) / 3 + 1e-6)
        assert(Math.abs(cur.pitch - prev.pitch) <= (dt * Math.PI) / 3 + 1e-6)
        prev = cur
      }
      assert(prev.done)
      assert.deepEqual(turn.step(0.1), prev)
      assert(Math.abs(prev.pitch) < 0.5)
      if (bridge) {
        assert(Math.sin(incoming) * Math.sin(prev.yaw) > 0)
        assert(prev.pitch < -0.26)
      }
      if (display) {
        const island = decks[p.floor].blocks[Number(display[1])]
        assert(Math.abs(wrap(prev.yaw - heading(p, island))) < 1e-6)
      }
    }
  }
  assert.equal(count, 38)
})

test('地标小图须先有停留记忆并朝向地标，手动环顾、跨层和行走时都不误拍', () => {
  let count = 0
  for (const p of places) {
    const final = arrivalTurn(p, 0.31, 0.12)?.step(6)
    if (!final) continue
    const sim = new Simulator('personal', p)
    sim.yaw = final.yaw
    assert.equal(landmarkVisit(sim, final.pitch), undefined)
    sim.memory = remember([], p, 3000)
    assert.equal(landmarkVisit(sim, final.pitch), undefined)
    sim.detector.id = p.id
    sim.detector.recorded = true
    assert.equal(landmarkVisit(sim, final.pitch), sim.memory[0], p.id)
    sim.yaw = wrap(final.yaw + Math.PI / 2)
    assert.equal(landmarkVisit(sim, final.pitch), undefined, p.id)
    sim.yaw = final.yaw
    assert.equal(landmarkVisit(sim, final.pitch + 0.62), undefined, p.id)
    sim.tick(0.02, { x: 1, z: 0 })
    assert.ok(sim.moving)
    assert.equal(landmarkVisit(sim, final.pitch), undefined, p.id)
    sim.tick(0.02)
    sim.memory[0].floor = (p.floor + 1) % 6
    assert.equal(landmarkVisit(sim, final.pitch), undefined, p.id)
    sim.memory[0].floor = p.floor
    sim.memory[0].photo = 'data:image/jpeg;base64,AA=='
    assert.equal(landmarkVisit(sim, final.pitch), undefined, p.id)
    count++
  }
  assert.equal(count, 38)
})

test('本机记忆兼容店招和地标小图，复访保留首张画面，拒绝外链和过大的图片', () => {
  const sim = new Simulator('personal')
  const place = places.find((p) => p.id === '0-west')!
  const sign = places.find((p) => p.id === '1-s3')!
  const jpg = 'data:image/jpeg;base64,/9j/AA=='
  const png = 'data:image/png;base64,AA=='
  sim.memory = remember([], sign, 11, 'sight', png)
  sim.memory = remember(sim.memory, place, 12, 'stay', jpg)
  sim.memory = remember(sim.memory, place, 15)
  const load = () => decode(encode(sim), 'personal').memory
  assert.deepEqual(
    load().map((p) => [p.id, p.photo, p.visits]),
    [
      [place.id, jpg, 2],
      [sign.id, png, 1],
    ],
  )
  for (const bad of [
    'https://example.invalid/a.png',
    'data:image/svg+xml;base64,AA==',
    'data:image/jpeg;base64,' + 'A'.repeat(PHOTO_LIMIT),
  ]) {
    sim.memory[0].photo = bad
    assert.equal(load()[0].photo, undefined)
    assert.equal(load()[1].photo, png)
  }
})
