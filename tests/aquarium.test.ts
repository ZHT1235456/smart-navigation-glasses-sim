import { stepInput, enRoute } from '../scripts/step-input'
import test from 'node:test'
import assert from 'node:assert/strict'
import { Simulator } from '../src/core/simulator'
import { catalogue, dist, heading, level, placesFor, seaPlaces, wrap } from '../src/core/mall'
import { plan, stats } from '../src/core/route'
import { walkable, visible } from '../src/core/geometry'
import { transform } from '../src/core/layout'
import { interpret, type Turn } from '../src/core/dialogue'
import { remember } from '../src/core/memory'
import { exhibits, galleries, seaWalk } from '../src/core/ocean'
import { arrivalTurn, landmarkVisit } from '../src/scene/arrival'
import { decode, encode, restart } from '../src/core/storage'
import { guideAction, story } from '../src/core/tour'
import { marineBoards, boardSpan } from '../src/scene/marineBoards'
import { boardEntries } from '../src/scene/wayfinding'
import { album, openLens, collect, inRange } from '../src/core/observation'
import {
  inTrial,
  trialStops,
  trialHint,
  compare,
  feedbackRows,
  emptySummary,
  type Feedback,
} from '../src/core/feedback'
import { focusLens } from '../src/scene/shutter'
import * as T from 'three'
const target = (id: string) => catalogue.get(id)!
const sea = () => new Simulator('aquarium')
const ask = (s: Simulator, query: string, last?: Turn) =>
  interpret(query, {
    last,
    pos: s.pos,
    goal: s.goal,
    memory: s.memory,
    policy: s.settings.policy,
    running: s.moving,
    onTour: s.escort.pending,
    trailLength: s.trail.length,
  })
