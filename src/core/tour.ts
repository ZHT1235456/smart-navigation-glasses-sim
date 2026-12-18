import { isSea, seaWalk, galleries } from './ocean'
import { catalogue as byId, nearest, level, dist, type Pose, type Destination } from './mall'
import type { Simulator } from './simulator'
import { motifWords } from './signs'
import { inTrial, trialHint, trialMemory } from './feedback'
import { guideSuits, type GuideSuit } from './escort'

export type GuideOrder = 'welcome' | 'dismiss' | 'begin' | 'next' | 'explain' | 'join' | 'repeat' | GuideSuit
const mallWalk = ['1-west', '1-s3', '2-s6', '2-west', '0-west']
export function itinerary(p: Pose) {
  return isSea(p.floor) ? seaWalk : mallWalk
}
const highlights: Record<string, string> = {
  '6-mural': '蝠鲼沿着蓝色墙面飞向转角。面对这幅画，左边是银潮鱼群，右边通往鳐鱼浅滩。',
  '1-west': '看水池上方的金色圆环。记住这个形状，回程时说“带我回金环喷泉”。',
  '1-s3': '杯口上方有一枚小铃铛。忘了店名时，说“回有铃铛商标的咖啡店”就行。',
  '2-s6': '看门头的鲸尾，下面是两页摊开的书。想回来时可以说“去有鲸尾标志的店”。',
  '2-west': '脚下是透明桥面。一楼的喷泉就在下方，两个视角可以分别记住。',
  '0-west': '留意灯柱旁的折纸飞鸟。它和一楼的金环都在西庭，说“纸鹤”就能区分。',
  '1-east': '跟着蓝色环灯找到东庭。树下的休息区可以坐一会儿。',
}
export function story(p: Destination) {
  const display = galleries.get(p.id)
  if (display) return display.note
  const spot = byId.get(p.id)
  if (highlights[p.id]) return highlights[p.id]
  const cue = motifWords(p.name).split(' ')[0]
  if (cue && spot?.room) return '认一认门头上的' + cue + '。下次可以说“去有' + cue + '标志的店”。'
  if (p.kind === 'lift') return '先按上行或下行，开门后走进轿厢，再按楼层按钮。想避开扶梯，也可以直接说“只坐直梯”。'
  if (p.kind === 'escalator') return '面向扶梯，右侧上行，左侧下行。直接走入开放的梯道，我在出口等你。'
  if (p.kind === 'wc') return '这里是公共卫生间。说“原路返回”可以沿来时的路线回去。'
  if (p.kind === 'gate') return '这是' + level(p.floor) + '的' + p.name + '。可以给这里起一个自己熟悉的名字。'
  if (/-west$/.test(p.id)) return '这里能看到西庭的水景，记住桥面和灯柱，就能辨认这一侧。'
  if (/-east$/.test(p.id)) return '从这里能看到东庭的树冠。另一侧西庭是水景。'
  if (/-(claw|match)$/.test(p.id)) return '按 F 就能开始玩。结束以后，按 J 查看本局收藏。'
  if (/座|椅|休息|沙发/.test(p.name)) return '旁边有空位。按 F 坐下，或直接说“坐下休息”。'
  return '这里是' + level(p.floor) + '的' + p.name + '。停一会儿，眼镜就会自动记住位置。'
}
export function here(s: Simulator) {
  const p = s.reached ?? nearest(s.pos)
  return p && p.floor === s.pos.floor && dist(p, s.pos) < 4 ? p : undefined
}
export function guideResponse(order: GuideOrder, s: Simulator) {
  const a = s.escort,
    now = here(s),
    list = itinerary(s.pos)
  switch (order) {
    case 'falcon':
    case 'manta':
    case 'alloy':
      return (
        '已换上' + guideSuits[order] + '铠甲。' + (s.goal ? '继续前往' + s.goal.name + '。' : '我在你身边。')
      )
    case 'welcome':
      return s.goal
        ? '我来给你带路，目的地是' + s.goal.name + '。' + (s.moving ? '' : '沿箭头走，我会等你。')
        : '我在这里。说“带我参观”，或直接告诉我想去哪里。'
    case 'dismiss':
      return s.goal ? '导游已离开，当前导航继续。' : '导游已离开。需要时按 B 可以再找我。'
    case 'begin':
      return '一起出发吧。第一站是' + byId.get(list[0])!.name + '，到达后按 N 继续。'
    case 'next':
      if (inTrial(s) && a.current === s.reached?.id) {
        if (trialMemory(s) === 'waiting') return '请停留片刻，等眼镜自动记住这一站。'
        if (!a.following) return '请用自己的话找回第一站，比如“' + trialHint(s) + '”。'
      }
      return !a.pending
        ? '还没有开始导览。可以说“带我参观”。'
        : !a.following && s.reached?.id === a.current
          ? '已经到最后一站了，可以自由探索。'
          : s.reached?.id !== a.current
            ? '先到' + byId.get(a.current)!.name + '，再去下一站。'
            : '下一站，' + byId.get(a.following)!.name + '。'
    case 'repeat':
      return '我们回到这一站。'
    case 'explain':
      return now ? now.name + '。' + story(now) : '这个位置离展点还有些距离。到附近后可以说“介绍一下这里”。'
    default:
      return '我来带路。'
  }
}
export function guideAction(order: GuideOrder, s: Simulator) {
  const bot = s.escort
  if (s.transfer) return false
  if (order === 'falcon' || order === 'manta' || order === 'alloy') {
    bot.suit = order
    return bot.enable(s, true)
  }
  if (order === 'dismiss') return bot.enable(s, false)
  if (order === 'begin') return bot.begin(s, itinerary(s.pos))
  if (order === 'next') {
    if (trialMemory(s) === 'waiting') return false
    return bot.next(s)
  }
  if (order === 'repeat' && bot.pending) return s.navigate(byId.get(bot.current)!)
  return bot.enable(s, true)
}
