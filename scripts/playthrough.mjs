// Drive the packaged frontend with ordinary clicks and key presses. Clock
// advances produce even 30 fps footage. The chat response is real local
// inference. Only this demo uses the deal seed to plan the flip sequence.
import { tiles } from '../src/core/arcade.ts'
export async function record({ page, shot, skip, width, height, travel, remembered }) {
  const key = (k) => page.keyboard.press(k)
  const click = (name) => page.getByRole('button', { name, exact: true }).click({ timeout: 4500 })
  const progress = () =>
    page.evaluate(() => JSON.parse(sessionStorage.getItem('indoor-memory-navigation.eyewalk.v2.demo')).book)
  const arrive = async (name, opts = {}) => {
    const p = await travel({ lead: 1.2, end: 1.5, ...opts })
    if (p.name !== name) throw Error('Unexpected attraction ' + p.name)
  }
  const chapter = async (n) => {
    const p = await progress()
    if (p.chapter !== n) throw Error('Expected chapter ' + n + ', at ' + JSON.stringify(p))
  }
  const clue = () => click('前往线索地点')
  await skip(1260)
  await shot('从西庭出发', 1.2)
  await key('j')
  await shot('游乐手册', 2.55)
  await click('开始寻宝')
  await shot('树荫里的纸条', 2.8)
  await clue()
  await arrive('花园长椅', { lead: 3.2 })
  await skip(720)
  for (let n = 0; n < 27 && !(await page.locator('.interact-person').count()); n++) {
    await page.keyboard.down('e')
    await skip(218)
    await page.keyboard.up('e')
    await skip(202)
  }
  await key('c')
  if (!(await page.locator('.talk-box').count())) throw Error('No guest in view')
  await shot('认识新朋友', 1.97)
  await click('聊天话题')
  await shot('选择话题', 1.14)
  await click('你在这里做什么呀？')
  await shot('打个招呼', 1.06)
  await page.locator('.talk-line.them').nth(1).waitFor({ timeout: 35000 })
  if (!(await page.getByText('AI 生成', { exact: true }).count())) {
    await click('打字聊天')
    const box = page.getByLabel('发给路人')
    await box.fill('你今天有什么有趣的发现？')
    await box.press('Enter')
    await page.locator('.talk-line.them').nth(2).waitFor({ timeout: 35000 })
  }
  if (!(await page.getByText('AI 生成', { exact: true }).count())) throw Error('No AI response')
  await shot('听听对方的故事', 3.74)
  await click('聊天话题')
  await click('给我一条线索')
  await shot('询问线索', 2.6)
  await key('Escape')
  await shot('告别', 0.71)
  await key('f')
  await shot('坐下找到印记', 3.08)
  await chapter(1)
  await key('f')
  await skip(960)
  await key('j')
  await shot('毛绒信使', 2.45)
  await clue()
  await arrive('星团抓娃娃机', { lead: 2.21 })
  await skip(790)
  await key('f')
  await shot('瞄准', 1.84)
  await key('Space')
  await shot('第一次下爪', 5.3)
  await chapter(2)
  await page.keyboard.down('d')
  await shot('向右微调', 0.73)
  await page.keyboard.up('d')
  await shot('锁定目标', 0.65)
  await key('Space')
  await shot('第二只玩偶', 5.16)
  await key('Escape')
  await skip(560)
  await key('j')
  await click('收藏')
  await shot('领取玩偶', 2.24)
  await key('Escape')
  await skip(160)
  for (const [name, n] of [
    ['雾铃咖啡', 3],
    ['折鲸书局', 4],
    ['记忆翻牌机', 4],
  ]) {
    await key('j')
    await shot('线索 · ' + name, 2.08)
    await clue()
    await arrive(name)
    await skip(400)
    await shot('到达 · ' + name, 3.48)
    if (name === '雾铃咖啡' || name === '折鲸书局') await remembered(name === '雾铃咖啡' ? '1-s3' : '2-s6')
    await chapter(n)
  }
  await key('f')
  await shot('记忆翻牌', 1.52)
  const cards = tiles((await progress()).rounds * 276337 + 2)
  const select = async (i) =>
    page.mouse.click(width * (0.5 + ((i % 4) - 1.5) * 0.115), height * (0.357 + 0.172 * Math.floor(i / 4)))
  for (const kind of [cards[0].kind, ...[0, 1, 2, 3, 4, 5].filter((k) => k !== cards[0].kind)]) {
    const [a, b] = cards.flatMap((t, i) => (t.kind === kind ? [i] : []))
    await select(a)
    await shot('翻开图案', 0.46)
    await select(b)
    await shot('配对', 1.025)
  }
  await chapter(5)
  await shot('拾星人', 2.87)
  await page.locator('.quest-reward').click()
  await shot('点亮星图', 2.8)
  await click('查看徽章')
  await shot('旅程收藏', 2.6)
}
