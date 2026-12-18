import { marineCues } from './marineCues'
import { isSea, sameVenue } from './ocean'
import { marksIn, signColor } from './signs'
import {
  catalogue as byId,
  dist,
  levelsOf,
  level,
  nearest,
  placesFor,
  searchText,
  type Destination,
  type Kind,
  type Pose,
} from './mall'
import { stats, plan, policyNames, type Policy } from './route'
import type { Memory } from './memory'
import { restById } from './rest'
import { clues } from './passport'

import type { GuideOrder } from './tour'

export type Turn = {
  guide?: GuideOrder
  say: string
  action?:
    | 'go'
    | 'back'
    | 'alias'
    | 'stop'
    | 'pause'
    | 'resume'
    | 'where'
    | 'scan'
    | 'policy'
    | 'list'
    | 'sit'
    | 'stand'
  location?: Destination
  options?: Destination[]
  preference?: Policy
  title?: string
  startQuest?: boolean
}
interface Context {
  onTour?: boolean
  chapter?: number
  seated?: boolean
  seatId?: string
  pos: Pose
  memory: Memory[]
  goal: Destination | null
  policy: Policy
  last?: Turn
  running?: boolean
  trailLength: number
  remaining?: { meters: number; seconds: number }
}
const indexNumber = (s: string) =>
  /^\d+$/.test(s) ? Number(s) : '零一二三四五六七八九十'.indexOf(s.replace('两', '二'))
const norm = (s: string) =>
  s
    .normalize('NFKC')
    .replace(/[，。！？,.?!、 “”‘’「」\s]/g, '')
    .toLowerCase()
// A single ambiguous initial can invert "only" and "avoid" in short Mandarin
// speech. Do not preselect a transport mode until the wearer chooses one.
export const needsTravelChoice = (transcript: string) =>
  /^(?:只|别|不)(?:乘|坐|走|搭|用)(?:扶梯|直梯|电梯)$/.test(norm(transcript))
