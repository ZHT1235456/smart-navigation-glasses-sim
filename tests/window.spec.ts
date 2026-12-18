import { test, expect } from '@playwright/test'

test('小窗口下关闭面板与右上角窗口按钮互不遮挡', async ({ page }) => {
  test.setTimeout(120000)
  await page.goto('/', { waitUntil: 'networkidle' })
  const action = page.locator('.window-action')
  await expect(action).toBeVisible()
  const dialog = page.getByRole('dialog')
  const checkAndClose = async () => {
    const close = dialog.getByRole('button', { name: /^关闭/ }).first()
    await expect(close).toBeVisible()
    const [win, box] = await Promise.all([action.boundingBox(), dialog.boundingBox()])
    expect(win).toBeTruthy()
    expect(box).toBeTruthy()
    if (!win || !box) return
    const fits = win.y + win.height <= box.y || box.x + box.width <= win.x
    expect(fits, JSON.stringify({ win, box })).toBeTruthy()
    await action.click({ trial: true })
    await close.click({ timeout: 5300 })
    await expect(dialog).toHaveCount(0)
  }
  for (const [width, height] of [
    [360, 740],
    [568, 320],
    [880, 570],
    [1024, 580],
  ]) {
    await page.setViewportSize({ width, height })
    await page.keyboard.press('h')
    await checkAndClose()
    await page.keyboard.press('j')
    await checkAndClose()
  }
  await page.setViewportSize({ width: 360, height: 740 })
  await page.keyboard.press('m')
  await page.getByRole('button', { name: '进入澜汀水族馆' }).click()
  await page.getByLabel('第一人称水族馆').waitFor()
  await page.keyboard.press('j')
  await checkAndClose()
  await page.keyboard.press('b')
  await checkAndClose()
  await page.getByLabel('眼镜菜单').click()
  await checkAndClose()
})
