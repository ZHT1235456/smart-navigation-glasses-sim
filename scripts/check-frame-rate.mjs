// Measure steady-state frame cadence and JS submission time independently.
// Deliberately excludes initial shader compilation, UI, inference and loading.
import { chromium } from '@playwright/test'
import { createServer } from 'vite'
import { writeFileSync, mkdirSync } from 'node:fs'
const dev = await createServer({
  configFile: false,
  cacheDir: '.tmp/fps-vite',
  optimizeDeps: { entries: ['art/walkthrough.html'] },
  server: { host: '127.0.0.1', port: 5238, watch: null, hmr: false },
  logLevel: 'error',
})
await dev.listen()
const browser = await chromium.launch({
  channel: 'msedge',
  args: ['--mute-audio', '--enable-unsafe-swiftshader'],
})
const tests = [
  { name: '入口行走', density: 'lively', width: 1920, height: 1080 },
  { name: '入口行走', density: 'peak', width: 2232, height: 1395 },
  { name: '花园长椅', density: 'lively', point: [-23.52, -12.88, 0.41, -0.163] },
  { name: '西庭中庭', density: 'peak', point: [-19.94, -10.21, 2.868, 0.5] },
  { name: '西庭上行', density: 'lively', ride: 'west' },
  { name: '东庭下行', density: 'peak', ride: 'east' },
  { name: '二楼玻璃连桥', density: 'lively', floor: 2, point: [-23.398, 1.036, 1.575, -0.118] },
  { name: '二楼俯看喷泉', density: 'peak', floor: 2, point: [-22.4, 0.957, 1.731, -0.891] },
  { name: '三楼东庭挑空', density: 'lively', floor: 3, point: [16.36, 8.75, 0.381, -0.727] },
  { name: '四楼外廊', density: 'lively', floor: 4, point: [17, -21.43, 0.08, 0.038] },
  { name: '五楼下行口', density: 'peak', floor: 5, point: [-13.042, -11.58, 3.14, 0.067] },
  { name: '地下光瀑', density: 'lively', floor: 0, point: [-20.686, -8.89, 3.121, 0.103] },
  { name: '地下一层扶梯', density: 'peak', ride: 'basement' },
  { name: '星团抓娃娃', density: 'lively', game: 'claw' },
  { name: '记忆翻牌', density: 'peak', game: 'match' },
  { name: '商场导游行走', density: 'lively', guide: '1-west' },
  { name: '水族馆导游行走', density: 'lively', guide: '6-moon', floor: 6 },
  { name: '远洋巨幕', density: 'lively', floor: 6 },
  { name: '鲨影隧道', density: 'peak', floor: 6, point: [10, -4.18, 0, 0.27] },
  { name: '海月展厅 · 蓝光', density: 'lively', floor: 6, point: [-20.2, 14.52, 0, 0.111] },
  { name: '海月展厅 · 粉光', density: 'peak', floor: 7, point: [6.12, 4.23, -Math.PI / 2, 0.119] },
]
const results = [],
  errors = []
