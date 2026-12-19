import { test, expect } from '@playwright/test'
import { prepareInputs } from './wearer'
test('镜片中英互译并退出回到问路', async ({ page }) => {
  await prepareInputs(page)
  await page.goto('/', { waitUntil: 'networkidle' })
  await page.keyboard.press('l')
  const panel = page.locator('.interpreter')
  await panel.getByText('文字', { exact: true }).click()
  const input = panel.locator('input')
  for (const [line, re] of [
    ['Where is the elevator?', /电梯/],
    ['请在二楼向左转。', /left/i],
  ] as const) {
    await input.fill(line)
    await input.press('Enter')
    await expect(panel.locator('p')).toHaveText(re, { timeout: 40000 })
  }
  await input.press('Escape')
  await expect(panel).toHaveCount(0)
  await page.keyboard.press('Enter')
  await expect(page.getByLabel('用自然语言导航')).toBeVisible()
})
