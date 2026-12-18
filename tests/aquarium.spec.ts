import { test, expect } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { prepareInputs, walk, rememberStop, faster, ask as query, still, saved } from './wearer'
test('切换两馆，跨层找回同名水母展，导览和记忆在重开后独立恢复', async ({ page }) => {
  test.setTimeout(420_000)
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (m) => {
    if (m.type() === 'error' || m.text().includes('WebGL warning')) errors.push(m.text().slice(0, 160))
  })
  await prepareInputs(page)
  await page.goto('/', { waitUntil: 'networkidle' })
  const press = (key: string) => page.keyboard.press(key)
  const advance = async (n: number) => page.waitForTimeout(n * 125)
  const ask = (q: string) => query(page, q)
  mkdirSync('test-results/frames', { recursive: true })
  const capture = (id: string) => page.screenshot({ path: 'test-results/frames/' + id + '.png' })
  await ask('去雾铃咖啡')
  await expect(page.locator('.route-summary')).toContainText('雾铃咖啡')

  const dialog = page.getByRole('dialog')
  await press('m')
  await capture('venues')
  await dialog.getByRole('button', { name: '进入澜汀水族馆' }).click()
  await expect(page.getByLabel('第一人称水族馆')).toBeVisible()
  await expect(page.getByLabel('智能眼镜镜片')).toBeVisible()
  await still(page, 970)
  await advance(3)
  await capture('sea-entry')
  await faster(page)
  await press('b')
  await expect(dialog).toContainText('鲨影隧道')
  const suit = (id: string) => dialog.getByRole('button', { name: id, exact: true })
  await expect(suit('澜鳐')).toHaveAttribute('aria-pressed', 'true')
  for (const id of ['银翼', '赤隼', '澜鳐']) {
    await suit(id).click()
    await expect(suit(id)).toHaveAttribute('aria-pressed', 'true')
    await dialog.getByRole('img', { name: id + '铠甲' }).evaluate((img) => (img as HTMLImageElement).decode())
  }
  await capture('sea-tour')
  await dialog.getByRole('button', { name: '开始导览' }).click()
  async function arrived(name: string) {
    await still(page, 300)
    const target = await walk(page)
    await expect(page.locator('.tour-subtitle')).toContainText(name)
    await rememberStop(page, target.id)
    await expect
      .poll(async () => !!(await saved(page)).memory.find((m) => m.id === target.id)?.photo, {
        timeout: 18000,
      })
      .toBe(true)
    await page.waitForTimeout(920)
  }

  await arrived('远洋巨幕')
  await capture('sea-screen')
  await press('Tab')
  await expect(dialog).toContainText('远洋巨幕')
  await expect(dialog.locator('img')).toHaveCount(1)
  await press('Tab')
  await press('n')
  await arrived('鲨影隧道')
  await capture('sea-tunnel')
  await press('n')
  await arrived('海月展厅')
  await capture('sea-blue')
  await expect(page.locator('.optical-action').filter({ hasText: '取景' })).toContainText('蓝色水母')
  await press('f')
  const circle = page.locator('.aim-ring')
  await expect(circle).toBeVisible()
  await press('z')
  await advance(1)
  await expect(page.locator('.optic-power button[aria-pressed=true]')).toHaveText('2×')
  await press('z')
  await advance(1)
  await expect(page.locator('.optic-power button[aria-pressed=true]')).toHaveText('3×')
  const tilt: Record<string, string> = {
    抬高镜头: 'ArrowUp',
    压低镜头: 'ArrowDown',
    向左转动: 'ArrowLeft',
    向右转动: 'ArrowRight',
  }
  let shots = 0
  for (let i = 0; i < 65; i++) {
    await advance(1)
    const ready = await circle.getAttribute('data-locked')
    const key = tilt[await circle.innerText()]
    if (ready === 'true') {
      if (!shots) await capture('sea-lens')
      await press('Space')
      await advance(2)
      shots++
      if (await page.locator('.marine-print').count()) break
    } else if (key) {
      await page.keyboard.down(key)
      await advance(1)
      await page.keyboard.up(key)
    }
  }
  await expect(dialog).toContainText('蓝色水母')
  await capture('sea-photo')
  await dialog.getByRole('button', { name: '手册' }).click()
  await expect(dialog).toContainText('1 / 12')
  await capture('sea-journal')
  await dialog.getByRole('button', { name: '已拍到蓝色水母' }).click()
  await expect(dialog.locator('img')).toHaveAttribute('src', /^data:image\/jpeg/)
  await press('Escape')
  await press('n')
  await expect(page.locator('.route-summary')).toContainText('海月展厅')
  await arrived('海月展厅')
  await expect(page.locator('.lens-location')).toContainText('2F')
  await capture('sea-pink')
  await press('Tab')
  await expect(dialog.locator('.place-row').filter({ hasText: '海月展厅' })).toHaveCount(2)
  await expect(dialog.locator('img')).toHaveCount(4)
  await capture('sea-memory')
  await press('Tab')
  await ask('我刚才看的蓝色水母在哪一层')
  await expect(page.locator('.assistant-caption')).toContainText('1F')
  await capture('sea-ask')
  await ask('带我过去')
  await expect(page.locator('.route-summary')).toContainText('海月展厅')
  await arrived('海月展厅')
  await expect(page.locator('.lens-location')).toContainText('1F')
  await press('m')
  await dialog.getByRole('button', { name: '进入云屿环廊' }).click()
  await advance(3)
  await expect(page.getByLabel('第一人称商场')).toBeVisible()
  await expect(page.locator('.route-summary')).toContainText('雾铃咖啡')
  await press('Tab')
  await expect(dialog).not.toContainText('海月展厅')
  await press('Tab')
  await press('m')
  await dialog.getByRole('button', { name: '进入澜汀水族馆' }).click()
  await advance(3)
  await page.reload({ waitUntil: 'networkidle' })
  await advance(2)
  await expect(page.getByLabel('第一人称水族馆')).toBeVisible()
  await press('Tab')
  await expect(dialog.locator('.place-row').filter({ hasText: '海月展厅' })).toHaveCount(2)
  await expect(dialog.locator('img')).toHaveCount(4)
  await press('Tab')
  await press('j')
  await expect(dialog.getByRole('button', { name: '已拍到蓝色水母' })).toBeVisible()
  expect(errors).toEqual([])
})
