// Exercise the local source page and the distributable single file with no network.
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'

const root = new URL('../', import.meta.url)
const output = new URL('.tmp/comparison-check/', root)
mkdirSync(output, { recursive: true })
const browser = await chromium.launch({ channel: 'msedge' })
try {
  for (const [file, standalone] of [
    ['docs/版本对照.html', false],
    ['发布版/发型与商场对照.html', true],
  ]) {
    const errors = []
    const requests = []
    const page = await browser.newPage({ viewport: { width: 1360, height: 850 }, offline: true })
    page.on('pageerror', (err) => errors.push(err.message))
    page.on('request', (req) => requests.push(req.url().slice(0, 160)))
    await page.goto(new URL(file, root).href)
    await page.waitForSelector('#list button')
    const slider = page.locator('#split')
    const states = new Set()
    for (const [category, count] of [
      ['mall', 12],
      ['people', 12],
      ['guide', 12],
    ]) {
      await page.click('#' + category)
      assert.ok(
        (await page.locator('#after').textContent()).includes(
          category === 'mall' ? '1.2.0' : category === 'people' ? '1.1.2' : '1.3.0',
        ),
      )
      const options = page.locator('#list button')
      assert.equal(await options.count(), count)
      for (let i = 0; i < count; i++) {
        const btn = options.nth(i)
        await btn.click()
        const title = await page.locator('#title').innerText()
        if (category === 'guide')
          assert((await page.locator('#after').innerText()).includes(i < 8 ? '1.3.0' : '96.5 cm'))
        assert((await btn.textContent()).endsWith(title))
        assert.equal(await btn.getAttribute('aria-current'), 'true')
        const [width, height] = category === 'mall' ? [912, 570] : [624, 624]
        const samples = await page.evaluate(
          ({ width, height, standalone }) => {
            return [...document.querySelectorAll('canvas')].map((c) => {
              if (c.width !== width || c.height !== height) throw Error('canvas crop')
              if (!standalone) return
              const ctx = c.getContext('2d')
              const rgba = ctx.getImageData(0, 0, width, height).data
              let signature = 0
              for (let p = 0; p < rgba.length; p += 4 * 53) {
                if (!rgba[p + 3]) throw Error('empty area')
                signature =
                  (Math.imul(signature, 31) + rgba[p] + rgba[p + 1] * 257 + rgba[p + 2] * 65537) >>> 0
              }
              return signature
            })
          },
          { width, height, standalone },
        )
        if (standalone) for (const sample of samples) states.add(sample)
      }
      await page.click('#next')
      assert.equal(await options.first().getAttribute('aria-current'), 'true')
      await page.click('#prev')
      assert.equal(await options.last().getAttribute('aria-current'), 'true')
      await options.nth(category === 'mall' ? 0 : 2).click()
      await slider.focus()
      for (const [key, amt] of [
        ['Home', 0],
        ['End', 100],
      ]) {
        await slider.press(key)
        assert.equal(await slider.inputValue(), String(amt))
        assert.equal(await page.locator('.bar').isVisible(), false)
        assert.equal(await page.locator(amt === 0 ? '#after' : '#before').isVisible(), true)
        assert.equal(await page.locator(amt === 0 ? '#before' : '#after').isVisible(), false)
        assert.equal(await page.locator('[data-cut="' + amt + '"]').getAttribute('aria-pressed'), 'true')
      }
      const box = await slider.boundingBox()
      await page.mouse.move(box.x + box.width * 0.18, box.y + box.height * 0.5)
      await page.mouse.down()
      await page.mouse.move(box.x + box.width * 0.71, box.y + box.height * 0.5, { steps: 4 })
      await page.mouse.up()
      const value = Number(await slider.inputValue())
      assert(Math.abs(value - 71) < 2)
      const bar = await page.locator('.bar').boundingBox()
      assert(Math.abs(bar.x + bar.width / 2 - box.x - (box.width * value) / 100) < 1)
      for (const cut of [0, 100, 50]) {
        await page.click('[data-cut="' + cut + '"]')
        assert.equal(await slider.inputValue(), String(cut))
        assert.equal(
          await page
            .locator('#old')
            .evaluate(
              (el) =>
                el.style.getPropertyValue('--range') ||
                getComputedStyle(el).getPropertyValue('--range').trim(),
            ),
          cut + '%',
        )
      }
      if (standalone) {
        for (const [w, h] of [
          [1360, 850],
          [390, 844],
          [320, 650],
        ]) {
          await page.setViewportSize({ width: w, height: h })
          assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
          const frame = await slider.boundingBox()
          assert(Math.abs(frame.width / frame.height - (category === 'mall' ? 1.6 : 1)) < 0.01)
          if (w > 320)
            await page.screenshot({ path: '.tmp/comparison-check/' + category + w + '.png', fullPage: true })
        }
        await page.setViewportSize({ width: 1360, height: 850 })
      }
    }
    await page.click('#guide')
    assert.equal(await page.locator('#title').innerText(), '银翼面盘')
    await page.click('#mall')
    assert.equal(await page.locator('#title').innerText(), '西庭喷泉')
    await page.click('#people')
    assert.equal(await page.locator('#title').innerText(), '高马尾')
    assert.deepEqual(errors, [])
    assert(requests.every((req) => req.startsWith('file:') || req.startsWith('data:')))
    if (standalone) {
      assert.equal(requests.filter((req) => req.startsWith('file:')).length, 1)
      assert.equal(states.size, 72)
    }
    console.log(file + ' OK · 36 pairs, pointer drag, keyboard and saved selection')
    await page.close()
  }
} finally {
  await browser.close()
}
