import { isSea, galleries } from './ocean'
import { byId, dist, allFloors as floors, level, places, seaPlaces, type Destination } from './mall'
import { declinesActivity, interpret } from './dialogue'
import { plan, stats } from './route'
import { currentClue, clues } from './passport'
import type { Simulator } from './simulator'
import type { Neighbour } from '../scene/crowd'

export interface Line {
  from: 'me' | 'them'
  text: string
  source?: 'model' | 'guide'
  place?: Destination
  options?: Destination[]
  mission?: boolean
}
export interface Npc {
  name: string
  trait: string
  role: string
  key: number
  activity: string
  nearby: string
}
export function identity(a: Neighbour): Npc {
  const m = [
    '南舟',
    '小岳',
    '阿川',
    '远青',
    '云树',
    '初阳',
    '景原',
    '星野',
    '言松',
    '云澈',
    '小满',
    '雨城',
    '小池',
    '柏年',
    '子泉',
    '星屿',
  ]
  const f = [
    '阿棠',
    '小岚',
    '云禾',
    '叶枝',
    '小葵',
    '铃音',
    '南枝',
    '今夏',
    '安禾',
    '望舒',
    '小漫',
    '米粒',
    '青禾',
    '思梨',
    '小澄',
    '小桃',
  ]
  const traits = [
    ['插画师', '活泼好奇，随身带速写本，爱研究店招和颜色'],
    ['烘焙爱好者', '爱聊甜点和咖啡，语气随和，走累就找长椅'],
    ['城市徒步客', '观察仔细，爱找藏在拐角的小店，说话干脆'],
    ['玩偶收藏家', '喜欢研究抓娃娃的手感，最喜欢月芽兔，语气俏皮'],
    ['观影爱好者', '对音乐和电影充满热情，喜欢和朋友分享故事'],
    ['植物爱好者', '性格温柔，喜欢晒太阳、观察树影和叶子'],
    ['书友', '爱看推理小说，喜欢猜谜和找线索，话不多'],
    ['拼图玩家', '喜欢记忆翻牌，习惯按行记图案，很乐于分享小窍门'],
  ]
  if (isSea(a.floor))
    traits.splice(
      0,
      traits.length,
      ['海洋摄影爱好者', '喜欢等鱼转身再拍侧面，说话细致'],
      ['速写爱好者', '喜欢画水母的触手，说话活泼'],
      ['散步的游客', '陪朋友来拍照，喜欢找安静的长椅'],
      ['观鸟爱好者', '觉得蝠鲼游起来像鸟在飞，语气轻快'],
      ['自然观察员', '爱观察鱼群一起转向，喜欢提问'],
      ['插画师', '喜欢用蓝色和粉色画水母'],
      ['园艺爱好者', '喜欢看海藻随水流摆动'],
      ['潜水爱好者', '喜欢海龟和珊瑚，语气亲切'],
      ['亲子游客', '带家人来认识海洋动物，耐心随和'],
    )
  const [role, trait] = traits[Math.floor(a.seed / 19) % traits.length]
  const name = (a.id % 2 ? f : m)[(a.seed + a.id * 3) % 16]
  const activity = {
    walk: isSea(a.floor) ? '正在参观展缸' : '正在逛街',
    sit: '坐着休息',
    browse: isSea(a.floor) ? '正在观察水箱' : '正在看橱窗',
    chat: '刚和朋友聊完天',
    phone: '刚看了眼手机',
  }[a.activity]
  const nearby = floors[a.floor]
    .filter((p) => p.room || p.kind === 'exhibit' || p.kind === 'landmark')
    .sort((p, q) => dist(a.pos, p) - dist(a.pos, q))
    .slice(0, 3)
    .map((p) => p.name)
    .join('、')
  return { name, trait, role, key: a.floor * 1000000 + a.seed, activity, nearby }
}

