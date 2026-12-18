import { test, expect } from '@playwright/test'
import { prepareInputs, saved, ask, walk, still, snap, faster, rememberStop } from './wearer'
test('商标口令唤起机器人，到店自动记忆，导览在站点等候并支持退出', async ({ page }) => {
  test.setTimeout(240_000)
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (m) => {
    if (m.type() === 'error' || m.text().includes('WebGL warning')) errors.push(m.text().slice(0, 160))
  })

  await prepareInputs(page)
  await page.goto('/', { waitUntil: 'networkidle' })
  const press = (key: string) => page.keyboard.press(key)
  const active = async () => (await saved(page)).escort.active
  const capture = (name: string) => snap(page, name)
  await faster(page)
  await press('b')
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('折鲸书局')
  const suit = (id: string) => dialog.getByRole('button', { name: id, exact: true })
  const checkSuit = async (id: string) => {
    await expect(suit(id)).toHaveAttribute('aria-pressed', 'true')
    const portrait = dialog.getByRole('img', { name: id + '铠甲' })
    await expect(portrait).toBeVisible()
    await portrait.evaluate((img) => (img as HTMLImageElement).decode())
  }
  await checkSuit('赤隼')
  await capture('guide-menu')
  await suit('银翼').click()
  await checkSuit('银翼')
  await capture('guide-alloy')
  await suit('赤隼').click()
  await checkSuit('赤隼')
  await press('Escape')

  await ask(page, '导游，二楼书店在哪里')
  expect(await active()).toBe(false)
  await ask(page, '请机器人带我去有铃铛标志的店')
  expect(await active()).toBe(true)
  const route = page.locator('.route-summary')
  await expect(route).toContainText('雾铃咖啡')
  await expect(page.locator('.assistant-caption')).toContainText('雾铃咖啡')
  await expect(page.locator('.ask-box')).toHaveCount(0)
  await still(page, 3100)
  await expect(page.locator('.assistant-caption')).toHaveCount(0)
  await capture('guide-lead')
  await press('b')
  await suit('澜鳐').click()
  await checkSuit('澜鳐')
  await press('Escape')
  await expect(page.locator('.route-summary')).toContainText('雾铃咖啡')
  await press('b')
  await checkSuit('澜鳐')
  await suit('赤隼').click()
  await press('Escape')

  async function arrived(name: string) {
    const p = await walk(page)
    await expect(page.locator('.tour-subtitle')).toContainText(name)
    await rememberStop(page, p.id)
    await still(page, 650)
  }
  await arrived('雾铃咖啡')
  await capture('guide-cafe')
  await press('Tab')
  await expect(dialog).toContainText('雾铃咖啡')
  await expect(dialog.locator('.place-row').filter({ hasText: '雾铃咖啡' }).locator('img')).toHaveCount(1)
  await press('Tab')
  await press('b')
  await dialog.getByRole('button', { name: '开始导览' }).click()
  await arrived('西庭光瀑')
  await expect(page.locator('.escort-next')).toContainText('雾铃咖啡')
  await capture('guide-ring')
  await press('n')
  await expect(page.locator('.route-summary')).toContainText('雾铃咖啡')

  await still(page, 850)
  await ask(page, '导游，等一下')
  await expect(route).toContainText('引导已暂停')
  await ask(page, '导游换上蓝色披风')
  await press('b')
  await checkSuit('澜鳐')
  await press('Escape')
  await expect(route).toContainText('雾铃咖啡')
  await ask(page, '结束导览')
  expect(await active()).toBe(false)
  await expect(route).toContainText('雾铃咖啡')
  expect(errors).toEqual([])
})

test('只有选好目的地才投射方向，窄窗下文字与镜框控件错开', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' })
  const route = page.locator('.projection')
  await expect(route).toHaveCount(0)
  await page.setViewportSize({ width: 390, height: 828 })
  await ask(page, '叫导游')
  const reply = page.locator('.assistant-caption')
  await expect(reply).toBeVisible()
  expect((await reply.boundingBox())!.y).toBeGreaterThan(510)
  await page.waitForTimeout(800)
  await snap(page, 'guide-narrow')
  await page.getByLabel('收起助手').click()
  await page.keyboard.press('m')
  await page.getByRole('button', { name: '进入澜汀水族馆' }).click()
  await page.getByLabel('第一人称水族馆').waitFor()
  await page.waitForTimeout(650)
  await snap(page, 'sea-narrow')
  await expect(route).toHaveCount(0)
  await ask(page, '导游带我去看海龟')
  await expect(route).toContainText('海龟')
  await expect(page.locator('.lens-location')).toBeHidden()
  for (const width of [390, 650, 801, 1024, 1300, 1360, 1440, 1480, 1600, 1920]) {
    await page.setViewportSize({ width, height: 828 })
    const projection = (await route.boundingBox())!
    for (const name of ['.menu-trigger', '.window-action', '.mic-dock']) {
      const ui = (await page.locator(name).boundingBox())!
      expect(
        projection.y >= ui.y + ui.height ||
          projection.y + projection.height <= ui.y ||
          projection.x + projection.width <= ui.x ||
          projection.x >= ui.x + ui.width,
        name + ' @' + width,
      ).toBeTruthy()
    }
  }
})

test('第二个同名地点仍由导游陪同，简短应答会自行淡出', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' })
  await ask(page, '机器人带我去书店')
  const option = page.locator('.assistant-caption .options button').nth(1)
  await expect(option).toBeVisible()
  expect((await saved(page)).escort.active).toBe(false)
  const name = await option.locator('span').innerText()
  await option.click()
  expect((await saved(page)).escort.active).toBe(true)
  await expect(page.locator('.route-summary')).toContainText(name)
  await expect(page.locator('.assistant-caption')).toContainText(name)
  await expect(page.locator('.ask-box')).toHaveCount(0)
  await ask(page, '带我参观')
  await expect(page.locator('.assistant-caption')).toContainText('第一站')
  await expect(page.locator('.assistant-caption')).toHaveCount(0, { timeout: 10000 })
  await expect(page.locator('.ask-box')).toHaveCount(0)
  expect((await saved(page)).walked).toBe(0)
})
