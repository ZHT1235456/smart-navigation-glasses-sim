import { test, expect, type Page } from '@playwright/test'
import { existsSync } from 'node:fs'
import { openMenu, snap, prepareInputs, walk, saved, still, ask, rememberStop } from './wearer'
import { tiles } from '../src/core/arcade'
test.describe.configure({ timeout: 238000 })
const errors: string[] = []
const arrived = async (page: Page, name: string) => {
  await expect(page.locator('.route-summary')).toContainText(name)
  const dest = await walk(page)
  expect(dest.name).toContain(name)
  if (/咖啡|书局/.test(dest.name)) await rememberStop(page, dest.id)
  await still(page, 1050)
}
async function progress(page: Page) {
  return page.evaluate(
    () => JSON.parse(sessionStorage.getItem('indoor-memory-navigation.eyewalk.v2.demo')!).book,
  )
}
test.beforeEach(async ({ page }) => {
  errors.length = 0
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 240))
  })
  await prepareInputs(page)
  await page.goto('/')
  await expect(page.getByLabel('第一人称商场')).toBeVisible()
  await page.waitForLoadState('networkidle')
  await page.waitForTimeout(1350)
})
test.afterEach(() => expect(errors).toEqual([]))
test('手动寻座、坐姿、自然语言起身、切换客流与近场聊天', async ({ page }) => {
  await ask(page, '我累了，找个地方坐坐')
  await arrived(page, '花园长椅')
  await expect(page.locator('.optical-action:not(.interact-person)')).toContainText('坐下')
  await snap(page, 'bench')
  // Look around with the real camera controls until a visitor is in speaking range.
  const visitor = page.locator('.interact-person')
  for (let i = 0; i < 24 && !(await visitor.count()); i++) {
    await page.keyboard.down('e')
    await page.waitForTimeout(196)
    await page.keyboard.up('e')
    await page.waitForTimeout(170)
  }
  await page.keyboard.press('c')
  const chat = page.locator('.talk-box')
  await expect(chat).toBeVisible()
  await expect(chat.getByLabel('发给路人')).toHaveCount(0)
  await snap(page, 'visitor-subtitle')
  await chat.getByLabel('聊天话题').click()
  await chat.getByRole('button', { name: '你在这里做什么呀？' }).click()
  await expect(chat.locator('.talk-line.them')).toHaveCount(2, { timeout: 36500 })
  if (existsSync('local-ai/actor-q4.gguf')) await expect(chat).toContainText('AI 生成')
  await expect(chat.locator('.talk-line').first()).not.toBeVisible()
  await snap(page, 'hello')
  await chat.getByRole('button', { name: '对话记录' }).click()
  await expect(chat.locator('.talk-line').first()).toBeVisible()
  await chat.getByRole('button', { name: '收起记录' }).click()
  await page.keyboard.press('Enter')
  await expect(chat.getByLabel('发给路人')).toBeFocused()
  await chat.getByLabel('发给路人').fill('我想玩抓娃娃')
  await snap(page, 'chat-typing')
  await chat.getByLabel('发给路人').press('Enter')
  await expect(chat.locator('.route-chip')).toContainText('星团抓娃娃机', { timeout: 36500 })
  await snap(page, 'chat')
  await page.keyboard.press('Escape')
  await expect(chat).toHaveCount(0)
  await page.keyboard.press('f')
  const seat = page.locator('.optical-action:not(.interact-person)')
  await expect(seat).toContainText('起身')
  const onSeat = await saved(page)
  await page.waitForTimeout(2410)
  await snap(page, 'seated')
  await ask(page, '站起来')
  await expect(seat).toContainText('坐下')
  expect((await saved(page)).yaw).toBe(onSeat.yaw)
  await page.waitForTimeout(1180)
  await openMenu(page, '仿真设置')
  await page.getByRole('button', { name: '高峰', exact: true }).click()
  await page.getByRole('button', { name: '继续仿真' }).click()
  await page.reload({ waitUntil: 'networkidle' })
  expect((await progress(page)).contacts.length).toBe(1)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: '高峰', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
})
test('手册接取故事、五次抓取、自动记忆、跨层续关、键鼠翻牌和收藏存档', async ({ page }) => {
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: '8×' }).click()
  await page.getByRole('button', { name: '继续仿真' }).click()
  await page.keyboard.press('j')
  await expect(page.locator('.journal')).toBeVisible()
  await snap(page, 'journal')
  await page.getByText('开始寻宝', { exact: true }).click()
  await page.getByText('前往线索地点', { exact: true }).click()
  await arrived(page, '花园长椅')
  await page.locator('.optical-action:not(.interact-person)').click()
  await expect.poll(async () => (await progress(page)).chapter).toBe(1)
  await page.keyboard.press('f')
  await page.waitForTimeout(1050)
  await page.keyboard.press('j')
  await page.locator('.activity-card.claw').click()
  await arrived(page, '星团抓娃娃机')
  await page.keyboard.press('f')
  await expect(page.locator('.play-bar')).toBeVisible()
  await page.waitForTimeout(1150)
  await snap(page, 'claw')
  await page.keyboard.press('Space')
  await expect(page.getByRole('button', { name: /下爪/ })).toBeDisabled()
  await page.keyboard.press('Space')
  await expect(page.locator('.play-stats')).toContainText('剩余 4 爪')
  await page.waitForTimeout(2290)
  await snap(page, 'grab')
  await expect(page.locator('.play-stats strong')).toContainText('1 只')
  await expect.poll(async () => (await progress(page)).chapter).toBe(2)
  await expect(page.locator('.found-quest')).toContainText('「爪」印记')
  await expect(page.getByRole('button', { name: /下爪/ })).toBeEnabled()
  for (let i = 0; i < 4; i++) {
    if (i === 0) {
      await page.keyboard.down('a')
      await page.waitForTimeout(545)
      await page.keyboard.up('a')
    }
    await page.getByRole('button', { name: /下爪/ }).click()
    await expect(page.locator('.play-stats')).toContainText('剩余 ' + (3 - i) + ' 爪')
    if (i < 3) await expect(page.getByRole('button', { name: /下爪/ })).toBeEnabled()
  }
  await expect(page.getByRole('dialog', { name: '本局成绩' })).toBeVisible()
  await expect(page.locator('.quest-reward')).toContainText('下一条线索')
  await snap(page, 'plush')
  await page.locator('.quest-reward').click()
  await page.getByText('前往线索地点', { exact: true }).click()
  await arrived(page, '雾铃咖啡')
  await expect.poll(async () => (await progress(page)).chapter).toBe(3)
  await page.reload()
  await page.keyboard.press('j')
  await expect(page.locator('.quest')).toContainText('纸页里的鲸')
  await page.keyboard.press('Escape')
  await ask(page, '带我去下一条线索')
  await arrived(page, '折鲸书局')
  await expect.poll(async () => (await progress(page)).chapter).toBe(4)
  await page.keyboard.press('j')
  await page.getByText('前往线索地点', { exact: true }).click()
  await arrived(page, '记忆翻牌机')
  await page.locator('.optical-action:not(.interact-person)').click()
  await page.waitForTimeout(880)
  const score = await progress(page)
  const cards = tiles(score.rounds * 276337 + 2)
  const groups = Array.from({ length: 6 }, (_, j) => cards.flatMap((t, i) => (t.kind === j ? [i] : [])))
  let cursor = 0
  const select = async (i: number) => {
    while (cursor % 4 !== i % 4) {
      await page.keyboard.press('ArrowRight')
      cursor = cursor - (cursor % 4) + ((cursor + 1) % 4)
    }
    while (Math.floor(cursor / 4) !== Math.floor(i / 4)) {
      await page.keyboard.press('ArrowDown')
      cursor = (cursor + 4) % 12
    }
    await page.keyboard.press('Space')
  }
  // A real click on the first card, followed by a deliberate mismatch.
  await page.mouse.click(463, 292)
  await expect(page.locator('.play-tip')).toContainText('再翻一张')
  await select(cards.findIndex((t) => t.kind !== cards[0].kind))
  await expect(page.locator('.play-tip')).toContainText('翻开两张')
  for (const [i, pair] of groups.entries()) {
    for (const k of pair) await select(k)
    if (i < 5) await expect(page.locator('.play-stats strong')).toContainText(i + 1 + ' / 6')
    if (i === 2) await snap(page, 'pairs')
  }
  await expect(page.getByText('六对都找到了！')).toBeVisible()
  await expect(page.locator('.quest-reward')).toContainText('拾星人')
  await snap(page, 'award')
  await page.locator('.quest-reward').click()
  await expect(page.locator('.quest')).toContainText('星图已经点亮')
  await snap(page, 'story')
  await page.reload()
  await page.keyboard.press('j')
  await page.getByRole('button', { name: '收藏', exact: true }).click()
  await expect(page.locator('.collection .locked')).not.toHaveCount(6)
  await expect(page.locator('.stamps .earned')).toHaveCount(2)
  await snap(page, 'collection')
})
