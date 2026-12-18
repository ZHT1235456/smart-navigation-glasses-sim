import { byId, dist } from './mall'
import { dolls, type ArcadeRound } from './arcade'
import type { Simulator } from './simulator'

export const clues = [
  {
    id: '1-benchGarden',
    title: '树荫里的纸条',
    riddle: '一楼西庭，一棵树从木椅背后探出头。坐在树荫里，听听叶子的声音。',
    hint: '去一楼花园长椅坐下。',
    mark: '叶',
  },
  {
    id: '1-claw',
    title: '毛绒信使',
    riddle: '从树下往亮灯的玻璃柜看。小家伙们等着一只银爪来接，带走任意一只吧。',
    hint: '在一楼的星团抓娃娃机成功抓取一个玩偶。',
    mark: '爪',
  },
  {
    id: '1-s3',
    title: '一杯晨雾',
    riddle: '信使闻到了咖啡香。沿一楼北廊找一个名字里有铃声的地方，停下来看看招牌。',
    hint: '走到一楼雾铃咖啡，等眼镜自动记住地点。',
    mark: '铃',
  },
  {
    id: '2-s6',
    title: '纸页里的鲸',
    riddle: '一头鲸藏进了二楼的书页里。找到它，在书店门口停一停。',
    hint: '到二楼折鲸书局，等眼镜自动记住地点。',
    mark: '鲸',
  },
  {
    id: '2-match',
    title: '最后的星光',
    riddle: '最后六对星星藏在二楼的十二张卡片背后。把它们一对一对送回星空。',
    hint: '在二楼记忆翻牌机配对全部六组图案。',
    mark: '星',
  },
]
export interface Passport {
  /** -1 before accepting, clues.length after completing the trail. */
  chapter: number
  collection: number[]
  bestClaw: number
  bestPairs: number
  pairsWon: number
  contacts: number[]
  rounds: number
}
const count = (value: unknown) =>
  typeof value === 'number' && Number.isSafeInteger(value) && value > 0 ? Math.min(1e7, value) : 0
export function passport(p?: Partial<Passport>): Passport {
  return {
    chapter:
      typeof p?.chapter === 'number' &&
      Number.isInteger(p.chapter) &&
      p.chapter >= 0 &&
      p.chapter <= clues.length
        ? p.chapter
        : -1,
    collection: dolls.map((_, i) => count(p?.collection?.[i])),
    bestClaw: count(p?.bestClaw),
    bestPairs: count(p?.bestPairs),
    pairsWon: count(p?.pairsWon),
    contacts: Array.isArray(p?.contacts)
      ? [...new Set(p.contacts.filter((n) => Number.isInteger(n) && n >= 0 && n < 6000000))].slice(0, 512)
      : [],
    rounds: count(p?.rounds),
  }
}
export const currentClue = (s: Simulator) => clues[s.book.chapter]
export const cluePlace = (s: Simulator) => byId.get(currentClue(s)?.id)
export function stamps(b: Passport) {
  return [
    { name: '初遇', detail: '与一位路人对话', earned: b.contacts.length > 0 },
    { name: '老熟人', detail: '结识五位路人', earned: b.contacts.length >= 5 },
    { name: '小小收藏家', detail: '收齐六种玩偶', earned: b.collection.every((n) => n > 0) },
    { name: '一爪一个', detail: '一局抓到五只', earned: b.bestClaw === 625 },
    { name: '好记性', detail: '翻完一局牌', earned: b.pairsWon > 0 },
    { name: '拾星人', detail: '完成寻宝故事', earned: b.chapter === clues.length },
  ]
}
export function accept(s: Simulator) {
  if (s.book.chapter !== -1) return
  s.book.chapter = 0
  s.onChange()
}
export function collect(s: Simulator, id: string) {
  const clue = currentClue(s)
  if (!clue || clue.id !== id) return
  s.book.chapter++
  s.notify(
    s.book.chapter === clues.length
      ? '星图已点亮，获得「拾星人」徽章'
      : '找到「' + clue.mark + '」印记 · ' + currentClue(s)!.title,
  )
  s.onChange()
  return clue
}
export function discover(s: Simulator) {
  if (s.sea) return
  const place = cluePlace(s)
  if (!place || s.transfer || s.moving || s.pos.floor !== place.floor) return
  if (s.seated && s.recline > 0.94 && s.seat?.id === place.id) collect(s, place.id)
  if (
    place.room &&
    dist(s.pos, place) < 2.75 &&
    s.memory.some((m) => m.id === place.id) &&
    s.detector.recorded
  )
    collect(s, place.id)
}
export function addPrize(s: Simulator, game: ArcadeRound, kind: number) {
  s.book.collection[kind]++
  if (collect(s, game.machine.door.id)) game.earned = s.book.chapter - 1
  s.onChange()
}
export function finish(s: Simulator, game: ArcadeRound) {
  if (game.machine.kind === 'claw') {
    s.book.bestClaw = Math.max(s.book.bestClaw, game.score)
  } else if (game.hits === 6) {
    s.book.bestPairs = Math.max(s.book.bestPairs, game.score)
    s.book.pairsWon++
    if (collect(s, game.machine.door.id)) game.earned = s.book.chapter - 1
  }
  s.onChange()
}