function arrive(s: Simulator, id: string) {
  for (let i = 0; i < 3600 && enRoute(s); i++) stepInput(s, 0.05)
  assert.equal(s.reached?.id, id)
  assert.ok(dist(s.truth, target(id)) < 0.53)
  for (let i = 0; i < 80; i++) s.tick(0.05)
}
test('两种场馆隔离楼层、图节点、地点记忆和读取视野', () => {
  const s = sea()
  assert.equal(level(6), '1F')
  assert.equal(level(7), '2F')
  assert.equal(exhibits.length, 12)
  assert.equal(seaPlaces.length, 24)
  assert.equal(new Set(exhibits.map((p) => p.sign)).size, 12)
  assert.deepEqual(plan(target('1-west'), target('6-tunnel')), [])
  assert.equal(s.navigate(target('1-s3')), false)
  assert.ok(placesFor(6).every((p) => p.floor >= 6))
  assert.ok(placesFor(1).every((p) => p.floor < 6))
  s.memory = remember(s.memory, target('1-s3'), 1, 'stay')
  assert.equal(ask(s, '回有铃铛商标的咖啡店').location, undefined)
  assert.ok(decode(encode(s), 'aquarium').memory.every((m) => m.floor >= 6))
  assert.throws(() => decode(encode(s), 'personal'))
  s.setPolicy('escalator')
  assert.notEqual(s.settings.policy, 'escalator')
})
test('水族馆 552 组有向路径等价于最短路且避开展缸', () => {
  let n = 0
  for (const a of seaPlaces) {
    assert.ok(walkable(a), a.id)
    for (const b of seaPlaces) {
      if (a === b) continue
      const route = plan(a, b)
      assert.ok(route.length > 1, a.id + ' ' + b.id)
      const total = stats(route)
      assert.ok(Math.abs(total.seconds - stats(plan(a, b, 'fast', true)).seconds) < 1e-5)
      assert.equal(total.transfers, +(a.floor !== b.floor))
      for (let i = 1; i < route.length; i++) {
        const p = route[i],
          q = route[i - 1]
        if (p.floor === q.floor) assert.ok(visible(p, q))
        else {
          assert.ok(dist(p, target(p.floor + '-lift')) < 0.01)
          assert.equal(dist(p, q), 0)
        }
      }
      n++
    }
  }
  assert.equal(n, 552)
})
test('八块双面指示牌不穿过展缸，32 处箭头与通行距离和八方位一致', () => {
  let n = 0
  for (const f of [6, 7])
    for (const board of marineBoards(f)) {
      for (let j = -10; j <= 10; j++) {
        const p = { floor: f, ...transform(board, board.yaw, (j * boardSpan) / 20, 0) }
        assert.ok(walkable(p, 0.08), JSON.stringify(p))
      }
      for (const front of [true, false]) {
        for (const e of boardEntries(board, front)) {
          const r = plan(board, e.place)
          const angle = heading(board, r[1]) + board.yaw + (front ? 0 : Math.PI)
          assert.ok(Math.abs(wrap(angle - (e.turn * Math.PI) / 4)) <= Math.PI / 8 + 0.00001, e.place.id)
          assert.equal(e.meters, Math.round(stats(r).meters))
          assert.equal(e.place.floor, f)
          n++
        }
      }
    }
  assert.equal(n, 32)
})
test('同名问路可追问颜色、楼层，未访问时不伪造记忆，不混淆墙画和活体', () => {
  const s = sea()
  assert.equal(ask(s, '回刚才的海月展厅').location, undefined)
  for (const line of ['海龟好可爱', '这条鲸鲨好大', '水母很漂亮', '一旦停下', '海龟停下了'])
    assert.equal(ask(s, line).action, undefined, line)
  for (const line of ['请停下来', '先停', '暂停一下']) assert.equal(ask(s, line).action, 'pause', line)
  assert.equal(ask(s, '我想看可爱的海龟').location?.id, '7-turtle')
  const both = ask(s, '海月展厅在哪里')
  assert.deepEqual(both.options?.map((x) => x.id).sort(), ['6-moon', '7-moon'])
  assert.equal(ask(s, '粉色那个', both).location?.id, '7-moon')
  assert.equal(ask(s, '蓝色那个', both).location?.id, '6-moon')
  assert.equal(ask(s, '黄色的水母').location, undefined)
  assert.equal(ask(s, '带我去二楼蓝色水母').location, undefined)
  assert.equal(ask(s, '去三楼看水母').location, undefined)
  for (const [q, id] of [
    ['鲨影隧道', '6-tunnel'],
    ['带我去看海龟', '7-turtle'],
    ['去二楼海月展厅', '7-moon'],
    ['蓝光水母缸', '6-moon'],
    ['去一楼的水母缸', '6-moon'],
    ['想看紫色水母', '7-stars'],
    ['去看鲸鲨', '6-ocean'],
    ['去有橙白条纹的小丑鱼那里', '7-reef'],
    ['去海藻森林', '7-forest'],
    ['去银鳞风暴', '7-swirl'],
    ['想看看蝠鲼', '6-ray'],
    ['带我去看蝠鲼壁画', '6-mural'],
    ['去看蝴蝶鱼', '6-coral'],
    ['去银潮鱼群', '6-shoal'],
    ['带我去出口', '6-gate'],
  ]) {
    assert.equal(ask(s, q).location?.id, id, q)
  }
  const join = ask(s, '导游带我去看鲨鱼')
  assert.equal(join.guide, 'join')
  assert.equal(join.location?.id, '6-tunnel')
  const m = target('6-mural')
  s.navigate(m)
  arrive(s, m.id)
  assert.equal(ask(s, '带我回刚才看墙画的地方').location?.id, m.id)
  const look = arrivalTurn(m, 0, 0)!.step(4)
  s.yaw = look.yaw
  assert.equal(landmarkVisit(s, look.pitch)?.id, m.id)
})
test('六站真实巡游，换层不丢导游并自动记住各站，区分同名展厅', () => {
  let s = sea()
  assert.ok(guideAction('begin', s))
  for (const [i, id] of seaWalk.entries()) {
    if (i > 0) assert.ok(guideAction('next', s))
    arrive(s, id)
    assert.equal(s.memory[0]?.id, id)
    assert.equal(s.escort.current, id)
    assert.ok(s.escort.active)
    assert.ok(story(target(id)).length > 5)
    const turn = arrivalTurn(target(id), s.yaw, 0.2)!.step(4)
    s.yaw = turn.yaw
    assert.equal(landmarkVisit(s, turn.pitch)?.id, id)
    if (i === 2) {
      s = decode(encode(s), 'aquarium')
      assert.equal(s.reached?.id, id)
      assert.equal(s.escort.following, '7-moon')
    }
  }
  const prior = ask(s, '刚才看的蓝色水母在哪一层')
  assert.equal(prior.action, 'where')
  assert.match(prior.say, /1F/)
  assert.equal(ask(s, '现在带我过去', prior).location?.id, '6-moon')
  const list = ask(s, '看过哪些水母')
  assert.equal(list.options?.length, 2)
})
test('十二种收藏均需在场，快门不创建记忆，拒绝非法图像并保留重拍结果', () => {
  const s = sea()
  assert.ok(!inRange(s) && !openLens(s))
  const image = 'data:image/jpeg;base64,/9j/4AAQ'
  for (const p of exhibits) {
    const v = new Simulator('aquarium', p)
    assert.equal(inRange(v), p)
    assert.ok(openLens(v))
    assert.ok(!collect(v, image))
    v.lens!.ready = true
    assert.ok(!collect(v, 'https://invalid.test/external.jpg'))
    assert.ok(!collect(v, image + 'A'.repeat(52000)))
    assert.ok(collect(v, image))
    assert.equal(v.memory.length, 0)
    assert.equal(v.sightings.length, 1)
    assert.ok(!collect(v, image))
    assert.ok(openLens(v))
    v.lens!.ready = true
    assert.ok(collect(v, image + 'AA'))
    const next = restart(decode(encode(v), 'aquarium'))
    assert.equal(next.sightings.length, 1)
    assert.equal(next.sightings[0].image, image + 'AA')
  }
  assert.equal(
    album([
      { id: '1-s3', image, at: 0 },
      { id: '7-stars', image: 'data:image/png;base64,/9j/w==', at: 12 },
    ]).length,
    0,
  )
})
test('视野外、路人身体遮挡、硬质遮挡均不能收集，镜头移动不改变目标坐标', () => {
  const p = galleries.get('6-ocean')!
  const s = new Simulator('aquarium', p)
  openLens(s)
  const cam = new T.PerspectiveCamera(68, 1.6, 0.1, 175)
  cam.position.set(0, 1.54, 0)
  cam.updateMatrixWorld()
  const fish = { id: p.id, at: new T.Vector3(0, 1.54, 5), radius: 0.19 }
  const f = s.lens!
  f.request = true
  focusLens(f, [fish], cam, [])
  assert.equal(f.ready, false)
  fish.at.z = -5
  focusLens(f, [fish], cam, [])
  assert.equal(f.ready, true)
  const crowd = new T.Group(),
    person = new T.Group()
  person.position.set(0, 0, -2)
  crowd.add(person)
  focusLens(f, [fish], cam, [], crowd)
  assert.equal(f.ready, false)
  const rock = new T.Mesh(new T.BoxGeometry(2, 2, 2))
  rock.position.set(0, 1.4, -3)
  rock.updateMatrixWorld()
  focusLens(f, [fish], cam, [rock])
  assert.equal(f.ready, false)
  rock.position.x = 1.5
  rock.updateMatrixWorld()
  focusLens(f, [fish], cam, [rock])
  assert.equal(f.ready, true)
  cam.rotation.y = 0.18
  cam.updateMatrixWorld()
  cam.zoom = 3
  cam.updateProjectionMatrix()
  focusLens(f, [fish], cam, [rock])
  assert.equal(f.ready, false)
  assert.deepEqual(fish.at.toArray(), [0, 1.54, -5])
})

