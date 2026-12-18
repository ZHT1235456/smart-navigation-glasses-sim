import { test, expect } from '@playwright/test'
import { openMenu, enter } from './wearer'
import { mkdirSync } from 'node:fs'
test('水族馆镜片与主题隔离，横竖屏常用操作均可点击', async ({ page }) => {
  test.setTimeout(210_000)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript(() => {
    sessionStorage.setItem('indoor-memory-navigation.eyewalk.v2.mode', 'aquarium')
  })
  await page.goto('/', { waitUntil: 'networkidle' })
  const press = (k: string) => page.keyboard.press(k)
  const advance = async (n = 1) => page.waitForTimeout(n * 160)
  const dialog = page.getByRole('dialog')
  const btn = (name: string) => page.getByRole('button', { name, exact: true })
  mkdirSync('test-results/frames', { recursive: true })
  const save = (name: string) => page.screenshot({ path: 'test-results/frames/sea-' + name + '.png' })
  await expect(page.locator('.tide-mark').first()).toBeVisible()
  await advance(5)
  await openMenu(page, '仿真设置')
  await save('settings')
  await dialog.locator('header .icon').click()
  const input = await enter(page)
  await save('quick')
  await input.fill('带我去看海龟')
  await input.press('Enter')
  await advance(9)
  await expect(page.locator('.route-summary')).toContainText('海龟湾')
  await save('route')
  await page.locator('.route-summary').click()
  await save('directions')
  await dialog.locator('header .icon').click()
  await openMenu(page, '定位实验')
  await save('lab')
  await press('Escape')
  await press('m')
  await save('venues')
  await press('Escape')
  const bad: string[] = []
  for (const [width, height] of [
    [1920, 1080],
    [1136, 760],
    [1024, 560],
    [820, 520],
    [750, 520],
    [660, 485],
    [600, 780],
    [442, 812],
    [390, 772],
    [360, 720],
    [320, 640],
  ]) {
    await page.setViewportSize({ width, height })
    await advance(2)
    const overlap = await page.evaluate(() => {
      const boxes = [
        '.lens-location',
        '.menu-trigger',
        '.window-action',
        '.projection',
        '.mic-dock',
        '.assistant-caption',
        '.optical-action',
      ].flatMap((k) => {
        const b = document.querySelector(k)?.getBoundingClientRect()
        return b?.width && b.height ? [{ k, b }] : []
      })
      const bad: string[] = []
      for (const [i, x] of boxes.entries()) {
        const a = x.b
        if (a.left < -0.1 || a.top < -0.1 || a.right > innerWidth + 0.1 || a.bottom > innerHeight + 0.1)
          bad.push(x.k + ' outside')
        for (const y of boxes.slice(i + 1)) {
          const b = y.b
          if (
            Math.min(a.bottom, b.bottom) > Math.max(a.top, b.top) + 0.5 &&
            Math.min(a.right, b.right) > Math.max(a.left, b.left) + 0.5
          )
            bad.push(x.k + ' / ' + y.k)
        }
      }
      return bad
    })
    for (const note of overlap) bad.push(width + ' ' + note)
    if ([1920, 820, 442, 360, 320].includes(width)) await save('width-' + width)
  }
  await page.setViewportSize({ width: 360, height: 740 })
  await press('j')
  await save('small-book')
  await expect(dialog).toContainText('观测手册')
  await press('Escape')
  await press('b')
  await dialog.locator('.armour-portrait img').evaluate((img) => (img as HTMLImageElement).decode())
  expect(await dialog.locator('.suit-picker').evaluate((s) => s.scrollWidth <= s.clientWidth)).toBeTruthy()
  await save('small-tour')
  await expect(dialog).toContainText('海龟湾')
  await press('Escape')
  await btn('眼镜菜单').click()
  await save('small-menu')
  await btn('切换场馆').click()
  await btn('进入云屿环廊').click()
  await advance(3)
  await expect(page.locator('main')).not.toHaveClass(/aquatic/)
  await expect(page.getByLabel('第一人称商场')).toBeVisible()
  await save('mall-360')
  expect(errors).toEqual([])
  expect(bad).toEqual([])
})