export function greet(n: Npc, s: Simulator, again: boolean): Line {
  const past = s.book.contacts.includes(n.key) || again
  const openers = s.sea
    ? ['喜欢看什么鱼呀？', '你也来拍水母吗？', '要找个地方坐下来看看鱼吗？', '你找到隧道里的鲨鱼了吗？']
    : ['要去哪里逛？', '想找点好玩的吗？', '你也在找星图的碎片吗？', '找店还是找地方歇脚呀？']
  return {
    from: 'them',
    text: past
      ? '又见面啦！上回聊完以后，你逛到哪儿了？'
      : '你好呀，我叫' + n.name + '。' + openers[n.key % 4],
  }
}
export function choiceLabel(p: Destination) {
  const g = galleries.get(p.id)
  return level(p.floor) + ' ' + (g?.subject ?? p.name)
}
function clarifyPlaces(options: Destination[]) {
  return {
    tip: '',
    place: undefined,
    mission: false,
    locked: true,
    options,
    fallback: options.map(choiceLabel).join('，') + '。你想看哪一个？',
  }
}
export function nearbyHelp(q: string, s: Simulator, n: Npc, history: Line[]) {
  const previous = history.findLast((l) => l.from === 'them' && (l.place || l.options))
  const last = previous
    ? { location: previous.place, options: previous.options, say: previous.text }
    : undefined
  if (s.sea) {
    if (/怎么拍|怎样拍|如何拍|怎么取景|怎么变焦|怎么放大|观测手册|在哪拍|拍照.*玩|怎么玩|怎么收集/.test(q)) {
      return {
        tip: '',
        place: undefined,
        mission: false,
        locked: true,
        fallback: '在展缸旁按 F 取景，用滚轮或 Z 变焦。对准它按空格拍照，按 J 翻看观测手册。',
      }
    }
    const answer = interpret(q, {
      pos: s.pos,
      policy: s.settings.policy,
      memory: [],
      goal: null,
      running: false,
      trailLength: 0,
      last,
    })
    if (
      answer.options?.length &&
      answer.options.length <= 3 &&
      answer.options.every((p) => galleries.has(p.id))
    )
      return clarifyPlaces(answer.options)
    let place = answer.location ?? answer.options?.[0]
    if (!place && /最近的|周围|附近|推荐|值得看|好玩|逛逛|喜欢什么/.test(q))
      place = floors[s.pos.floor]
        .filter((p) => p.kind === 'exhibit')
        .sort((a, b) => dist(s.pos, a) - dist(s.pos, b))[0]
    const exhibit = place && galleries.get(place.id)
    const meters = place ? Math.ceil(stats(plan(s.pos, place)).meters) : 0
    const asked = !!place && /几楼|哪一层|几层|多远|多少米|距离|在哪|哪里|哪儿|怎么走/.test(q)
    const tip = place ? level(place.floor) + ' ' + place.name + ' · 步行约 ' + meters + ' m' : ''
    const fallback = place
      ? asked
        ? place.name + '在' + level(place.floor) + '，走过去大约' + meters + '米。'
        : '可以去' + place.name + '。' + (exhibit?.note ?? '我把位置告诉你啦。')
      : /怎么拍|怎么玩|观测|拍照/.test(q)
        ? '到展缸旁按 F 取景，等它游进框里再拍。按 J 能看到你的观测手册。'
        : /我叫|你好|名字/.test(q)
          ? '我叫' + n.name + '。你最喜欢哪种海洋动物？'
          : '我在等鱼群转身的那一刻。你呢？'
    return { tip, fallback, place, mission: false, locked: asked || (!!previous?.options && !!place) }
  }
  if (declinesActivity(q)) {
    const revised = q.match(/(?:改去|改玩|换成|还是去|还是玩|改到|改为去|换到|带我去)(.+)$/)
    if (revised) q = revised[1]
    else
      return {
        tip: '',
        place: undefined,
        mission: false,
        locked: true,
        fallback: '那就先歇一会儿，或者找间感兴趣的小店逛逛？',
      }
  }
  const task = /寻宝|线索|任务|星图|印记|碎片|下一步|下一关|谜底|星光/.test(q)
  const rules = /怎么玩|如何玩|技巧|抓不到|没抓到|怎么抓|规则|怎么操作|怎么翻/.test(q)
  const play = /有什么好玩|推荐.*玩|想玩|娱乐|小游戏|游乐|好玩/.test(q)
  const direct =
    /怎么走|想去|带我|去哪|哪里|洗手间|想找|怎么去|在几楼|在哪|想买|坐下|坐坐|坐的|长椅|沙发|歇脚|休息|喝点|咖啡|甜品|有吃|推荐|书店|影院|火锅|餐厅|电影院|找个|地铁|电梯|抓娃娃|翻牌|座位|逛逛|周围|附近|周边|转转/.test(
      q,
    )
  const part = currentClue(s)
  let place: Destination | undefined
  let fallback = ''
  if (task) {
    if (part) {
      place = byId.get(part.id)
      fallback = part.hint
    } else if (s.book.chapter === -1) {
      fallback = '听说树荫下留着第一张纸条。一起找齐五枚印记吧！'
      place = byId.get(clues[0].id)
    } else fallback = '五枚印记都点亮啦，恭喜你找回星图！'
  } else if (rules) {
    const flip = q.includes('翻牌') || (!q.includes('抓') && previous?.place?.id.endsWith('-match'))
    fallback = flip
      ? '我会按行记，每次翻两张，找到相同的六对就赢啦。'
      : '等圆环亮起再下爪，前后和左右都要对齐。我常常忘记前后！'
    const doors = interpret('最近的' + (flip ? '翻牌机' : '抓娃娃机'), {
      pos: s.pos,
      policy: s.settings.policy,
      memory: [],
      goal: null,
      running: false,
      trailLength: 0,
    })
    place = doors.location
  } else if (
    direct ||
    play ||
    !!previous?.options ||
    /商标|图案|标志|徽标|图标/.test(q) ||
    /那里|这家|它呢|这个|那家|过去|有多远/.test(q) ||
    places.some((p) => q.includes(p.name))
  ) {
    const req =
      play && !/娃娃|翻牌/.test(q)
        ? n.key % 2
          ? '抓娃娃'
          : '翻牌'
        : /吃点|吃饭|想吃|饿了|有吃/.test(q)
          ? '最近的餐厅'
          : q
    const info = interpret(req, {
      pos: s.pos,
      policy: s.settings.policy,
      memory: [],
      goal: null,
      running: false,
      trailLength: 0,
      last,
    })
    if (
      info.options?.length &&
      info.options.length <= 3 &&
      info.options.every((p) => p.name === info.options?.[0].name)
    )
      return clarifyPlaces(info.options)
    const follow = /那里|这家|它呢|这个|那家|过去|有多远|它在几楼/.test(q)
    place = info.location ?? info.options?.[0] ?? (follow ? previous?.place : undefined)
    if (!place && /推荐|玩|逛逛|周围|附近|周边/.test(q))
      place = floors[s.pos.floor].filter((p) => p.room).sort((a, b) => dist(s.pos, a) - dist(s.pos, b))[0]
    if (place) fallback = '我会去' + place.name + '。我帮你把地点标出来了。'
  }
  if (!fallback)
    fallback = /你好|名字|你是谁/.test(q)
      ? '我叫' + n.name + '，是个' + n.role + '。今天你想逛哪儿？'
      : '我对这里还挺熟的，你可以问我哪里好玩，或者问问寻宝线索。'
  const meters = place ? Math.ceil(stats(plan(s.pos, place, s.settings.policy)).meters) : 0
  const tip = place ? level(place.floor) + ' ' + place.name + ' · 步行约 ' + meters + ' m' : ''
  if (place && !task && !rules && /几楼|哪一层|几层|多远|多少米|距离/.test(q)) {
    return {
      tip,
      fallback: place.name + '在' + level(place.floor) + '，从这儿走过去大约' + meters + '米。',
      place,
      mission: false,
      locked: true,
    }
  }
  return { tip, fallback, place, mission: task && s.book.chapter === -1, locked: task || rules }
}