test('两馆同名任务独立计时，暂停不增长，回程的口令指向第一站', () => {
  for (const mode of ['personal', 'aquarium'] as const) {
    const s = new Simulator(mode)
    const [a, b] = trialStops(s)
    assert.equal(target(a).name, target(b).name)
    assert.ok(s.escort.begin(s, [a, b]))
    assert.ok(inTrial(s))
    arrive(s, a)
    assert.ok(s.memory.some((m) => m.id === a))
    assert.ok(guideAction('next', s))
    arrive(s, b)
    assert.ok(s.memory.some((m) => m.id === b))
    const query = trialHint(s)
    const t = ask(s, query)
    assert.equal(t.location?.id, a, query)
    assert.equal(t.action, 'go')
    assert.ok(s.navigate(t.location!))
    stepInput(s, 0.05)
    s.tick(0.05)
    const row = s.journey.snapshot(s)
    assert.equal(row.task, 4)
    assert.equal(row.guide, true)
    for (let i = 0; i < 50; i++) s.tick(0.05)
    assert.equal(s.journey.snapshot(s).seconds, row.seconds)
    arrive(s, a)
    const ended = s.journey.snapshot(s)
    assert.equal(ended.status, 2)
    assert.ok(ended.walked > 5 && ended.seconds > 7 && ended.cross && ended.remembered)
  }
})
test('反馈表只导出数值，按真实票数比较两馆，空白不生成结论', () => {
  const f: Feedback = { ...emptySummary(false), flags: 2, at: 1, grade: 3 }
  const g: Feedback = { ...emptySummary(true), flags: 6, at: 2, grade: 4, task: 4, status: 4 }
  assert.equal(compare([]).shared.length, 0)
  assert.equal(compare([f]).shared.length, 0)
  assert.deepEqual(compare([f, g]).shared, [{ label: '标识难认', a: 1, b: 1 }])
  assert.equal(compare([f, g], true).shared.length, 0)
  assert.equal(compare([f, g]).groups[1].arrived, 0)
  const rows = feedbackRows([f, g, { ...f, grade: 6 }, { ...g, walked: NaN }])
  assert.equal(rows.length, 2)
  for (const row of rows) {
    assert.equal(row.length, 22)
    assert.ok(row.every(Number.isFinite))
  }
})

test('楼层和水母颜色冲突时保持原地，补充一个条件后再选对展厅', () => {
  const s = sea()
  const conflict = ask(s, '我要去二楼看蓝色的水母')
  assert.equal(conflict.action, undefined)
  assert.equal(conflict.location, undefined)
  assert.match(conflict.say, /蓝色水母在一楼/)
  assert.deepEqual(conflict.options?.map((p) => p.id).sort(), ['6-moon', '7-moon'])
  assert.equal(ask(s, '粉色那个', conflict).location?.id, '7-moon')
  assert.equal(ask(s, '我说的是一楼那个', conflict).location?.id, '6-moon')
  assert.equal(ask(s, '回二楼之前看的蓝色水母').options, undefined)
  for (const q of ['我不想看鲨鱼', '别带我去看水母', '不要看海龟'])
    assert.equal(ask(s, q).action, undefined, q)
  assert.equal(ask(s, '我想坐电梯上楼').location?.floor, 7)
})
