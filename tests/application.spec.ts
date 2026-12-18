import { test, expect } from '@playwright/test'
import { prepareInputs, saved, snap, ask, faster, still, walk, rememberStop, openMenu } from './wearer'

const errors: string[] = []
test.beforeEach(async ({ page }) => {
  errors.length = 0
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 240))
  })
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url() + ' ' + r.status())
  })
  await prepareInputs(page)
  await page.goto('/')
  await expect(page.getByLabel('智能眼镜镜片')).toBeVisible()
  await expect(
    page.locator('.walk,.ask-box,.explore,.guide-card,.bearing,.reticle,.ask-reply,.hud header'),
  ).toHaveCount(0)
  await expect(page).toHaveTitle('智能眼镜室内记忆导航仿真系统')
  await expect(page.getByLabel('第一人称商场')).toBeVisible()
  await expect(page.locator('.render-failure,aside')).toHaveCount(0)
  await expect(page.getByText(/空间视角|俯视图|侧栏/)).toHaveCount(0)
})
test.afterEach(() => expect(errors).toEqual([]))
test('桌面全屏切换，暂停时右上角仍能退出且不写入长期存档', async ({ page }) => {
  await page.addInitScript(() => {
    let fullscreen = true
    const calls: string[] = []
    Object.assign(window, {
      isTauri: true,
      calls,
      __TAURI_INTERNALS__: {
        metadata: { currentWindow: { label: 'main' } },
        invoke: async (cmd: string, args?: { value?: boolean }) => {
          if (cmd === 'plugin:window|is_fullscreen') return fullscreen
          if (cmd === 'plugin:window|set_fullscreen') {
            fullscreen = !!args?.value
            calls.push(String(fullscreen))
          } else calls.push(cmd)
        },
      },
    })
  })
  await page.reload()
  const exit = page.getByRole('button', { name: '退出程序' })
  await expect(exit).toBeVisible()
  const box = await exit.boundingBox()
  expect(box!.x).toBeGreaterThan(page.viewportSize()!.width - 155)
  expect(box!.y).toBeLessThan(72)
  await page.waitForLoadState('networkidle')
  await page.keyboard.press('Shift')
  await page.waitForTimeout(1100)
  await snap(page, 'desktop')
  await page.keyboard.press('F11')
  await page.keyboard.press('F11')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toBeVisible()
  await exit.click({ timeout: 4500 })
  const result = await page.evaluate(() => ({
    calls: Reflect.get(window, 'calls'),
    slot: localStorage.getItem('indoor-memory-navigation.eyewalk.v2.demo'),
  }))
  expect(result.calls.filter((c: string) => c !== 'offline_prepare')).toEqual([
    'false',
    'true',
    'cancel_listening',
    'cancel_npc',
    'plugin:window|close',
  ])
  expect(result.slot).toBeNull()
})
test('浏览器预览通过用户点击进入和退出全屏', async ({ page }) => {
  await page.getByLabel('进入全屏').click()
  await page.getByLabel('退出全屏').click()
  await expect(page.getByLabel('进入全屏')).toBeVisible()
})

