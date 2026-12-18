import { test } from 'node:test'
import assert from 'node:assert/strict'
import { interpret, type Turn } from '../src/core/dialogue'
import { byId, point, places } from '../src/core/mall'
import { remember, type Memory } from '../src/core/memory'
import { DEMO_START, DEMO_GOAL, Simulator } from '../src/core/simulator'
import { stats, plan } from '../src/core/route'

function ask(text: string, memory: Memory[] = [], last?: Turn, at = DEMO_START, goal = DEMO_GOAL) {
  return interpret(text, { pos: at, memory, last, goal, policy: 'fast', running: true, trailLength: 33 })
}
const book = byId.get('2-s6')!,
  bread = byId.get('0-s0')!,
  tea = byId.get('1-s8')!
const visits = [DEMO_GOAL, bread, tea, book].reduce<Memory[]>((list, p, i) => remember(list, p, i + 1), [])

test('寻宝听写预览、否定和线索查询均不修改故事，指令与当前章节一致', () => {
  const ctx = {
    pos: DEMO_START,
    goal: null,
    policy: 'fast' as const,
    memory: [],
    running: false,
    trailLength: 0,
    chapter: -1,
  }
  const t = interpret('开始寻宝', ctx)
  assert.equal(t.startQuest, true)
  assert.equal(t.location?.id, '1-benchGarden')
  assert.equal(interpret('能不能带我寻宝', ctx).startQuest, true)
  assert.equal(interpret('不要坐扶梯，带我去寻宝', ctx).preference, 'lift')
  assert.equal(interpret('不想玩抓娃娃', ctx).action, undefined)
  assert.equal(interpret('不想玩抓娃娃，改玩记忆翻牌', ctx).location?.id, '1-match')
  for (const q of ['我不想玩寻宝', '先不要寻宝', '寻宝怎么玩', '取消寻宝', '寻宝算了', '别找星图了'])
    assert.equal(interpret(q, ctx).action, undefined, q)
  assert.equal(ctx.chapter, -1)
  assert.equal(interpret('先不去寻宝，改去二楼的书店', ctx).location?.id, '2-s6')
  const now = { ...ctx, chapter: 1 }
  assert.equal(interpret('带我去找星图', now).location?.id, '1-claw')
  assert.equal(interpret('取消寻宝', { ...now, goal: byId.get('1-claw')! }).action, 'stop')
  assert.equal(interpret('给我下一条线索', now).action, undefined)
  assert.equal(interpret('我要寻宝', { ...ctx, chapter: 5 }).action, undefined)
})

