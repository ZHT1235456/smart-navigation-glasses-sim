import { filmInput } from './film-input.mjs'
import { chromium } from '@playwright/test'
import { preview } from 'vite'
import { mkdirSync, writeFileSync } from 'node:fs'
const draft = process.argv.includes('--draft')
const play = process.argv.includes('--play')
const water = process.argv.includes('--aquarium')
const landmarks = process.argv.includes('--landmarks')
const folder =
  '.tmp/' +
  (water ? 'aquarium' : play ? 'play' : landmarks ? 'landmark' : 'demo') +
  (draft ? '-check' : '-frames')
mkdirSync(folder, { recursive: true })
const width = 1440,
  height = 900,
  fps = 30
const server = await preview({
  configFile: play ? 'vite.config.ts' : false,
  preview: { host: '127.0.0.1', port: 4188, strictPort: true },
  logLevel: 'warn',
})
const browser = await chromium.launch({
  channel: 'msedge',
  args: ['--mute-audio', '--enable-unsafe-swiftshader'],
})
let index = 0,
  meta = []
try {
  const page = await browser.newPage({
    viewport: { width, height },
    locale: 'zh-CN',
  })
  page.setDefaultTimeout(11000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 130))
  })
  await page.clock.install({ time: new Date('2026-12-16T15:00:00+08:00') })
  await page.clock.pauseAt(new Date('2026-12-16T15:00:10+08:00'))
  await page.goto(server.resolvedUrls.local[0], { waitUntil: 'networkidle' })
  await page.getByRole('button', { name: '进入全屏' }).click()
  await page.getByRole('button', { name: '退出全屏' }).waitFor()
  const input = page.getByLabel('用自然语言导航')
  const advance = (ms) => page.clock.fastForward(ms)
  async function skip(ms) {
    while (ms > 0) {
      const n = Math.min(ms, 157)
      await advance(n)
      ms -= n
    }
  }
  const jpeg = async (i) =>
    page.screenshot({
      type: 'jpeg',
      quality: 96,
      path: folder + '/' + String(i).padStart(5, '0') + '.jpg',
      timeout: 15000,
    })
  async function shot(label, duration, task) {
    const count = Math.round(duration * fps)
    let completed = 0
    while (completed < count) {
      const frames = draft && completed > 0 ? Math.min(4, count - completed) : 1
      const from = completed
      completed += frames
      if (task) await task(completed - 1, count)
      await advance(Math.floor((1000 * completed) / fps) - Math.floor((1000 * from) / fps))
      index += frames
      if (!draft || completed === 1 || completed === count) await jpeg(index)
    }
    const state = await page
      .locator(
        '.talk-line.them,.play-stats,.play-tip,.quest-reward,.quest h3,.round-result h2,.stamps .earned,.route-summary,.tour-subtitle,.assistant-caption,.lens-location,.optical-toast,.ride-status,.aim-ring,.marine-print',
      )
      .allTextContents()
    console.log(label, index, state.join(' | ').replace(/\s+/g, ' ').slice(0, 170))
    meta.push({ label, from: index - count + 1, to: index, state })
    if (errors.length) throw Error(errors.join('; '))
  }
  async function type(text) {
    await page.keyboard.press('/')
    let previous = ''
    await shot('询问', Math.max(1.3, text.length * 0.118), async (i, count) => {
      const value = text.slice(0, Math.min(text.length, Math.floor(((i + 1) * text.length * 1.26) / count)))
      if (value !== previous) {
        await input.fill(value)
        previous = value
      }
    })
    await input.press('Enter')
  }
  const drive = filmInput({ page, shot, skip, width, height, fps })
  const tools = { page, shot, skip, type, width, height, ...drive }
  if (water) {
    const { recordAquarium } = await import('./aquarium-film.mjs')
    await recordAquarium(tools)
  } else if (landmarks) {
    const { recordLandmarks } = await import('./landmarks.mjs')
    await recordLandmarks(tools)
  } else if (play) {
    const { record } = await import('./playthrough.mjs')
    await record(tools)
  } else {
    await skip(1200)
    await shot('西庭出发', 1.7)
    await type('去一楼雾铃咖啡')
    await shot('确认路线，等待迈步', 1.85)
    const coffee = await drive.travel({ lead: 4.1, end: 2.2 })
    await shot('认出铃铛店招', 4.68)
    await drive.remembered(coffee.id)
    await type('去二楼书店，不走扶梯')
    await shot('跨层规划', 2.1)
    const bookstore = await drive.travel({ lead: 1.48, end: 1.52, station: '选择二楼', ride: '直梯' })
    await shot('书店到达', 4.28)
    await drive.remembered(bookstore.id)
    await type('上次喝咖啡的那家店在几楼？')
    await shot('记忆问答', 3.2)
    await type('带我过去')
    await shot('回访引导', 1.84)
    const previous = await drive.travel({ end: 2.12 })
    if (previous.id !== coffee.id) throw Error('Unexpected coffee shop')
    await shot('返回咖啡店', 4.59)
    await page.keyboard.press('Tab')
    await shot('查看自动记忆', 3.42)
    const memory = await page.getByRole('dialog').innerText()
    if (!memory.includes('2 次') || !memory.includes('折鲸书局')) throw Error('Missing visits')
  }
  writeFileSync(folder + '/shots.json', JSON.stringify({ index, width, height, fps, meta }, null, 2))
  console.log(index, index / fps)
} finally {
  await browser.close()
  await server.close()
}
