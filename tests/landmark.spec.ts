import { test, expect } from '@playwright/test'
import { prepareInputs, faster, still, walk, ask, rememberStop, saved, snap } from './wearer'

// Exercise the production UI with its own estimator and stored memories.
// Advance at most one visible step at a time, including on slower GPUs.
test('从景物描述找到地下层和一楼的同名西庭，问路、回访并全程手动转头', async ({ page }) => {
  test.setTimeout(240_000)
  const errors: string[] = []
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error' || msg.text().includes('WebGL warning')) errors.push(msg.text().slice(0, 200))
  })
  await prepareInputs(page)
  await page.goto('/', { waitUntil: 'networkidle' })
  await expect(page.getByLabel('第一人称商场')).toBeVisible()
  await faster(page)
  const capture = (name: string) => snap(page, name)
  async function visit(q: string, floor: string, id: string) {
    await ask(page, q)
    await expect(page.locator('.route-summary')).toContainText('西庭光瀑')
    const target = await walk(page)
    await expect(page.locator('.lens-location')).toContainText(floor)
    await rememberStop(page, target.id)
    await still(page, 1180)
    await capture(id)
  }
  await visit('去有折纸飞鸟的水池', 'B1', 'lightfall')
  await visit('去有金色圆环的喷泉', '1F', 'fountain')
  await ask(page, '刚才有折纸飞鸟的水池在哪一层')
  await expect(page.locator('.assistant-caption')).toContainText('B1')
  await capture('landmark-recall')
  await visit('带我过去', 'B1', 'landmark-return')
  await page.keyboard.press('Tab')
  const diary = page.getByRole('dialog')
  await expect(diary).toContainText('2 次')
  await expect(diary.getByText('西庭光瀑', { exact: true })).toHaveCount(2)
  const photos = diary.locator('img.arrival-photo[alt*="西庭光瀑"]')
  await expect(photos).toHaveCount(2)
  const images = await photos.evaluateAll(async (nodes) =>
    Promise.all(
      nodes.map(async (node) => {
        const image = node as HTMLImageElement
        await image.decode()
        const c = document.createElement('canvas')
        c.width = image.naturalWidth
        c.height = image.naturalHeight
        const ctx = c.getContext('2d')!
        ctx.drawImage(image, 0, 0)
        const data = ctx.getImageData(0, 0, c.width, c.height).data
        const bins = new Set<number>()
        for (let i = 0; i < data.length; i += 20) bins.add(data[i] >> 3)
        return { alt: image.alt, src: image.src, w: c.width, h: c.height, bins: bins.size }
      }),
    ),
  )
  expect(images.map((i) => i.alt)).toEqual(['B1 西庭光瀑的到访画面', '1F 西庭光瀑的到访画面'])
  for (const shot of images) {
    expect([shot.w, shot.h]).toEqual([192, 112])
    expect(shot.src.startsWith('data:image/jpeg;base64,')).toBeTruthy()
    expect(shot.src.length).toBeLessThanOrEqual(16000)
    expect(shot.bins).toBeGreaterThan(10)
  }
  expect(images[0].src).not.toBe(images[1].src)
  await capture('landmark-visits')
  await page.keyboard.press('Escape')
  const at = await saved(page)
  await page.keyboard.down('s')
  await page.waitForTimeout(620)
  await page.keyboard.up('s')
  await expect(page.locator('.route-summary')).toHaveCount(0)
  expect((await saved(page)).walked).toBeGreaterThan(at.walked)
  await page.reload({ waitUntil: 'networkidle' })
  await page.keyboard.press('Tab')
  await expect(photos).toHaveCount(2)
  expect(await photos.evaluateAll((nodes) => nodes.map((node) => (node as HTMLImageElement).src))).toEqual(
    images.map((i) => i.src),
  )
  await page.setViewportSize({ width: 390, height: 780 })
  await expect(photos.first()).toBeVisible()
  await capture('landmark-small')
  const search = diary.getByLabel('搜索地点')
  for (const [clue, floor] of [
    ['飞鸟', 'B1'],
    ['金色圆环', '1F'],
  ]) {
    await search.fill(clue)
    await expect(photos).toHaveCount(1)
    await expect(photos.first()).toHaveAttribute('alt', floor + ' 西庭光瀑的到访画面')
  }
  expect(errors).toEqual([])
})
