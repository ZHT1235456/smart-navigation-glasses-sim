import { chromium } from '@playwright/test'
import { createServer } from 'vite'

export async function withGallery(callback, dims = { width: 960, height: 600 }) {
  const server = await createServer({
    configFile: false,
    cacheDir: '.tmp/view-index',
    optimizeDeps: { entries: ['art/walkthrough.html'] },
    server: { host: '127.0.0.1', port: 0, hmr: false, watch: null },
    logLevel: 'error',
  })
  await server.listen()
  const browser = await chromium.launch({
    channel: process.platform === 'win32' ? 'msedge' : undefined,
    args: ['--enable-unsafe-swiftshader'],
  })
  try {
    const page = await browser.newPage({ viewport: dims })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.stack))
    page.on('console', (m) => {
      if (m.type() === 'error' || m.text().includes('WebGL warning')) errors.push(m.text().slice(0, 900))
    })
    await page.goto(server.resolvedUrls.local[0] + 'art/walkthrough.html')
    await page.waitForFunction(() => !!window.studyView)

    await page.evaluate(async () => {
      const v = window.studyView
      const { Simulator } = await import('/src/core/simulator.ts')
      const { catalogue } = await import('/src/core/mall.ts')
      const { project, walkable } = await import('/src/core/geometry.ts')
      const { surveys, imageVector } = await import('/src/vision/views.ts')
      let last = -1
      v.reflect(false)
      window.surveys = surveys
      window.captureView = async ({
        id,
        yaw,
        pitch,
        shift = 0,
        along = 0,
        time = 3.72,
        crowd = false,
        guide = false,
        reflect = false,
      }) => {
        const p = catalogue.get(id)
        const eye = project({
          floor: p.floor,
          x: p.x + Math.cos(yaw) * shift + Math.sin(yaw) * along,
          z: p.z + Math.sin(yaw) * shift - Math.cos(yaw) * along,
        })
        if (!walkable(eye)) throw Error(id + ' not walkable')
        const s = new Simulator(p.floor >= 6 ? 'aquarium' : 'personal', eye, 1)
        s.yaw = yaw
        s.settings.crowd = crowd
        s.escort.active = false
        if (guide) {
          s.reached = p
          s.escort.enable(s, true)
          for (let j = 0; j < 68; j++) s.escort.step(s, 0.05)
        }
        s.time = time
        v.reflect(reflect)
        v.vertical = 0.067 + pitch
        if (last !== p.floor) {
          v.refresh()
          v.render(s, [])
          await v.ready()
          last = p.floor
        }
        v.refresh()
        v.render(s, [])
        const vector = imageVector(v.renderer.domElement, v.eyes.fov)
        if (v.renderer.getContext().getError()) throw Error('WebGL ' + id)
        return { eye, vector }
      }
    })
    await callback(page)
    if (errors.length) throw Error(errors.join(' | '))
  } finally {
    await browser.close()
    await server.close()
  }
}