test('楼层、用途、楼内设施、同楼层与中文自然提问', () => {
  for (const [q, id] of [
    ['帮我去二楼的书店', '2-s6'],
    ['带我去五楼的电影院，别走扶梯', '5-s2'],
    ['我想去B1买面包，去麦羽面包', '0-s0'],
    ['请带我去地铁站', '0-gate'],
    ['带我回南门', '1-gate'],
    ['卫生间在哪儿？', '1-wc'],
    ['我累了，找本层的长椅', '1-benchGarden'],
    ['去一楼的南廊长椅', '1-bench'],
    ['找个地方坐坐', '1-benchGarden'],
    ['带我去最近的沙发区', '1-sofaWest'],
    ['商场里没有坐的地方吗', '1-benchGarden'],
    ['找个空位', '1-benchGarden'],
    ['我想去抓娃娃', '1-claw'],
    ['带我玩翻牌', '1-match'],
    ['去五楼玩抓娃娃', '5-claw'],
    ['去花艺展廊', '1-display12'],
    ['我想去 F2 买书', '2-s6'],
    ['导航到 MISTBELL', '1-s3'],
    ['去负一楼那家琥盏茶社', '0-s9'],
    ['找一楼的琥盏茶社', '1-s8'],
    ['去4楼吃火锅，去沸雪火锅', '4-s2'],
    ['我想再去一楼的雾铃咖啡', '1-s3'],
  ])
    assert.equal(ask(q).location?.id, id, q)
})
test('每个楼层的具名店铺和同名分店都能按中文名称选择', () => {
  for (const p of places.filter((p) => p.room)) {
    const q = '请带我去' + (p.floor ? p.floor + '楼' : '地下一层') + p.name
    assert.equal(ask(q).location?.id, p.id, q)
  }
})
test('记忆检索不会把从未到访的店当作去过', () => {
  for (const [q, id] of [
    ['带我回刚才喝咖啡的地方', '1-s3'],
    ['我想回到之前买面包的店', '0-s0'],
    ['带我回刚才那家店', '2-s6'],
    ['上上家店', '1-s8'],
    ['送我回上次去过的绿色招牌咖啡店', '1-s3'],
    ['去我之前去过的茶社', '1-s8'],
  ])
    assert.equal(ask(q, visits).location?.id, id, q)
  assert.equal(ask('刚才那家店', visits, undefined, point(book)).location?.id, tea.id)
  for (const q of ['带我回之前去过的焙月咖啡', '之前去过的电影院', '我刚刚买过运动鞋的地方']) {
    const t = ask(q, visits)
    assert.equal(t.location, undefined, q)
    assert.match(t.say, /记下/)
  }
  const origin = new Simulator().memory
  assert.equal(ask('带我回刚才那家店', origin).action, undefined)
  assert.equal(ask('我去过哪些地方', visits).options?.length, 4)
})
test('多轮消歧，楼层追问与无障碍偏好能跨轮次保留', () => {
  const q = ask('带我去咖啡店，不走扶梯')
  assert.ok(q.options && q.options.length > 2, q.say)
  assert.ok(q.options.every((p) => /咖啡|饮所/.test(p.name)))
  assert.equal(q.preference, 'lift')
  assert.equal(ask('第二个', [], q).location?.id, q.options[1].id)
  assert.equal(ask('第二个', [], q).preference, 'lift')
  assert.equal(ask('二楼那家', [], q).location?.id, '2-s10')
  assert.equal(ask('离我最近的', [], q).location?.id, q.options[0].id)
  assert.equal(ask('第88个', [], q).action, undefined)
  assert.equal(ask('去两楼书局，坐电梯', [], q).preference, 'lift')
  const second = ask('去琥盏茶社')
  assert.equal(second.options?.length, 2)
  assert.equal(ask('一楼的', [], second).location?.id, tea.id)
})
test('最近的地点比较实际可走路线，明确需要直梯时不会用扶梯', () => {
  const a = ask('带我去最近的书店，只坐直梯')
  assert.ok(a.location)
  assert.equal(a.preference, 'lift')
  const times = places
    .filter((p) => /书局|绘本|书吧/.test(p.name))
    .map((p) => stats(plan(DEMO_START, p, 'lift')).seconds)
  assert.equal(stats(plan(DEMO_START, a.location, 'lift')).seconds, Math.min(...times))
  assert.equal(ask('去五楼，不要走自动扶梯').preference, 'lift')
})
test('控制、状态与不支持的楼层不会触发意外导航', () => {
  for (const [q, action] of [
    ['原路返回', 'back'],
    ['暂停导航', 'pause'],
    ['继续', 'resume'],
    ['不走扶梯', 'policy'],
    ['用时最快', 'policy'],
    ['我现在在哪里', 'where'],
    ['识别一下这是什么店', 'scan'],
    ['结束导航', 'stop'],
  ]) {
    assert.equal(ask(q).action, action, q)
  }
  assert.match(ask('还要多久').say, /秒/)
  for (const q of [
    '去八楼喝咖啡',
    '去B2',
    '去不存在的地方',
    '不想去二楼书店',
    '天气怎么样',
    '不要去咖啡店',
  ]) {
    const reply = ask(q)
    assert.equal(reply.action, undefined, q)
    assert.equal(reply.options, undefined, q)
  }
})
test('地点只能在自动记住以后起别名，起名和询问不会创建新地点', () => {
  const s = new Simulator()
  const name = ask('记住这里叫集合点', s.memory)
  assert.equal(name.action, 'alias')
  assert.equal(name.title, '集合点')
  s.addAlias(name.location!.id, name.title!)
  assert.equal(s.memory.length, 1)
  assert.equal(ask('带我回集合点', s.memory, undefined, point(book)).location?.id, 'origin')
  assert.equal(ask('记住这里').action, undefined)
  assert.equal(ask('这里叫集合点').action, undefined)
})
test('回忆时答复访问信息，确认后再开始导航', () => {
  const previous = ask('我刚刚从哪家店过来的？', visits, undefined, point(book))
  assert.equal(previous.location?.id, tea.id)
  assert.equal(previous.action, 'where')
  assert.equal(ask('带我过去', visits, previous).location?.id, tea.id)
  const where = ask('上次喝咖啡的那家店在几楼？', visits)
  assert.equal(where.action, 'where')
  assert.match(where.say, /1F/)
  assert.equal(ask('就去那里', visits, where).action, 'go')
  const list = ask('我在一楼逛过哪些店？', visits)
  assert.deepEqual(
    list.options?.map((p) => p.id),
    [tea.id, DEMO_GOAL.id],
  )
  assert.deepEqual(
    ask('我去过哪些书店？', visits).options?.map((p) => p.id),
    [book.id],
  )
  const twice = remember(visits, DEMO_GOAL, 99)
  assert.match(ask('我来过这里吗？', twice, undefined, point(DEMO_GOAL)).say, /2 次/)
  assert.match(ask('我去过雾铃咖啡几次', twice).say, /2 次/)
  assert.equal(ask('去我最常去的咖啡店', twice).location?.id, DEMO_GOAL.id)
})
test('中途改口与避开楼梯不会被误读为前往扶梯', () => {
  assert.equal(ask('不去雾铃咖啡了，改去二楼书店').location?.id, book.id)
  for (const q of ['请带我去二楼书店，避开楼梯', '去二楼书店，别让我坐自动扶梯', '我推婴儿车，去二楼书店']) {
    const t = ask(q)
    assert.equal(t.location?.id, book.id, q)
    assert.equal(t.preference, 'lift')
  }
})
test('口语问句保留实际楼层，问位置和要求带路是两轮独立意图', () => {
  for (const q of ['上次看书的地方在哪一层？', '刚才去过的书店在哪', '上次看书的地方在几层']) {
    const answer = ask(q, visits)
    assert.equal(answer.action, 'where', q)
    assert.equal(answer.location?.id, book.id)
    assert.match(answer.say, /2F/)
    const follow = ask('带我过去', visits, answer)
    assert.equal(follow.action, 'go')
    assert.equal(follow.location?.id, book.id)
  }
  assert.equal(ask('这里有洗手间吗？', visits, undefined, point(book)).location?.id, '2-wc')
  assert.equal(ask('这里有洗手间吗？').action, 'where')
  assert.equal(ask('我想找个地方坐一坐').location?.id, '1-benchGarden')
  assert.equal(ask('商场里没有坐的地方吗').action, 'where')
  const seating = ask('本层有哪些休息区').options
  assert.equal(seating?.length, 8)
  assert.ok(seating?.every((p) => /长椅|沙发/.test(p.name)))
})
test('口语区分否定和指定交通工具，矛盾偏好不启动路线', () => {
  for (const q of ['我不想坐扶梯', '不走楼梯', '只坐直梯', '走无障碍路线']) {
    assert.equal(ask(q).action, 'policy', q)
    assert.equal(ask(q).preference, 'lift', q)
  }
  for (const q of ['只乘扶梯', '我不想坐直梯', '不要坐电梯']) {
    const t = ask(q)
    assert.equal(t.action, 'policy', q)
    assert.equal(t.preference, 'escalator', q)
    const cinema = ask('去五楼看电影，' + q)
    assert.equal(cinema.location?.id, '5-s2', q)
    assert.equal(cinema.preference, 'escalator', q)
  }
  assert.equal(ask('坐扶梯去三楼').location?.kind, 'escalator')
  assert.equal(ask('乘直梯去五楼').location?.kind, 'lift')
  assert.equal(ask('我不想坐直梯只乘扶梯，去二楼书店').location?.id, book.id)
  assert.equal(ask('可以坐扶梯').preference, 'fast')
  assert.equal(ask('去二楼书店，不坐电梯也不坐扶梯').action, undefined)
  assert.match(ask('只乘扶梯，只乘直梯').say, /冲突/)
})

