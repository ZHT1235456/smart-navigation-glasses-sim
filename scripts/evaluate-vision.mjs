import { chromium } from '@playwright/test'
import { createServer } from 'vite'
import { writeFileSync, mkdirSync } from 'node:fs'
const server = await createServer({
  configFile: false,
  cacheDir: 'node_modules/.verify-cache',
  optimizeDeps: { entries: ['tests/vision.html'] },
  server: { host: '127.0.0.1', port: 0, hmr: false, watch: null },
  logLevel: 'warn',
})
await server.listen()
const browser = await chromium.launch({
  channel: process.platform === 'win32' ? 'msedge' : undefined,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1080, height: 800 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.stack))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 200))
  })
  await page.goto(server.resolvedUrls.local[0] + 'tests/vision.html')
  await page.waitForFunction(() => 'runScans' in window)
  const results = []
  for (let f = 0; f <= 5; f++) {
    const rows = await page.evaluate((floor) => window.runScans(floor), f)
    console.log(f, rows.length, 'samples')
    results.push(...rows)
  }
  const negative = await page.evaluate(() => window.negativeCases())
  const stats = {}
  for (const test of new Set(results.map((x) => x.test))) {
    const list = results.filter((x) => x.test === test)
    stats[test] = {
      total: list.length,
      correct: list.filter((r) => r.shop === r.matched).length,
      wrong: list.filter((r) => r.matched && r.shop !== r.matched).length,
      acceptedByTracker: list.filter((r) => r.passed).length,
    }
  }
  for (const test of new Set(negative.map((x) => x.test))) {
    const list = negative.filter((x) => x.test === test)
    stats[test] = { total: list.length, falseAccepts: list.filter((r) => r.matched).length }
  }
  console.log(stats)
  mkdirSync('reports', { recursive: true })
  writeFileSync('reports/vision.json', JSON.stringify({ stats, results, negative }, null, 2) + '\n')
  const replay = await page.evaluate(() => window.runReplay())
  console.log(replay.recognized, 'sign observations in', replay.exposures, 'exposures')
  console.table(replay.results)
  writeFileSync('reports/pixel-replay.json', JSON.stringify(replay, null, 2) + '\n')
  if (
    !replay.results[1].visualFixes ||
    !replay.results[3].visualFixes ||
    replay.results[0].syntheticFixes ||
    replay.results[0].visualFixes ||
    replay.results[1].syntheticFixes
  )
    process.exitCode = 1
  if (errors.length) throw new Error(errors.join('\n'))
  if (
    results.some((r) => r.matched && r.shop !== r.matched) ||
    stats.front.correct < stats.front.total * 0.95 ||
    stats.occluded.falseAccepts > 0 ||
    stats.unseen.falseAccepts > 0 ||
    stats.alternate.falseAccepts > 0
  )
    process.exitCode = 1
} finally {
  await browser.close()
  await server.close()
}
