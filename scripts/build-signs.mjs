import { chromium } from '@playwright/test'
import { createServer } from 'vite'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'

const server = await createServer({
  configFile: false,
  server: { host: '127.0.0.1', port: 0, watch: null, hmr: false },
  cacheDir: '.tmp/vmarks12',
  optimizeDeps: { entries: ['art/balconies.html'] },
  logLevel: 'error',
})
await server.listen()
const browser = await chromium.launch({ channel: 'msedge' })
try {
  const page = await browser.newPage({ viewport: { width: 1400, height: 950 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(server.resolvedUrls.local[0] + 'art/balconies.html')
  const entries = await page.evaluate(async () => {
    const { places, level, kindNames } = await import('/src/core/mall.ts')
    const { storeSign, blade } = await import('/src/scene/ink.ts')
    const { motifWords } = await import('/src/core/signs.ts')
    const { interpret } = await import('/src/core/dialogue.ts')
    const selected = new Map()
    const picture = (texture) => {
      const pixels = texture.image.toDataURL('image/webp', 0.985)
      texture.dispose()
      return pixels
    }
    const preferred = [
      '雾铃咖啡',
      '折鲸书局',
      '绯芒美妆',
      '星栈影城',
      '柔汐运动',
      '积木小行星',
      '花雾信箱',
      '琥盏茶社',
      '棱舟数码',
      '绒沫烘焙',
    ]
    for (const p of places.filter((p) => p.room)) {
      if (selected.has(p.name)) {
        const earlier = selected.get(p.name)
        if (earlier.panel !== picture(storeSign(p))) throw Error('Branch signing mismatch ' + p.name)
        earlier.floors.push(level(p.floor))
        continue
      }
      const words = motifWords(p.name).split(' ')
      const turn = interpret('去有' + words[0] + '图案的店', {
        pos: { floor: 1, x: -27.7, z: -13.16 },
        policy: 'fast',
        memory: [],
        running: false,
        goal: null,
        trailLength: 1,
      })
      if (turn.location?.name !== p.name && !turn.options?.some((d) => d.name === p.name))
        throw Error('Unrecognised cue ' + p.name + ' ' + words[0] + ' ' + turn.say)
      selected.set(p.name, {
        name: p.name,
        en: p.sign,
        kind: kindNames[p.kind],
        words,
        floors: [level(p.floor)],
        panel: picture(storeSign(p)),
        blade: picture(blade(p)),
      })
    }
    return [...selected.values()].sort(
      (a, b) =>
        (preferred.includes(a.name) ? preferred.indexOf(a.name) : 100) -
        (preferred.includes(b.name) ? preferred.indexOf(b.name) : 100),
    )
  })
  assert.equal(entries.length, 94)
  assert.equal(new Set(entries.map((e) => e.blade)).size, 94)
  assert.equal(new Set(entries.map((e) => e.panel)).size, 94)
  const html = readFileSync('art/shop-signs.html', 'utf8').replace('__PLATES__', () =>
    JSON.stringify(entries).replaceAll('<', '\\u003c'),
  )
  const file = 'docs/商标与店招.html'
  writeFileSync(file, html)
  mkdirSync('发布版', { recursive: true })
  writeFileSync('发布版/商标与店招.html', html)
  await page.context().setOffline(true)
  await page.goto(pathToFileURL(file).href)
  const number = async (n) => assert.equal(await page.locator('section button').count(), n)
  const check = async () => {
    await page.evaluate(() => Promise.all([...document.images].map((x) => x.decode())))
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  }
  await number(94)
  await check()
  await page.screenshot({ path: 'docs/店招图鉴.png' })
  await page.locator('section button').first().click()
  await page.keyboard.press('ArrowRight')
  assert.match(await page.locator('dialog h2').innerText(), /折鲸书局/)
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: '只看商标' }).click()
  await check()
  await page.screenshot({ path: 'docs/商户图形.png', fullPage: true })
  await page.getByRole('button', { name: '只看商标' }).click()
  await page.setViewportSize({ width: 356, height: 800 })
  for (const floor of ['B1', '1F', '2F', '3F', '4F', '5F']) {
    await page.getByRole('button', { name: floor, exact: true }).click()
    await number(16)
    await check()
  }
  await page.getByRole('button', { name: '全部', exact: true }).click()
  await page.getByLabel('搜索店招').fill('铃铛')
  await number(1)
  await page.getByRole('button', { name: '雾铃咖啡' }).click()
  await check()
  assert.deepEqual(errors, [])
  console.log(
    '94 distinct emblems and signs, 96 shops, all cue examples, six floor filters and two offline screen sizes OK.',
  )
} finally {
  await browser.close()
  await server.close()
}
