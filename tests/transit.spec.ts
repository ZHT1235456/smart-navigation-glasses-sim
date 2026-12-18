import { test, expect } from '@playwright/test'
import { prepareInputs, saved, ask, walk, snap } from './wearer'

test('导游跟进直梯，进厢后左右环顾，出梯继续导航', async ({ page }) => {
  test.setTimeout(220000)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await prepareInputs(page)
  await page.goto('/', { waitUntil: 'networkidle' })
  await ask(page, '请机器人带我去二楼书店，不走扶梯')
  expect((await saved(page)).escort.active).toBe(true)
  await walk(page, {
    ride: async () => {
      const turn = async (dx: number, dy: number) => {
        const x = dx > 0 ? 145 : 1190
        await page.mouse.move(x, 375)
        await page.mouse.down()
        await page.mouse.move(x + dx, 375 + dy)
        await page.mouse.up()
        await page.waitForTimeout(350)
      }
      await page.waitForTimeout(2300)
      await turn(-560, 98)
      await snap(page, 'cabin-guide')
      await turn(-715, 0)
      await snap(page, 'cabin-passenger')
      await turn(-520, -98)
    },
  })
  expect((await saved(page)).escort.active).toBe(true)
  expect(errors).toEqual([])
})