try {
  const page = await browser.newPage()
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error' || msg.text().includes('WebGL warning')) errors.push(msg.text().slice(0, 200))
  })
  for (const test of tests) {
    await page.setViewportSize({ width: test.width || 1920, height: test.height || 1080 })
    await page.goto(dev.resolvedUrls.local[0] + 'art/walkthrough.html')
    await page.waitForFunction(() => !!window.studyView, null, { timeout: 18000 })
    const result = await page.evaluate(async (cfg) => {
      const { Simulator } = await import('/src/core/simulator.ts')
      const { stepInput } = await import('/scripts/step-input.ts')
      const { walkable } = await import('/src/core/geometry.ts')
      const { arcades, ArcadeRound } = await import('/src/core/arcade.ts')
      const { byId } = await import('/src/core/mall.ts')
      const { peopleOnFloor } = await import('/src/core/pedestrians.ts')
      const view = window.studyView,
        renderer = view.renderer,
        gl = renderer.getContext()
      const db = gl.getExtension('WEBGL_debug_renderer_info')
      const sim = new Simulator(cfg.floor === 6 || cfg.floor === 7 ? 'aquarium' : 'demo')
      sim.settings.density = cfg.density
      let movingGuideFrames = 0
      const centre = view.eyes.position.clone()
      if (cfg.guide) {
        // Spawn on the actual walking route, independent of whether a
        // greeter was enabled at this entrance when the scene opened.
        sim.escort.enable(sim, false)
        if (!sim.escort.begin(sim, [cfg.guide])) throw Error('Unreachable guide target ' + cfg.guide)
        view.vertical = -0.064
      }
      if (cfg.point) {
        const [x, z, yaw, v] = cfg.point
        sim.truth = { floor: cfg.floor ?? 1, x, z }
        if (!walkable(sim.truth)) throw new Error('Unwalkable sample ' + cfg.name)
        sim.yaw = yaw
        view.vertical = v
      }
      if (cfg.game) {
        const machine = arcades[1].find((m) => m.kind === cfg.game)
        sim.truth = { ...machine.door }
        sim.yaw = machine.yaw
        sim.round = new ArcadeRound(machine, 276338)
      }
      const up = cfg.ride === 'west'
      if (cfg.ride) {
        const basement = cfg.ride === 'basement'
        const to = byId.get(up ? '2-escalatorWest' : basement ? '0-escalatorWest' : '1-escalator')
        sim.truth.floor = up || basement ? 1 : 2
        sim.transfer = { left: 10, total: 10, to }
      }
      const route = cfg.game || cfg.ride || cfg.point ? [] : sim.route
      const yaw0 = sim.yaw
      const tick = () => new Promise((resolve) => requestAnimationFrame(resolve))
      view.reflect(true)
      view.render(sim, route)
      await view.ready()
      const cpu = [],
        dt = [],
        calls = [],
        tri = []
      let previous
      const frames = 180,
        warm = 42
      for (let i = -warm; i < frames; i++) {
        const now = await tick()
        if (i >= 0) dt.push(now - previous)
        previous = now
        const t = performance.now()
        if (!cfg.guide) sim.time = (i + warm) / 60
        if (cfg.guide) stepInput(sim, 1 / 60)
        else if (cfg.ride) sim.transfer.left = 10 - (9.98 * (i + warm)) / (frames + warm)
        else if (cfg.game) {
          if (i === 0 || (cfg.game === 'match' && i === 32)) sim.round.act(i === 0 ? 0 : 1)
          sim.round.tick(1 / 60)
        } else {
          if (!cfg.point) {
            sim.truth.x += 0.019
            sim.walked += 0.019
          }
          sim.yaw = yaw0 + Math.sin(i * 0.019) * 0.369
        }
        view.render(sim, cfg.guide ? sim.route : route)
        if (i >= 0) {
          cpu.push(performance.now() - t)
          const b = sim.escort
          if (cfg.guide && b.pose && b.speed > 0.15 && view.guide?.group.visible) {
            centre.set(b.pose.x, 1, b.pose.z).project(view.eyes)
            if (Math.abs(centre.x) < 1 && Math.abs(centre.y) < 1 && Math.abs(centre.z) < 1)
              movingGuideFrames++
          }
          calls.push(renderer.info.render.calls)
          tri.push(renderer.info.render.triangles)
        }
      }
      const mean = (r) => r.reduce((a, b) => a + b, 0) / r.length
      const summary = (r) => {
        r.sort((a, b) => a - b)
        return {
          mean: +mean(r).toFixed(2),
          median: +r[r.length >> 1].toFixed(2),
          p95: +r[Math.floor(0.95 * r.length)].toFixed(2),
        }
      }
      const data = {
        scene: cfg.name,
        movingGuideFrames: cfg.guide ? movingGuideFrames : undefined,
        density: cfg.density,
        count: peopleOnFloor(sim.truth.floor, cfg.density),
        width: gl.drawingBufferWidth,
        height: gl.drawingBufferHeight,
        device: db ? gl.getParameter(db.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
        frames,
        warm,
        reflection: view.mirror.visible,
        fps: +(1000 / mean(dt)).toFixed(1),
        frameMs: summary(dt),
        submissionMs: summary(cpu),
        calls: Math.round(mean(calls)),
        triangles: Math.round(mean(tri)),
        glError: gl.getError(),
      }
      view.destroy()
      return data
    }, test)
    if (test.guide && result.movingGuideFrames < result.frames * 0.7)
      throw Error('Guide out of frame ' + JSON.stringify(result))
    if (result.glError || errors.length) throw Error([result.glError, ...errors].join(' '))
    console.log(result.scene, result.density, result.fps, 'fps', result.submissionMs)
    results.push(result)
  }
  mkdirSync('reports', { recursive: true })
  writeFileSync(
    'reports/frames.json',
    JSON.stringify({ engine: 'Edge ' + browser.version(), results }, null, 2) + '\n',
  )
} finally {
  await browser.close()
  await dev.close()
}
