import { test, expect } from '@playwright/test'
import { saved, snap } from './wearer'

// Keep even a broken check from using the visitor's microphone.
test.use({ launchOptions: { args: ['--enable-unsafe-swiftshader', '--use-fake-device-for-media-stream'] } })
test('操作指南按需检测听写模型，不申请麦克风、不执行示例指令', async ({ page }) => {
  test.setTimeout(175000)
  const modelRequests: string[] = []
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('request', (r) => {
    const path = new URL(r.url()).pathname
    if (path.startsWith('/speech/')) modelRequests.push(path)
  })
  await page.addInitScript(() => {
    let count = 0
    Object.defineProperty(window, 'microphoneCalls', { get: () => count })
    navigator.mediaDevices.getUserMedia = async () => {
      count++
      throw new Error('Test must not open a microphone')
    }
  })
  await page.goto('/', { waitUntil: 'networkidle' })
  await expect(page.locator('.mic-dock')).toBeVisible()
  const pos = await saved(page)
  await page.keyboard.press('h')
  const panel = page.getByRole('region', { name: '离线听写检测' })
  await expect(panel).toContainText('按需加载')
  expect(modelRequests).toEqual([])
  await panel.getByRole('button', { name: '检测模型' }).click()
  await expect(panel.getByRole('status')).toContainText('检测通过 · 已识别“我现在在哪里”', { timeout: 90000 })
  await expect(panel).toContainText('模型已就绪')
  await snap(page, 'voice-check')
  await page.keyboard.press('Escape')
  await expect(panel).toHaveCount(0)
  await page.setViewportSize({ width: 360, height: 730 })
  await page.keyboard.press('h')
  await expect(panel).toContainText('模型已就绪')
  await panel.getByRole('button', { name: '检测模型' }).click()
  await expect(panel.getByRole('status')).toContainText('检测通过')
  await expect(panel.getByRole('button', { name: '重新检测' })).toBeVisible()
  expect(await panel.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBeTruthy()
  await snap(page, 'voice-check-small')
  await page.getByRole('button', { name: '关闭', exact: true }).click()
  await expect(panel).toHaveCount(0)
  expect(await page.evaluate(() => Reflect.get(window, 'microphoneCalls'))).toBe(0)
  expect(modelRequests.filter((name) => name.endsWith('model.int8.onnx'))).toHaveLength(1)
  expect(modelRequests.filter((name) => name.endsWith('self-check.wav'))).toHaveLength(2)
  await expect(page.locator('.assistant-caption,.ask-box,.route-summary,.soundcheck')).toHaveCount(0)
  const after = await saved(page)
  expect([after.goal, after.truth, after.yaw, after.walked]).toEqual([
    pos.goal,
    pos.truth,
    pos.yaw,
    pos.walked,
  ])
  expect(errors).toEqual([])
})