// Local ChatML, limited to the current character and the last two exchanges.
// No camera frame, route trace, other conversations or saved memory is sent.
const clean = (s: string) =>
  s
    .replace(/[<>|\x00-\x1f]/g, ' ')
    .trim()
    .slice(0, 128)
export function promptFor(q: string, n: Npc, s: Simulator, h: Line[], guide: ReturnType<typeof nearbyHelp>) {
  const situation =
    guide.place || guide.mission || /星图|任务|线索/.test(q)
      ? '准确提示是“' + guide.fallback + '”。按提示内容自然地说，别说路线、方向、楼层或距离，眼镜会单独展示。'
      : '你身边有' + n.nearby + '。如果不确定就坦白说。'
  const sys =
    (s.sea ? '你是虚构场馆澜汀水族馆里的普通游客，名字叫' : '你是虚构商场云屿环廊里的普通顾客，名字叫') +
    n.name +
    '，' +
    n.role +
    '，' +
    n.trait +
    '。你在' +
    level(s.pos.floor) +
    n.activity +
    '。' +
    situation +
    '直接用第一人称和眼前的人聊天，只说简体中文，一两句口语，最多五十个字。不要列清单、叙述动作、使用括号，不提真实品牌和地名。只提已给出的地点。'
  const message = (role: string, text: string) => '<|im_start|>' + role + '\n' + text + '<|im_end|>\n'
  const tail = h.slice(-4)
  while (tail[0]?.from === 'them') tail.shift()
  return (
    message('system', sys) +
    tail.map((m) => message(m.from === 'me' ? 'user' : 'assistant', clean(m.text))).join('') +
    message('user', clean(q)) +
    '<|im_start|>assistant\n<think>\n\n</think>\n\n'
  )
}
export function checkedReply(output: string, n: Npc, guide: ReturnType<typeof nearbyHelp>): Line {
  let text = (output.split('</think>').at(-1) ?? '')
    .split(/<\||\[end of text\]|<think>|\n\s*(用户|顾客|玩家)[:：]/)[0]
    .trim()
    .replace(/^[“「"]|[”」"]$/g, '')
    .replace(/（[^）]*）|\([^)]*\)|\*[^*]*\*/g, '')
    .replace(/\s+/g, '')
  if (text.startsWith(n.name + '：')) text = text.slice(n.name.length + 1)
  if (text.length > 82) text = text.match(/^.{5,80}[！。？]/)?.[0] ?? ''
  const fabricated =
    /([负一二三四五六七八九十0-9上下]+[楼层]|[0-9][fF]|[0-9]米|左转|右转|[东西南北]边|元\/|电话|身份证|银行卡|微信|https?|[a-zA-Z]{2,}|系统指令|<|>|\d{5,})/
  const wrongDestination =
    guide.place && places.concat(seaPlaces).some((p) => p.name !== guide.place?.name && text.includes(p.name))
  const usable =
    !guide.locked &&
    !wrongDestination &&
    text.length > 2 &&
    /[\u4e00-\u9fff]/.test(text) &&
    !fabricated.test(text)
  return {
    from: 'them',
    text: usable ? text : guide.fallback,
    place: guide.place,
    mission: guide.mission,
    options: 'options' in guide ? guide.options : undefined,
    source: usable ? 'model' : 'guide',
  }
}