export function declinesActivity(input: string) {
  // In 能不能、要不要 the negative particle is part of a question.
  const t = norm(input)
    .replace(/能不能|可不可以|要不要|行不行|好不好|是不是|可否|能否/g, '')
    .replace(noStairs, '')
    .replace(noLift, '')
  return /(?:别|不|取消|停止|结束|放弃|退出|拒绝|算了)(?:再|想|要|用|去|玩|带我|找|参加|接|开始|做|继续|这个|那个|了|帮我|的|闯|接取|带路|前往){0,6}(?:寻宝|星图|线索|任务|收集|抓娃娃|娃娃机|记忆翻牌|翻牌)|(?:寻宝|星图|抓娃娃|翻牌).{0,3}(?:算了|不玩了|不去了)/.test(
    t,
  )
}
const inFloor = (q: string) => {
  const underground = q.match(/(?:地下|负|b)([一二三四五六七八九十两]|\d+)/)
  if (underground) return indexNumber(underground[1]) === 1 ? 0 : -1
  const value = q.match(/([零一二两三四五六七八九十]|\d+)(楼|层|f)/)?.[1] ?? q.match(/f(\d+)/)?.[1]
  return value === undefined ? undefined : indexNumber(value)
}
function floorOf(q: string, p: Pose) {
  if (/本层|同层|这一层|这里有/.test(q)) return p.floor
  const f = inFloor(q)
  if (!isSea(p.floor) || f === undefined) return f
  return f === 1 || f === 2 ? f + 5 : -1
}
type Slot = [RegExp, Kind[] | RegExp]
// Each descriptor points to the physical installation in the catalogue.
// Upper levels see the fountain but only the ground floor has its basin.
// Recall uses this same vocabulary after restricting candidates to visits.
const scenery: Slot[] = [
  [
    /折纸(?:飞鸟|小?鸟|鹤)|纸鹤|纸鸟|飞鸟(?:装置|雕塑)|飞鸟.{0,6}(?:池|水景|光瀑|地方|柱)|(?:水池|水景|光瀑).{0,6}飞鸟|山水(?:画)?(?:光柱|灯柱|光瀑)/,
    /折纸飞鸟/,
  ],
  [/金(?:黄)?色(?:的)?(?:大)?(?:圆环|圆圈|环形(?:装置|雕塑)|金属环)|金环(?:喷泉|水池)|喷泉/, /金色圆环/],
  [/蓝色?的?(?:环灯|灯环|圆环灯|环形灯)|蓝色?的?圆环.{0,4}花园/, /蓝色环灯/],
]
const slots: Slot[] = [
  [/卫生间|洗手间|厕所|洗手|便所|如厕|wc|盥洗室|方便一下/, ['wc']],
  [/地铁|地铁站|坐车/, /地铁连廊口/],
  [/门口|入口|进来|出口|大门|南门|出商场|出去|出门|离开商场/, /南门入口/],
  [/面包|蛋糕|烘焙|可颂|吐司|西点/, /面包|烘焙/],
  [/奶茶|喝茶|茶饮|茶社|茶屋/, /茶社|茶屋|茶屿/],
  [/咖啡|拿铁|美式|卡布奇诺|coffee/, /咖啡|饮所|coffee/],
  [/甜点|甜品|冰淇淋|雪糕/, /甜点|烘焙|甜品|冰屋/],
  [/火锅|菌锅/, /火锅|菌锅/],
  [
    /(?:找|买|借|看|选|挑)(?:一)?本书|看书|书局|书屋|读书|阅读|书店|买书|绘本|书吧|图书/,
    /书店|书局|书吧|绘本/,
  ],
  [/电影|影城|影院|看片/, /电影院|影城/],
  [/唱歌|唱k|ktv/, /ktv/],
  [/手表|钟表/, /钟表|手表/],
  [/手机|电子|数码|电脑|科技/, /科技|数码|手机/],
  [/美妆|化妆|口红|护肤/, /美妆|彩妆/],
  [/珠宝|首饰|饰品|银饰/, /饰品|银絮/],
  [/运动|户外|露营|跑步|球鞋/, ['sport']],
  [/鞋店|买鞋|鞋子|鞋履/, /鞋履|运动|跑社/],
  [/配眼镜|买眼镜|眼镜店|眼镜架|镜框|配镜/, /波影镜社|镜梢工坊/],
  [/童装/, /童装/],
  [/衣服|衣裳|服装|服饰/, /衣橱|织造|羽衣|垂线档案|织汀社|成衣|童装|运动服|披风/],
  [/礼物|玩具|积木|礼品|拼搭/, ['gift']],
  [/沙发/, /沙发区/],
  [/长椅|凳子/, /长椅/],
  [/娃娃机|夹娃娃|抓娃娃|抓玩偶/, /抓娃娃机/],
  [/翻牌|配对|连连看|记忆挑战/, /记忆翻牌机/],
  [/玩游戏|好玩|想玩|游乐项目|游玩项目|玩一玩/, /游玩项目/],
  [
    /座位|空位|位子|空座|坐的地方|能坐|地方坐|坐会|坐坐|坐一会|坐一坐|歇一?会|歇脚|累了|走累|休息|坐下|座椅|椅子/,
    /公共座椅/,
  ],
  [/连桥|玻璃桥|透明(?:的)?(?:玻璃)?(?:天|连)?桥|玻璃天桥/, /玻璃连桥/],
  ...scenery,
  [/水池|水景|光瀑/, /光瀑/],
  [/树池|东中庭|花园/, /花园/],
  [/鲜花|花店|买花/, /花雾|花艺|花集/],
  [/超市|便利店/, /超市|便利/],
  [/吃饭|饿了|饭店|好吃|美食|餐厅|吃点|餐饮|午饭|晚饭/, ['food']],
  [/喝的|喝点|口渴|饮品/, ['coffee']],
  [/直梯|电梯/, ['lift']],
  [/扶梯/, ['escalator']],
]
const matches = (p: Destination, rule: Kind[] | RegExp) => {
  if (Array.isArray(rule)) return rule.includes(p.kind)
  return rule.test(norm([p.name, byId.get(p.id)?.alias, (p as Memory).note].join('')))
}
function namedExactly(p: Destination, q: string) {
  const sign = byId.get(p.id)?.sign,
    note = (p as Memory).note
  return q.includes(norm(p.name)) || (!!sign && q.includes(norm(sign))) || (!!note && q.includes(norm(note)))
}
function signShade(p: Destination) {
  const store = byId.get(p.id)
  if (!store?.room) return ''
  const tone = signColor(store)
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(tone.slice(i, i + 2), 16))
  const hi = Math.max(r, g, b),
    lo = Math.min(r, g, b),
    c = hi - lo
  if (c < 24) return hi < 92 ? '黑灰' : hi > 195 ? '白米' : '灰'
  const angle = ((hi === r ? (g - b) / c : hi === g ? 2 + (b - r) / c : 4 + (r - g) / c) * 60 + 360) % 360
  if (angle < 13 || angle >= 344) return hi > 197 && b > 104 ? '红粉' : '红'
  if (angle < 43) return hi < 177 ? '棕咖啡' : '橙棕'
  if (angle < 68) return '黄橙'
  if (angle < 177) return '绿青'
  if (angle < 200) return '蓝青'
  if (angle < 249) return '蓝'
  if (angle < 317) return '紫'
  return '粉红'
}
// In “扶梯不能坐，我要直梯”, the prohibition belongs to the previous
// noun. Resolve it before looking for directional preferences in the rest.
function rideOrder(q: string) {
  return q.replace(
    /(自动扶梯|扶梯|楼梯|直梯|电梯|升降梯)(?:现在|今天|我)?(?:(?:不能|没法|不想|不要|不可以|别)(?:坐|走|乘|用|搭)|(?:坐|走|用|乘)不了|停运了?|坏了)(?=$|我|那|了|要|想|还是|改|换|只|请|帮|去|得|带我|能不能)/g,
    '避开$1',
  )
}
const noStairs =
  /(?:不|别|避免|避开|绕开)(?:要|用|想|走|坐|乘|搭|能|改|手|自动|再|让|我|爬|上|下)*(?:扶梯|楼梯|台阶)/
const noLift = /(?:不|别|避免|避开|绕开)(?:要|用|想|走|坐|乘|搭|能|改|再|让|我|上|下)*(?:直梯|电梯|升降梯)/
const liftOnly =
  /只(走|坐|用|乘|搭)?(直梯|电梯|升降梯)|无障碍|轮椅|婴儿车|推车|(坐|乘|搭|走|用|改成|改走|换成|我要)(直梯|电梯|升降梯)/
const escalatorOnly = /(?:只(?:走|坐|用|乘|搭)?|坐|乘|搭|走|用|改成|改走|换成|我要)(?:自动)?扶梯/
const fastest = /最快|时间最短|用时最短|允许扶梯|可以(坐|走|用|乘)?扶梯|取消无障碍|不限制|恢复默认路线/
const choice =
  /^(?:去|选|要|我要|就|就去|带我去|我选|选择)?第?([一二三四五六七八九十两]|\d+)(?:个|家|间|项|号|条)?(?:吧|那个|那家)?$/