test('连续第一人称导航、自动识别记忆、跨层回访与本机恢复', async ({ page }) => {
  const start = await saved(page)
  expect(start.memory).toHaveLength(1)
  expect(start.goal).toBeNull()
  await snap(page, 'start')
  await faster(page)
  await ask(page, '去雾铃咖啡')
  await expect(page.locator('.route-summary')).toContainText('雾铃咖啡')
  await still(page, 900)
  await walk(page)
  await rememberStop(page, '1-s3')
  await expect.poll(async () => !!(await saved(page)).memory[0].photo).toBe(true)
  await snap(page, 'cafe')
  await page.keyboard.press('Tab')
  const diary = page.getByRole('dialog')
  await expect(diary).toContainText('店招识别')
  await expect(diary.getByRole('img', { name: '记忆中的店招' })).toHaveCount(1)
  await snap(page, 'memory')
  await page.keyboard.press('Escape')
  await ask(page, '带我去二楼书店，不走扶梯')
  await expect(page.locator('.route-summary')).toContainText('折鲸书局')
  await page.getByLabel('路线详情').click()
  await expect(diary).toContainText('直梯')
  await expect(diary).not.toContainText('扶梯')
  await snap(page, 'steps')
  await page.keyboard.press('Escape')
  const waiting = async () => {
    await still(page, 720)
    await expect(page.locator('.ride-status')).toHaveCount(0)
  }
  await walk(page, {
    beforeRide: waiting,
    ride: async () => {
      await expect(page.locator('.ride-status')).toContainText('直梯')
      await snap(page, 'lift')
    },
  })
  await rememberStop(page, '2-s6')
  await expect.poll(async () => !!(await saved(page)).memory[0].photo).toBe(true)
  // At 8x time a deliberate wait of 750 ms at the lift counts as a stay.
  // Neither waiting there nor changing floors should invent a shop visit.
  expect((await saved(page)).memory.filter(m=>m.evidence!=='pause').map(m=>m.id))
    .toEqual(['2-s6','1-s3','origin'])
  await ask(page, '上次喝咖啡的那家店在几楼？')
  await expect(page.locator('.assistant-caption')).toContainText('1F')
  await snap(page, 'recall')
  await ask(page, '带我过去')
  await expect(page.locator('.route-summary')).toContainText('雾铃咖啡')
  await walk(page)
  await expect.poll(async () => (await saved(page)).memory[0].visits).toBe(2)
  await page.keyboard.press('Tab')
  await expect(diary).toContainText('2 次')
  await snap(page, 'revisit')
  await page.reload()
  await page.keyboard.press('Tab')
  await expect(diary).toContainText('2 次')
  await expect(diary).toContainText('折鲸书局')
  await expect(diary.getByRole('img', { name: '记忆中的店招' })).toHaveCount(2)
})

