// A developer-only walk at the wearer's normal eye height. All pedestrians
// are driven by the same seeded routes, materials and gait as the application.
import { chromium } from '@playwright/test'
import { createServer } from 'vite'
import { mkdirSync } from 'node:fs'
const sets = {
  atrium: [-20.61, -8.789, 3.12, 0.076, 1, 2.24, 1],
  pelagic: [-4, 12.7, 0, 0.155, 6, 0.28, 1],
}
const chosen = Object.keys(sets),
  width = 768,
  height = 448
const folder = 'public/scenes'
mkdirSync(folder, { recursive: true })
const server = await createServer({
  root: '.',
  configFile: false,
  cacheDir: '.tmp/scene-card-cache',
  optimizeDeps: { entries: ['art/walkthrough.html'] },
  server: { host: '127.0.0.1', port: 5253, hmr: false, watch: null },
  logLevel: 'error',
})
await server.listen()
const browser = await chromium.launch({
  channel: 'msedge',
  args: ['--mute-audio', '--enable-unsafe-swiftshader'],
})
let index = 0
const meta = []
try {
  const page = await browser.newPage({ viewport: { width, height } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error' || msg.text().includes('WebGL warning')) errors.push(msg.text().slice(0, 1600))
  })

  await page.goto(server.resolvedUrls.local[0] + 'art/walkthrough.html')
  await page.waitForFunction(() => !!window.studyView, null, { timeout: 18000 })
  await page.evaluate(async () => {
    const { Simulator } = await import('/src/core/simulator.ts')
    const { walkable } = await import('/src/core/geometry.ts')
    const view = window.studyView
    view.reflect(true)
    window.snap = async ([x, z, yaw, pitch, floor = 6, time = 0, crowd = 0]) => {
      let p = { x, z, floor }
      const ok = walkable(p)
      const guest = new Simulator(floor === 6 ? 'aquarium' : 'demo', p)
      guest.settings.crowd = !!crowd
      guest.yaw = yaw

      for (let i = 0; i < Math.ceil(time / 0.05); i++) guest.tick(0.05)
      guest.time = time
      view.crowdedAt = -1
      view.vertical = pitch + 0.067
      view.refresh()
      view.render(guest, [])
      await view.ready()
      const tick = () => new Promise((r) => requestAnimationFrame(r))
      for (let i = 0; i < 2; i++) {
        view.refresh()
        view.render(guest, [])
        await tick()
      }
      const scan = await view.scan()
      return {
        ok,
        calls: view.renderer.info.render.calls,
        tris: view.renderer.info.render.triangles,
        gl: view.renderer.getContext().getError(),
        scan: [scan.place?.id ?? '-', scan.message, scan.similarity?.toFixed(2), scan.glyph?.toFixed(2)],
      }
    }
  })
  for (const key of chosen) {
    const r = await page.evaluate((data) => window.snap(data), sets[key])
    if (errors.length || r.gl) throw Error([r.gl, ...errors].join(' '))
    console.log(key, r.ok ? '' : 'off', r.calls, r.tris, ...r.scan)
    if (!r.ok) throw Error('机位不可达')
    await page.screenshot({ path: folder + '/' + key + '.jpg', quality: 91, type: 'jpeg' })
  }
} finally {
  await browser.close()
  await server.close()
}