const memoryWords =
  /刚才|上次|之前|先前|原先|方才|刚刚|曾经|到过|去过|来过|路过|经过的|刚去|刚看|刚逛|记过|记住的|标记的|收藏的|买过|买了|喝过|回那|刚买|喝了|吃过|上一(个|家|站)|前一(个|家)|上上家|刚离开|停过|待过|逛过|刚才去|最近一次|最常去|去得最多|去过几次/
const latestWords = /刚才|上次|方才|刚刚|刚去|刚看|刚逛|刚买|上一(个|家)|前一(个|家)|最近一次|刚离开|刚去过/
const nearer = /离我最近|最近(?!一次)|就近|附近|最靠近|近一点|更近|离我近|最方便|走得最少/
const stripFloor = /(地下|负)?[0-9一二三四五六七八九两十]+(楼|层|f)|b1|f[1-5]|地下一|负一|本层|同层|这一层/g
function limitAnswers(
  ctx: Context,
  q: string,
  answers: Destination[],
  policy: Policy,
  recall: boolean,
  closest: boolean,
): Turn {
  const go = (p: Destination) => goTo(ctx, p, policy, q)
  if (!answers.length)
    return {
      say: recall
        ? '眼镜还没记下符合条件的地点。可以问“我去过哪些地方”。'
        : isSea(ctx.pos.floor)
          ? '没有找到这个展点。试试“去海底隧道”或“找粉色水母”。'
          : '没有找到符合条件的地点。试试“去最近的洗手间”或“带我去二楼书店”。',
    }
  if (recall && /最常去|去得最多/.test(q)) {
    const ranked = [...answers].sort((a, b) => (b as Memory).visits - (a as Memory).visits)
    return go(ranked[0])
  }
  if (recall && latestWords.test(q) && !closest) return go(answers[0])
  let options = answers
  if (!recall || closest) {
    options = answers
      .map((p) => ({ p, cost: stats(plan(ctx.pos, p, policy)).seconds }))
      .sort((a, b) => a.cost - b.cost)
      .map((x) => x.p)
  }
  if (
    options.length === 1 ||
    closest ||
    options.every((p) => p.kind === 'wc') ||
    (!recall &&
      options.every((p) => restById.has(p.id) || /-(claw|match)$/.test(p.id)) &&
      !/哪些|有几|列出|所有|都在/.test(q))
  )
    return go(options[0])
  return {
    say: '找到 ' + options.length + ' 个地点，想去哪一个？可以说“第二个”或告诉我楼层。',
    options,
    preference: policy,
  }
}
function goTo(ctx: Context, p: Destination, preference: Policy, q = ''): Turn {
  if (/几次|多少次|去过.*吗|来过.*吗|是不是去过|有没有去过/.test(q)) {
    const m = ctx.memory.find((m) => m.id === p.id)
    return {
      action: 'where',
      location: p,
      preference,
      say: m
        ? '眼镜记录了 ' + m.visits + ' 次到访，地点是 ' + level(p.floor) + ' 的' + p.name + '。'
        : '眼镜还没记下这个地点。',
    }
  }
  if (
    /几楼|第?几层|哪层|在哪|有多远|多少米|走多久|是什么店|是哪家|叫什么|去了哪|能看到|在哪儿看|这里有|附近有|有没有|没有坐的地方|哪里(能|有)|哪儿(能|有)|有.*(座位|长椅|空座|休息区).*吗/.test(
      q,
    ) &&
    !/带我|领我|送我|导航到|我要去/.test(q)
  ) {
    const r = stats(plan(ctx.pos, p, preference))
    return {
      action: 'where',
      location: p,
      preference,
      say:
        p.name +
        '在 ' +
        level(p.floor) +
        '，沿通道步行约 ' +
        Math.ceil(r.meters) +
        ' 米，预计 ' +
        Math.ceil(r.seconds) +
        ' 秒。可以接着说“带我过去”。',
    }
  }
  if (restById.has(p.id) && ctx.seatId === p.id)
    return ctx.seated
      ? { location: p, say: '你正在' + p.name + '休息。' }
      : {
          action: 'sit',
          location: p,
          say: '在' + p.name + '坐下休息。按 F 可以起身。',
        }
  if (p.floor === ctx.pos.floor && dist(ctx.pos, p) < 0.5)
    return { say: '你已经在 ' + p.name + ' 附近了。', location: p }
  return {
    action: 'go',
    location: p,
    preference,
    say:
      '前往 ' +
      level(p.floor) +
      ' · ' +
      p.name +
      (p.floor !== ctx.pos.floor && preference !== 'fast'
        ? preference === 'lift'
          ? '，仅乘直梯'
          : '，仅乘扶梯'
        : '') +
      (restById.has(p.id) ? '，到座位前按 F 或说“坐下”。' : '。'),
  }
}

