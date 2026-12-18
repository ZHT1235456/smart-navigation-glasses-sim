// Play entirely through the published first-person controls. Cut only
// long walking stretches. All saved frames have a 30 Hz application clock.
import assert from 'node:assert/strict'
export async function recordAquarium({ page, shot, skip, type, travel, resetTilt, remembered }) {
  const press = (key) => page.keyboard.press(key)
  const menu = page.getByRole('dialog')
  const click = async (name) => menu.getByRole('button', { name, exact: true }).click()
  const arrive = async (name, opts) => {
    const p = await travel({ end: 1.45, ...opts })
    assert.equal(p.name, name)
    return p
  }
  await skip(1200)
  await shot('云屿环廊', 1.4)
  await press('m')
  await shot('两处第一人称场景', 2.35)
  await click('进入澜汀水族馆')
  await page.getByLabel('第一人称水族馆').waitFor()
  resetTilt(0.007)
  await skip(360)
  await shot('鲸鲨与迎宾机器人', 3.25)
  await press('b')
  await shot('六站导览', 2.65)
  await click('开始导览')
  await arrive('远洋巨幕', { lead: 3.66 })
  await shot('巨幕前驻足', 3.5)
  await press('n')
  await arrive('鲨影隧道', { lead: 2.63 })
  await shot('鲨鱼从头顶掠过', 4.8)
  await press('n')
  await arrive('海月展厅', { lead: 1.67 })
  await shot('一楼蓝色水母缸', 4.3)
  await remembered('6-moon')
  await press('f')
  const ring = page.locator('.aim-ring')
  await ring.waitFor()
  await shot('水下取景', 1.14)
  await press('z')
  await shot('二倍变焦', 0.92)
  await press('z')
  await shot('三倍变焦', 0.92)
  const tilts = { 抬高镜头: 'ArrowUp', 压低镜头: 'ArrowDown', 向左转动: 'ArrowLeft', 向右转动: 'ArrowRight' }
  for (let i = 0; i < 28; i++) {
    if ((await ring.getAttribute('data-locked')) === 'true') {
      await press('Space')
      await skip(46)
      if (await page.locator('.marine-print').count()) break
    }
    const key = tilts[(await ring.innerText()).trim()]
    if (key) await page.keyboard.down(key)
    await shot('跟踪漂动的水母', 0.23)
    if (key) await page.keyboard.up(key)
  }
  assert.ok((await menu.innerText({ timeout: 3200 })).includes('蓝色水母'), 'observation')
  await shot('拍下水母', 2.3)
  await click('手册')
  await shot('观测手册', 2.35)
  await press('Escape')
  await press('n')
  await shot('下一处同名展厅', 2.6)
  await arrive('海月展厅', { lead: 1.2, station: '选择上层展厅', ride: '直梯' })
  await shot('二楼粉色展缸', 4.35)
  await remembered('7-moon')
  await press('Tab')
  assert.equal(
    await menu.locator('.place-row').filter({ hasText: '海月展厅' }).count(),
    2,
    'same-name visits',
  )
  await shot('眼镜保留两处记忆', 3.18)
  await press('Tab')
  await type('我刚才看的蓝色水母在哪一层')
  await shot('按颜色找回', 3.24)
  assert.ok((await page.locator('.assistant-caption').innerText()).includes('1F'), 'wrong floor')
  await type('带我过去')
  await arrive('海月展厅', { lead: 2.4 })
  await shot('回到一楼蓝色水母缸', 4.9)
  assert.ok((await page.locator('.lens-location').innerText()).includes('1F'), 'return')
}