test('口语里先说交通工具再说不能坐，后面的目的地和肯定要求仍然有效', () => {
  for (const line of [
    '扶梯不能坐，我要直梯',
    '请带我去五楼电影院，自动扶梯坏了',
    '扶梯停运，改走直梯去二楼书店',
  ]) {
    assert.equal(ask(line).preference, 'lift', line)
  }
  assert.equal(ask('扶梯不能坐，我要直梯').action, 'policy')
  assert.equal(ask('直梯不能坐，我们要坐扶梯').preference, 'escalator')
  assert.equal(ask('坐直梯，不要坐扶梯').preference, 'lift')
  assert.equal(ask('我想坐直梯上楼').location?.floor, 2)
  assert.equal(ask('我想坐直梯上楼').location?.kind, 'lift')
  assert.equal(ask('能带我去地下一层吗').location?.floor, 0)
  assert.equal(ask('先别带我走').action, 'pause')
  assert.equal(ask('请告诉我现在的位置').action, 'where')
  assert.equal(ask('不要带我去二楼书店').location, undefined)
  assert.equal(ask('不想看电影，改去二楼书店').location?.id, book.id)
})
test('口头确认、追问楼层和今天的到访记录', () => {
  for (const line of ['你听得到吗', '能听清我说话吗']) assert.match(ask(line).say, /收到/)
  assert.match(ask('我可以在这里玩什么').say, /抓娃娃/)
  assert.match(ask('请导游换一件铠甲').say, /银翼/)
  assert.equal(ask('我说的是二楼那个', [], ask('我想喝咖啡')).location?.id, '2-s10')
  assert.ok(ask('我想找本书').options?.some((x) => x.id === book.id))
  assert.ok(ask('一楼有没有卖衣服的地方').location?.name !== '波影镜社')
  const yesterday = new Date()
  yesterday.setDate(yesterday.getDate() - 1)
  const memories = remember(remember([], bread, +yesterday), book, Date.now())
  assert.deepEqual(
    ask('给我看看我今天去过的地方', memories).options?.map((x) => x.id),
    [book.id],
  )
})