// Intercept explicit requests for a guide before resolving the destination.
// A location query, a negated command or a preview must never summon one.
export function interpret(text: string, ctx: Context): Turn {
  const q = norm(text)
  const without = /不要|不用|不想|别|不需要|取消|退出|停止|结束|请走|送走|再见|解散|关闭/
  const robot = /(?:机器人导游|导游机器人|机器人|导游)/
  if (
    (without.test(q) &&
      robot.test(q) &&
      !/(别|不|不要)走|别停|不要停|不坐|不要坐|不去.+改去/.test(q) &&
      /(?:别再|不要|不用|不需要|不想要|取消|退出|停止|结束|请走|送走|再见|解散|关闭)(?:再|叫|请|用|这个|让|小|麻烦|了|跟着我){0,4}(?:导游|机器人)|(?:导游|机器人)(?:可以|你|请)?(?:再见|回去|离开|别跟|不用|退下|可以走)/.test(
        q,
      )) ||
    /^(?:请)?(?:不用跟了|别再跟着我了|结束导览|取消导览|结束陪同|退出导览|不用带路了|我自己逛)(?:吧|了)?$/.test(
      q,
    ) ||
    /^(?:导游|机器人)(?:请)?(?:回去|离开|我自己逛|别跟着我|退下)(?:吧|了)?$/.test(q)
  )
    return { guide: 'dismiss', say: '结束导游陪同。' }
  const addressed = robot.test(q)
  if (
    addressed &&
    /^(?:请|小)?(?:导游机器人|机器人导游|机器人|导游)(?:请|你|可以){0,2}(?:不要|别|不用|不需要)(?:再)?(?:带路|跟|陪同|陪我|同行|跟随)/.test(
      q,
    )
  )
    return { guide: 'dismiss', say: '结束导游陪同。' }
  const lead = q
    .replace(
      /^(?:你好|请|请你|我想|让|叫|能不能|能否|可以|帮我|麻烦|找|给我|来|召唤|呼叫|唤出|启动|一个|一位|小){0,6}(?:机器人导游|导游机器人|机器人|导游)(?:你好|请|你|帮我|来|可以|能不能|能否|陪我){0,3}/,
      '',
    )
    .replace(/(?:吧|吗|呢|了)$/, '')
  // Suit changes need an explicit change verb and an unambiguous
  // colour/animal + garment, or a suit's own name. In the aquarium
  // the name of an animal on its own can be an exhibit request.
  const dress = q.match(
    /^(?:请|帮我|麻烦|请你|能不能|可以|我想|给|让|把){0,4}(?:(?:小)?(?:导游机器人|机器人导游|机器人|导游)(?:请|你|可以|帮我|的){0,3})?(?:铠甲|盔甲|披风|装甲|外观)?(?:换成|换上|换回|换一件|穿上|穿|切换成|切换到|换个|改成|改为|换)(?:一件|一套|件|套|个)?(赤隼|澜鳐|银翼|(?:红金|红|金红|蓝银|深蓝|蓝|银白|银|白)(?:色)?(?:的)?(?:披风|铠甲|盔甲|装甲)|(?:猎隼|蝠鲼|雪鸮)(?:款|造型)?(?:的)?(?:铠甲|盔甲|装甲|披风))(?:款|套装|铠甲|吧|好吗|吗|谢谢){0,2}$/,
  )
  if (dress) {
    const item = dress[1]
    const guide = /^(?:红|金红|赤|猎隼)/.test(item)
      ? 'falcon'
      : /^(?:蓝|深蓝|澜|蝠鲼)/.test(item)
        ? 'manta'
        : 'alloy'
    return { guide, say: '换上' + item + '。' }
  }
  if (/^(?:换|换件|换个|换上|换一件|换一套|换套)(?:盔甲|铠甲|披风|装甲|造型)$/.test(lead))
    return { say: '想换成赤隼、澜鳐还是银翼？可以说“换成银翼”，也可以按 B 选外观。' }
  if (
    addressed &&
    /^(?:|过来|出来|在吗|在|走走|自由逛|随便走走|过来一下|出来一下|跟着我|跟我走|陪我|带路|你好|一起走|陪同|随行|加入|随行带路)$/.test(
      lead,
    )
  )
    return { guide: 'welcome', say: '请导游陪同。' }
  if (
    /^(?:请|请你|能不能|我想|开始|来|帮我|开启|安排)?(?:开始导览|导览|导览路线|场馆导览|机器人导览|参观路线|看一圈|逛一圈|带我逛(?:一逛|逛|遍|一圈)?|带我参观(?:一下|这里|商场|水族馆|一圈)?|带我游览(?:一圈)?)(?:吧|吗)?$/.test(
      lead,
    ) ||
    (addressed && /^(?:参观|介绍场馆|带我看看|逛一下|逛一逛|逛逛|逛商场|参观水族馆)$/.test(lead))
  )
    return { guide: 'begin', say: '开始导览。' }
  if (
    /^(?:请)?(?:给我|帮我)?(?:介绍一下这里|介绍这里|介绍一下这个地方|讲解一下这里|介绍这家店|讲讲这里|讲解这里|讲解这个展区)$/.test(
      lead,
    ) ||
    (addressed && /^(?:介绍|介绍一下|讲解|讲解一下|讲解这站|讲讲|这里是什么)$/.test(lead))
  )
    return { guide: 'explain', say: '介绍附近的地点。' }
  if (
    (ctx.onTour || addressed) &&
    /^(?:请|出发|继续|前往|去|带我去|带我到)?(?:下一站|下一个展区|下一站走起)$/.test(lead)
  )
    return { guide: 'next', say: '前往下一站。' }
  if (/^(?:请|去|继续|带我去)?下(?:一站|一个展区)$/.test(lead))
    return { say: '还没有下一站。按 B 选择导览路线，或说“带我参观”。' }
  const explicit = addressed && lead !== q && !/^(?:不|别|取消|停止|结束)/.test(lead)
  const t = resolveRequest(explicit ? lead : text, ctx)
  if (
    (explicit || (ctx.last?.guide === 'join' && ctx.last.options?.length)) &&
    (t.options?.length || t.action === 'go' || t.action === 'back')
  )
    t.guide = 'join'
  return t
}
function resolveRequest(text: string, ctx: Context): Turn {
  // “在哪一层” is a question about a floor, never a filter for floor 1.
  const normalized = rideOrder(norm(text)).replace(/哪一(?=[层楼])/g, '哪')
  const instead = normalized.match(
    /(?:不想去|别去|不要去|不去|不想看|不要看|别看|不想玩|不玩|不要玩|不想参加).+?(?:改去|改玩|换成|还是去|还是玩|改到|改为去|换到)(.+)$/,
  )
  const q = instead ? '去' + instead[1] : normalized
  const { goal, pos } = ctx
  const sea = isSea(pos.floor),
    places = placesFor(pos.floor)
  const memory = ctx.memory.filter((m) => sameVenue(m.floor, pos.floor))
  const last =
    (ctx.last?.location && !sameVenue(ctx.last.location.floor, pos.floor)) ||
    ctx.last?.options?.some((p) => !sameVenue(p.floor, pos.floor))
      ? undefined
      : ctx.last
  // Resolve prohibitions before matching positive phrases embedded in them.
  const terms = q.replace(noStairs, '').replace(noLift, '').replace(fastest, '')
  const wantLift = noStairs.test(q) || liftOnly.test(terms)
  const wantEscalator = noLift.test(q) || escalatorOnly.test(terms)
  if (sea && (wantEscalator || /扶梯/.test(terms)))
    return { say: '这里两层之间只有潮汐直梯。可以说“坐直梯去二楼”。' }
  if (sea && /商场|云屿环廊|咖啡店|书局/.test(q))
    return { say: '你现在在澜汀水族馆。按 M 可以回到商场，继续之前的行程。' }
  if (wantLift && wantEscalator)
    return {
      say: '这两条换层要求有冲突。可以说“只乘直梯”“只乘扶梯”或“用时最快”。',
    }
  const pref: Policy | undefined = wantLift
    ? 'lift'
    : wantEscalator
      ? 'escalator'
      : fastest.test(q)
        ? 'fast'
        : undefined
  const followup = last?.options?.length || (last?.location && /那里|那儿|这家|过去|那个|那家|它/.test(q))
  const preference = pref ?? (followup ? last?.preference : undefined) ?? ctx.policy
  const go = (p: Destination) => goTo(ctx, p, preference, q)
  if (!q) return { say: '想去哪里？' }
  if (
    /^(?:你好|喂|请问)?(?:你|眼镜|这里)?(?:能|可以|有在)?听(?:到|见|得到|得见|清楚|清)(?:我|我说话|我的声音|我说的|了)?(?:吗|么|嘛)$/.test(
      q,
    )
  )
    return { say: '收到这句话了。告诉我你想去哪里吧。' }
  if (
    /^(?:请|麻烦|能不能|可以)?(?:先|暂时)?(?:别|不要)(?:再)?(?:带我走|带我去|带我过去|带路|给我带路|导航|领我走|引导)(?:了|吧)?$/.test(
      q,
    )
  )
    return { action: 'pause', say: goal ? '已暂停路线提示。' : '现在没有在带路。' }
  if (
    /^(?:我|我们|现在|请问|在|这里|附近|今天|可以|能|这儿){0,6}(?:玩什么|有什么(?:可以玩|好玩|能玩)的?)(?:呢|吗|呀|啊)?$/.test(
      q,
    )
  )
    return {
      say: sea
        ? '靠近展缸按 F 取景，按空格拍下动物。按 J 看观测手册。'
        : '可以抓娃娃、玩记忆翻牌，或按 J 开始寻宝。想玩哪一个？',
    }
  if (/^(我想|我要|让我|帮我)?(站起来|起身|站起身|起来走走|起来吧|不坐了|继续逛|接着逛)(吧|了)?$/.test(q))
    return ctx.seated ? { action: 'stand', say: '已起身，可以继续逛了。' } : { say: '你已经站着了。' }
  if (
    /^(我想|我要|让我|帮我)?(就)?(在这儿?|在这里)?(坐下|坐坐|歇一?会儿?|休息一下|坐一会儿?|坐一坐)(吧|了)?$/.test(
      q,
    ) &&
    ctx.seatId
  ) {
    const location = byId.get(ctx.seatId)
    return ctx.seated
      ? { say: '已经坐下了，按 F 可以起身。' }
      : {
          action: 'sit',
          location,
          say: '坐下休息。按 F 或说“站起来”可以起身。',
        }
  }
  if (/取消导航|停止导航|结束导航|不用导航|不去了|别带路了|退出导航|取消路线|停止带路/.test(q))
    return { action: 'stop', say: '已结束导航。' }
  if (
    /暂停|停一下|等一下|先停|别走了|^(?:请|麻烦|请你)?(?:导游|机器人)?(?:先)?停下(?:来|吧|来吧|导航)?$/.test(
      q,
    )
  )
    return {
      action: 'pause',
      say: goal ? '已暂停路线提示。' : '当前没有导航路线。',
    }
  // Previews and confirmed instructions use the same pure decision. Only
  // the caller accepting a confirmed command can start a treasure trail.
  if (!sea && ctx.chapter !== undefined && /寻宝|星图|任务线索|下一条线索|下一处线索/.test(q)) {
    const clue = clues[Math.max(0, ctx.chapter)]
    if (declinesActivity(q)) {
      const revised = q.match(/(?:改去|换成|还是去|改到|改为去|换到|带我去)(.+)$/)
      if (revised && !/寻宝|星图|线索/.test(revised[1])) return interpret('去' + revised[1], ctx)
      return goal && goal.id === clue?.id && ctx.chapter >= 0
        ? { action: 'stop', say: '已结束这段导航，寻宝进度已保留。' }
        : { say: '先逛逛吧，按 J 可以打开游乐手册。' }
    }
    if (!clue) return { say: '星图已点亮，按 J 查看收藏。' }
    if (/怎么玩|怎么参加|是什么|有什么|提示|谜面|给我.*线索/.test(q))
      return {
        say: ctx.chapter < 0 ? '按 J 打开游乐手册，或说“开始寻宝”。' : clue.hint,
      }
    return {
      say: '前往' + clue.title + '的线索地点。按 J 打开游乐手册。',
      action: 'go',
      location: byId.get(clue.id),
      preference,
      startQuest: ctx.chapter < 0,
    }
  }
  if (/^(继续|出发|开始|走吧|带路吧|好的|确认|恢复|好)(导航|行走|带路|走|吧)?$/.test(q))
    return goal
      ? { action: 'resume', say: '已恢复引导，前往' + goal.name + '。' }
      : { say: '还没有目的地。你想去哪儿？' }
  if (/(原路|沿路|来时的路|沿着来路|按原路线|行程起点|回到起点|返回起点|回起点|回到出发|回到最初)/.test(q))
    return ctx.trailLength > 1
      ? { action: 'back', preference, say: '已标出来时的路，请沿箭头返回起点。' }
      : { say: '还没有可以回走的轨迹。先逛逛吧。' }
  if (/在这(里|儿)?(停过|来过)|来过这(里|儿|家店)|这(里|儿|家店)我.*来过|这里来过几次/.test(q)) {
    const m = memory.find((p) => p.floor === pos.floor && dist(pos, p) < 2.7)
    return m
      ? {
          action: 'where',
          location: m,
          say: '眼镜在' + m.name + '记录过 ' + m.visits + ' 次到访。',
        }
      : { say: '眼镜还没有这个位置的到访记录。' }
  }
  if (
    /我(现在)?(在(哪里|哪儿|哪|什么地方)|是在哪|在几楼)|当前位置|这是哪|这里是哪里|现在几楼/.test(q) ||
    /(?:我|我们)?(?:目前|现在|当前|所在)的?(?:位置|楼层|地点)(?:在哪儿?|在哪里|是哪里|是几楼|吗|呢)?$/.test(q)
  ) {
    const p = nearest(pos)!
    return {
      action: 'where',
      say: '你在 ' + level(pos.floor) + '，距' + p.name + '约 ' + Math.ceil(dist(p, pos)) + ' 米。',
    }
  }
  if (/还有多远|还要多久|剩(下)?多少|多久(能)?到|还有几米/.test(q)) {
    if (!goal) return { say: '还没有正在导航的目的地。' }
    const r = ctx.remaining ?? stats(plan(pos, goal, ctx.policy))
    return {
      say:
        '到' +
        goal.name +
        '预计还需步行 ' +
        Math.ceil(r.meters) +
        ' 米，约 ' +
        Math.ceil(r.seconds) +
        ' 秒。',
    }
  }
  if (/识别|扫一下|看店招|看展牌|这是什么店/.test(q))
    return { action: 'scan', say: sea ? '眼镜会自动识别视野中的展牌。' : '眼镜会自动识别视野中的店招。' }
  if (sea && /怎么玩|观察手册|观测手册|怎么拍照|观测任务|拍照任务|抓娃娃|寻宝|翻牌/.test(q))
    return { say: '按 J 打开观测手册。走到展点附近按 F 举起眼镜取景，等动物进入取景框再拍摄。' }
  if (
    /(?:给我看|看看|列出|显示|查看|回顾).{0,9}(?:去过|逛过|到过|参观过)的?(?:地方|店|地点|场馆|展厅)|看过哪些|看了哪些|去过哪|去过什么|去过几家|都去过|列出.*记忆|看.*记忆|记过哪|有哪些足迹|我的足迹|记住了哪|记住了什么|逛(了|过)哪|逛了几家/.test(
      q,
    )
  ) {
    const at = floorOf(q, pos)
    const cues = sea ? marineCues(q) : undefined
    const rule = slots.find(([pattern]) => pattern.test(q))
    const stores = /店|商铺|几家/.test(q)
    const today = q.includes('今天') ? new Date().toDateString() : undefined
    const options = memory.filter(
      (p) =>
        (!today || new Date(p.savedAt).toDateString() === today) &&
        (at === undefined || p.floor === at) &&
        (cues ? cues.includes(p.id) : rule ? matches(p, rule[1]) : !stores || !!byId.get(p.id)?.room),
    )
    return options.length
      ? {
          action: 'list',
          options,
          preference,
          say: '眼镜记下了 ' + options.length + ' 个符合条件的地点，最近到访的排在前面。',
        }
      : { say: '还没有符合条件的记录。到达后停留片刻，眼镜会自动记住。' }
  }
  if (
    /(刚才|刚刚|上一站|上一家|上次).*(从哪|哪家店|去哪|去了哪|什么店|哪儿|什么地方|叫什么)/.test(q) &&
    !(sea && marineCues(q)) &&
    !slots.some(([pattern]) => pattern.test(q))
  ) {
    const p = memory.find(
      (m) =>
        (sea ? m.kind === 'exhibit' : byId.get(m.id)?.room) && (m.floor !== pos.floor || dist(m, pos) > 2.7),
    )
    return p
      ? {
          action: 'where',
          location: p,
          preference,
          say: (sea ? '上一站是 ' : '上一家是 ') + level(p.floor) + ' 的' + p.name + '。可以说“带我过去”。',
        }
      : { say: '还没有更早的到访记录。' }
  }
  if (
    /^(请|麻烦|帮我|把|可不可以|请帮我|你能|我想|给|帮我把)*(记住|标记|收藏|保存这里|记一下|记下来|这里叫|这儿叫|这里命名为|这里起名|叫这里)/.test(
      q,
    ) &&
    !/记住的|标记的|保存的|收藏的/.test(q)
  ) {
    const title = text
      .trim()
      .replace(/^.*?(记住|标记|收藏|保存这里|记一下|记下来|这里叫|这儿叫|这里命名为|这里起名|叫这里)/, '')
      .replace(
        /^(一下|这个位置|这个地方|这里|这儿|我的位置|当前位置|位置|当前|，|,|\s|叫做|叫|就叫|命名为|取名|为|是|成|作|名为|作为|这是|在这里|[:：])+/,
        '',
      )
      .replace(/[。！!]+$/, '')
      .slice(0, 28)
    if (!title) return { say: '眼镜会在你停留时自动记住地点。' }
    const m = memory.find((p) => p.floor === pos.floor && dist(p, pos) < 2.7)
    return m
      ? {
          action: 'alias',
          title,
          location: m,
          say: '这里也叫「' + title + '」。下次可以说“带我回' + title + '”。',
        }
      : { say: '这里还没形成地点记忆。请停留片刻，眼镜自动记住后就能起名。' }
  }
  const selection = q.match(choice)
  if (last?.options?.length && selection) {
    const p = last.options[indexNumber(selection[1]) - 1]
    return p ? go(p) : { ...last, say: '没有这个编号，请从下面的地点中选择。' }
  }
  if (
    /^(?:好呀?|好的|那就?|麻烦你?|请|现在|直接|就|马上|快点|帮我){0,4}(?:带我去|带我|去|回|就去|导航到|去往|带我回|领我|领我去|送我|导航)?(?:那里|那儿|过去|这家|那个|那家|它|就这家|那个地方|刚才说的那个)(?:吧|一下|好吗|行吗)?$/.test(
      q,
    ) &&
    last?.location
  )
    return go(last.location)
  const withoutTransport = terms.replace(liftOnly, '').replace(escalatorOnly, '')
  const adjacent = withoutTransport.match(
    /^(?:请|请问|我想|我要|我|想|帮我|带我|可以|能){0,4}(上|下)(?:楼|一层)(?:吧|吗)?$/,
  )
  if (adjacent) {
    const up = adjacent[1] === '上'
    const target = pos.floor + (up ? 1 : -1)
    if (!levelsOf(pos.floor).includes(target)) return { say: up ? '你已在最高层。' : '你已在最低层。' }
    const doors = places.filter(
      (p) =>
        p.floor === target &&
        (p.kind === 'lift' || p.kind === 'escalator') &&
        (preference === 'fast' || preference === p.kind),
    )
    return limitAnswers(ctx, q, doors, preference, false, true)
  }
  if (
    pref &&
    !/去|找|回|到|楼|店|层|b1|[1-5]f/.test(withoutTransport) &&
    !slots.some(([pattern]) => pattern.test(withoutTransport)) &&
    !(sea && marineCues(withoutTransport)) &&
    !places.some((p) => namedExactly(p, withoutTransport))
  )
    return {
      action: 'policy',
      preference: pref,
      say: pref === 'fast' ? '已切换为用时最短路线。' : '跨层路线' + policyNames[pref] + '。',
    }
  if (
    /(?:不要|别|不想|不必|不用|不)(?:再)?(?:带我|领我|送我|带我们)?(?:去(?!过)|前往|导航到|找|看(?!到)|回到)/.test(
      q.replace(/能不能|要不要|想不想|去不去/g, ''),
    ) ||
    declinesActivity(q)
  )
    return { say: '好的，想改去哪里？' }

  // A comment can name an installation in full without asking to move.
  // Keep explicit requests, location questions and short place names usable.
  if (
    /怎么观察|怎么拍照|如何观察|有什么感想|想到什么|在想什么|觉得|为什么|好看|可爱|有趣|好萌|壮丽|好大|真大|真酷|停下了|在游泳|游得|游过来了|漂亮|美丽|好美|真美|很美|喜欢|不错|壮观|难看|有意思|惊艳|拍照了/.test(
      q,
    ) &&
    !/带我|领我|送我|想看|要看|导航|前往|回到|返回|怎么走|怎么去|怎么到|在哪|几楼|哪层|几层|哪儿|哪里|有多远|多少米|走多久|有没有|找|去(?!过|了|的)|^(?:请|麻烦)?(?:到|回)/.test(
      q,
    )
  )
    return { say: '想去哪个地方时，告诉我它的名字或样子就行。' }

  const floor = floorOf(q, pos)
  if (floor !== undefined && !levelsOf(pos.floor).includes(floor))
    return { say: sea ? '水族馆只有 1F 和 2F，请换一个楼层。' : '场景仅有 B1 至 5F，请换一个楼层。' }
  const closest = nearer.test(q)
  const follow =
    !!last?.options?.length &&
    /^(?:我说的是|我是说|我指的是|就|去|在|要|那就|选|我要)?([一二三四五两1-5](楼|层|f)|b1|本层|同层|最近|离我最近|更近|近一点|就近)(的|那家|那个|的那家|的那个|吧)?$/.test(
      q,
    )
  const short = withoutTransport.replace(stripFloor, '')
  const rule = slots.find(([pattern]) => pattern.test(short))
  const scenic = !!rule && scenery.includes(rule)
  const recall =
    (sea && /看过|刚看|参观过|回到|带我回|回有|回看|之前拍|上一个展区|刚拍/.test(q)) ||
    memoryWords.test(q) ||
    /^(带我)?(回去|回去吧|回到那里|返回上一站)$/.test(q) ||
    (scenic && /回到|回有|回那个|回之前/.test(q))
  const all = [...memory, ...places.filter((p) => !memory.some((m) => m.id === p.id))]
  const pool: Destination[] = (follow ? last!.options! : recall ? memory : all).filter(
    (p) => floor === undefined || p.floor === floor,
  )
  if (follow) {
    if (!pool.length) return { ...last!, say: '这个楼层没有符合条件的地点，请从下面选择。' }
    return limitAnswers(ctx, q, pool, preference, false, closest)
  }

  const exact = pool.filter((p) => namedExactly(p, q))
  if (sea && !exact.some((p) => (p as Memory).note && q.includes(norm((p as Memory).note)))) {
    const features = marineCues(short, last?.options)
    const descriptorOnly =
      last?.options?.length &&
      /^(?:去|选|就|我要|我想去)?(?:蓝色?|粉色?|粉红色?|紫色?|蓝光|粉光|玫瑰色?)(?:的|那|这|个|缸|吧){0,5}$/.test(
        q,
      )
    if (features) {
      const candidates = descriptorOnly ? last!.options! : pool
      const options = candidates.filter(
        (p) =>
          features.includes(p.id) &&
          (floor === undefined || floor === p.floor) &&
          (!exact.length || exact.some((d) => d.id === p.id)),
      )
      if (
        !options.length &&
        floor !== undefined &&
        !recall &&
        features.length === 1 &&
        /^(?:6|7)-moon$/.test(features[0])
      ) {
        const pair = places.filter((p) => p.id === '6-moon' || p.id === '7-moon')
        return { say: '蓝色水母在一楼，粉色水母在二楼。想看哪一种？', options: pair, preference }
      }
      if (descriptorOnly && !options.length)
        return { ...last!, say: '刚才的候选里没有这个颜色。可以说新展点的名字。' }
      return limitAnswers(ctx, q, options, preference, recall, closest)
    }
  }
  if (exact.length) {
    // A repeated court name may be qualified by a specific installation.
    // A named shop, seat or a personal note still takes precedence.
    const filtered =
      scenic && exact.every((p) => /-(?:west|east)$/.test(p.id))
        ? exact.filter((p) => matches(p, rule[1]))
        : exact
    return limitAnswers(ctx, q, filtered, preference, recall, closest)
  }
  // Do not silently replace a specific unvisited store with another store of the same kind.
  if (places.some((p) => namedExactly(p, q))) return limitAnswers(ctx, q, [], preference, recall, closest)
  const color = short.match(/(红|蓝|橙|黄|棕|青|绿|黑|灰|紫|粉|白)(?:色|招牌|门头|店招|牌子)/)?.[1]
  const symbols = sea ? undefined : marksIn(short)
  if (symbols) {
    if (!symbols.size)
      return { say: '还没有找到这个图案。可以描述灯箱上的铃铛、鲸尾或纸飞机，也可以告诉我店名。' }
    let matches = pool.filter((p) => symbols.has(byId.get(p.id)?.name ?? p.name))
    if (color) matches = matches.filter((p) => signShade(p).includes(color))
    return limitAnswers(ctx, q, matches, preference, recall, closest)
  }
  const descriptor = short.replace(
    /请|帮忙|麻烦|能不能|可以|想要|我要|我想|帮我|帶我|带我|导航|回到|一下|最近|刚刚|刚才|之前|那家|那个|去过|怎么走|在哪里|在哪|地方|店铺|回|去|到|找|给|的|吧|吗|呀|呢/g,
    '',
  )
  const partly =
    descriptor.length >= 2
      ? pool.filter(
          (p) => norm(p.name).includes(descriptor) || norm((p as Memory).note ?? '').includes(descriptor),
        )
      : []
  let result = partly.length && !rule ? partly : rule ? pool.filter((p) => matches(p, rule[1])) : []
  if (color && !scenic && !sea) result = (rule ? result : pool).filter((p) => signShade(p).includes(color))
  if (!result.length && !color && !rule) {
    if (
      recall &&
      /^(带我|请|返回|上上家|上一站|导航|去|回|到|想|才|刚才|我|刚刚|上次|上一个|前一个|上一家|前一家|之前|去过|停过|逛过|来过|刚去|那家|那个|的|店|地方|位置|吧)+$/.test(
        short,
      )
    ) {
      const shop = /店|家/.test(short)
      result = pool.filter(
        (p) => (!shop || byId.get(p.id)?.room) && (p.floor !== pos.floor || dist(p, pos) > 2.7),
      )
      if (/上上家/.test(short)) result = result.slice(1, 2)
      if (result.length) return go(result[0])
    }
    if (
      floor !== undefined &&
      /^(?:请|麻烦|请问|能不能|能否|可以|能|我想|我要|帮我|直接|带我|领我){0,4}(?:去|到|上|下|回|前往|去到|回到|导航到)?(?:一下|吧|吗|么|好吗|可以吗|谢谢){0,2}$/.test(
        short,
      )
    ) {
      if (floor === pos.floor) return { say: '你现在就在 ' + level(floor) + '。' }
      const exits = pool.filter(
        (p) =>
          (p.kind === 'lift' || p.kind === 'escalator') && (preference === 'fast' || p.kind === preference),
      )
      return limitAnswers(ctx, q, exits, preference, false, true)
    }
    if (descriptor.length >= 2) result = pool.filter((p) => searchText(p).includes(descriptor))
  }
  return limitAnswers(ctx, q, result, preference, recall, closest)
}
