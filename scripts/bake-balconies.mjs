import { chromium } from '@playwright/test'
import { createServer } from 'vite'
import { writeFileSync } from 'node:fs'
const dev = await createServer({
  configFile: false,
  cacheDir: '.tmp/upper-vite',
  optimizeDeps: { entries: ['art/balconies.html'] },
  server: { host: '127.0.0.1', port: 5243, watch: null, hmr: false },
  logLevel: 'error',
})
await dev.listen()
const browser = await chromium.launch({ channel: 'msedge', args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.goto(dev.resolvedUrls.local[0] + 'art/balconies.html')
  await page.waitForFunction(() => !!window.bake, null, { timeout: 15000 })
  const bytes = Buffer.from(await page.evaluate(() => window.bake()), 'base64')
  if (errors.length || bytes.length < 100000 || bytes.toString('ascii', 8, 12) !== 'WEBP')
    throw Error('Invalid gallery texture ' + errors.join(' '))
  writeFileSync('public/finishes/balconies.webp', bytes)
  console.log('Baked 80 store windows,', bytes.length, 'bytes')
} finally {
  await browser.close()
  await dev.close()
}