test('小窗和多轮问路，松手、输入和暂停都能停止移动', async ({ page }) => {
  await page.setViewportSize({ width: 960, height: 620 })
  await snap(page, 'compact')
  const rects = await page
    .locator('.mic-dock,.lens-location,.menu-trigger,.window-action')
    .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON()))
  expect(rects).toHaveLength(4)
  for (const [i, a] of rects.entries()) {
    expect(a.left).toBeGreaterThanOrEqual(0)
    expect(a.right).toBeLessThanOrEqual(960)
    for (const b of rects.slice(i + 1))
      expect(a.bottom <= b.top || a.top >= b.bottom || a.left >= b.right || a.right <= b.left).toBe(true)
  }
  await page.keyboard.press('Enter')
  await expect(page.getByLabel('用自然语言导航')).toBeFocused()
  await ask(page, '想喝咖啡')
  await expect(page.locator('.options')).toBeVisible()
  await snap(page, 'ask')
  await ask(page, '二楼那家')
  await expect(page.locator('.route-summary')).toContainText('焙月咖啡')

  const at = await saved(page)
  await page.keyboard.press('g')
  await page.keyboard.press('Space')
  await still(page, 500)
  expect((await saved(page)).truth).toEqual(at.truth)
  await page.keyboard.down('w')
  await page.waitForTimeout(1000)
  await page.keyboard.press('Enter')
  await expect(page.getByLabel('用自然语言导航')).toBeVisible()
  await still(page, 600)
  await page.keyboard.up('w')
  expect((await saved(page)).walked).toBeGreaterThan(at.walked)
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toContainText('仿真已暂停')
  await snap(page, 'settings')
  await still(page, 700)
  await page.keyboard.press('Escape')
  await ask(page, '结束导航')
  await expect(page.locator('.route-summary')).toHaveCount(0)
  await page.keyboard.press('t')
  const directory = page.getByLabel('搜索地点')
  await directory.fill('花艺展廊')
  await directory.press('Enter')
  await expect(page.locator('.route-summary')).toContainText('花艺展廊')
})
test('定位样本导出与清空记忆确认', async ({ page }) => {
  await page.keyboard.down('w')
  await page.waitForTimeout(1550)
  await page.keyboard.up('w')
  await page.getByLabel('定位实验').click()
  await expect(page.getByRole('dialog')).toContainText('合成地标校正')
  await snap(page, 'experiment')
  const download = page.waitForEvent('download')
  await page.getByText('导出定位样本 CSV').click()
  const path = await (await download).path()
  const file = await import('node:fs/promises').then((fs) => fs.readFile(path, 'utf8'))
  expect(file).toContain('pdr_error_m')
  expect(file).toContain('synthetic_fixes,visual_fixes,rejected')
  for (const row of file.trim().split('\n').slice(1)) {
    const cols = row.split(',').map(Number)
    expect(cols.length).toBe(14)
    expect(cols[10]).toBe(cols[11] + cols[12])
  }
  expect(file.trim().split('\n').length).toBeGreaterThan(2)
  await page.keyboard.press('Escape')
  await page.keyboard.press('Tab')
  await page.getByText('清空记忆', { exact: true }).click()
  await page.getByText('取消', { exact: true }).click()
  await expect(page.getByRole('dialog')).toContainText('西庭出发点')
  await page.getByText('清空记忆', { exact: true }).click()
  await page.getByText('确认清空', { exact: true }).click()

  expect((await saved(page)).memory).toHaveLength(0)
})
test('走入扶梯无需按键或选层，离开扶梯后不再迈步或转身', async ({ page }) => {
  await faster(page)
  await ask(page, '带我去二楼的西庭扶梯')
  await walk(page, {
    look: false,
    beforeRide: async () => {
      await page.keyboard.press('f')
      await expect(page.getByRole('dialog')).toHaveCount(0)
      await still(page, 820)
      await expect(page.locator('.ride-status')).toHaveCount(0)
    },
    ride: async () => {
      const ride = page.locator('.ride-status')
      await expect(ride).toContainText('西庭扶梯')
      await expect(page.locator('.reticle,.bearing,.ask-box')).toHaveCount(0)
      await page.waitForTimeout(260)
      await snap(page, 'escalator')
    },
  })
  await expect(page.locator('.lens-location')).toContainText('2F')
  await still(page, 790)
})
test('路线详情、口语偏好与存档中的换层方式一致', async ({ page }) => {
  await ask(page, '去五楼看电影，不坐电梯')
  const details = page.getByLabel('路线详情')
  const dialog = page.getByRole('dialog')
  await details.click()
  await expect(dialog).toContainText('扶梯')
  await expect(dialog).not.toContainText('直梯')
  await page.keyboard.press('Escape')
  const at = await saved(page)
  await page.reload()
  await expect(details).toBeVisible()
  await still(page, 640)
  expect((await saved(page)).truth).toEqual(at.truth)
  await openMenu(page, '仿真设置')
  await expect(dialog.getByText('只乘扶梯')).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.press('Escape')
  await ask(page, '我不想坐扶梯')
  await details.click()
  await expect(dialog).toContainText('直梯')
  await expect(dialog).not.toContainText('扶梯')
  await page.keyboard.press('Escape')
  await ask(page, '用时最快')
  await openMenu(page, '仿真设置')
  await expect(dialog.getByText('用时最短')).toHaveAttribute('aria-pressed', 'true')
})

test('关闭窗口后重新启动回到西庭，忽略旧版存档并保留反馈', async ({ page, context }) => {
  await page.waitForLoadState('networkidle')
  const initial = await saved(page)
  await ask(page, '去二楼书店，不走扶梯')
  await expect(page.locator('.route-summary')).toContainText('折鲸书局')
  await page.keyboard.press('m')
  await page.getByRole('button', { name: '进入澜汀水族馆' }).click()
  await expect(page.getByLabel('第一人称水族馆')).toBeVisible()
  await page.evaluate(() => {
    localStorage.setItem('indoor-memory-navigation.eyewalk.v2.mode', 'aquarium')
    localStorage.setItem('indoor-memory-navigation.feedback.v1', '[]')
  })
  await page.close()
  const next = await context.newPage()
  await next.goto('/', { waitUntil: 'networkidle' })
  await expect(next.getByLabel('第一人称商场')).toBeVisible()
  await expect(next.locator('.route-summary')).toHaveCount(0)
  const fresh = await saved(next)
  expect(fresh.truth).toEqual(initial.truth)
  expect(fresh.walked).toBe(0)
  expect(fresh.settings).toEqual(initial.settings)
  expect(fresh.memory.map((m) => m.id)).toEqual(initial.memory.map((m) => m.id))
  expect(await next.evaluate(() => localStorage.getItem('indoor-memory-navigation.feedback.v1'))).toBe('[]')
  await next.close()
})
