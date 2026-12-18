import { chromium } from '@playwright/test'
import { createServer } from 'vite'
import { mkdirSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { checkSignals } from './check-signals.mjs'
const width = 900,
  height = 610
const dev = await createServer({
  configFile: false,
  cacheDir: '.tmp/pace-vite',
  optimizeDeps: { entries: ['art/walkthrough.html'] },
  server: { host: '127.0.0.1', port: 0, watch: null, hmr: false },
  logLevel: 'error',
})
await dev.listen()
const browser = await chromium.launch({
  channel: process.platform === 'win32' ? 'msedge' : undefined,
  args: ['--mute-audio', '--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ viewport: { width, height } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error' || m.text().includes('WebGL warning')) errors.push(m.text().slice(0, 600))
  })
  await page.goto(dev.resolvedUrls.local[0] + 'art/walkthrough.html')
  await page.waitForFunction(() => window.studyView !== undefined)
  const tests = await page.evaluate(async () => {
    const { GuideBody } = await import('/src/scene/guideBody.ts')
    const { Simulator } = await import('/src/core/simulator.ts')
    const { stepInput, enRoute } = await import('/scripts/step-input.ts')
    const { guideAction } = await import('/src/core/tour.ts')
    const { wrap, dist } = await import('/src/core/mall.ts')
    const tests = []
    const stats = (values) => {
      values.sort((a, b) => a - b)
      const q = (p) => +(values[Math.floor((values.length - 1) * p)] ?? 0).toFixed(6)
      return { median: q(0.5), p95: q(0.95), max: q(1) }
    }
    for (const mode of ['straight', 'bend', 'stop', 'pivot', 'demo', 'aquarium']) {
      const route = mode === 'demo' || mode === 'aquarium'
      const s = new Simulator(route ? mode : 'personal')
      const g = new GuideBody(s.sea ? 'manta' : mode === 'pivot' ? 'alloy' : 'falcon')
      const b = s.escort
      const sample = g.group.position.clone()
      const hz = route ? 30 : 60,
        dt = 1 / hz
      let sole = [{}, {}],
        prevYaw,
        prevFloor,
        frames = 0,
        minY = 1,
        maxY = -1,
        lift = 0,
        maxTurn = 0,
        minGap = Infinity
      const drift = [],
        swing = []
      const release = () => {
        for (const a of sole) if (a.hold) drift.push(a.drift)
        sole = [{}, {}]
        prevYaw = undefined
      }
      // Measure the sole in hall space after all joints, the scale and
      // the root transform have been applied. Count one maximum horizontal
      // excursion per support interval. Floor changes break the interval.
      function read() {
        const pos = b.pose
        if (!pos) {
          release()
          return
        }
        if (pos.floor !== prevFloor) release()
        prevFloor = pos.floor
        if (route) minGap = Math.min(minGap, dist(pos, s.truth))
        const eye = route ? s.truth : { floor: pos.floor, x: pos.x, z: pos.z + 3.2 }
        g.update(b, eye, dt)
        g.group.updateMatrixWorld(true)
        if (!g.group.visible) throw Error(mode + ' hidden guide at ' + frames)
        if (prevYaw !== undefined) maxTurn = Math.max(maxTurn, Math.abs(wrap(b.yaw - prevYaw)) / dt)
        prevYaw = b.yaw
        let floor = Infinity
        for (const [j, { foot }] of g.legs.entries()) {
          const a = sole[j]
          const p = sample.set(0, -0.0945, 0.043).applyMatrix4(foot.matrixWorld)
          const contact = p.y < 0.004
          lift = Math.max(lift, p.y)
          floor = Math.min(floor, p.y)
          if (contact) {
            if (!a.hold) {
              a.onX = p.x
              a.onZ = p.z
              a.drift = 0
            } else a.drift = Math.max(a.drift, Math.hypot(p.x - a.onX, p.z - a.onZ))
          } else if (a.hold) drift.push(a.drift)
          else if (a.x !== undefined) swing.push(Math.hypot(p.x - a.x, p.y - a.y, p.z - a.z) / dt)
          a.hold = contact
          a.x = p.x
          a.y = p.y
          a.z = p.z
        }
        minY = Math.min(minY, floor)
        maxY = Math.max(maxY, floor)
        frames++
      }
      if (route) {
        guideAction('begin', s)
        read()
        for (let i = 0; i < 25000; i++) {
          stepInput(s, dt)
          read()
          if (!enRoute(s)) {
            for (let j = 0; j < 70; j++) {
              s.tick(dt)
              read()
            }
            if (!guideAction('next', s)) break
          }
        }
        if (!s.reached || s.escort.following) throw Error(mode + ' incomplete guide route')
      } else {
        b.pose = { x: 0, z: 0, floor: 1 }
        b.age = 5
        b.role = 'lead'
        for (let i = 0; i < 720; i++) {
          const t = i * dt,
            cycle = t % 3.8
          b.speed =
            mode === 'stop'
              ? Math.max(0, Math.min(1.45, 3.7 * cycle, 3.7 * (2.3 - cycle)))
              : mode === 'pivot'
                ? 0
                : 1.35
          b.yaw =
            mode === 'pivot' ? Math.PI * Math.cos(1.7 * t) : mode === 'bend' ? Math.sin(t * 1.42) * 1.2 : 0
          b.look = b.yaw
          const step = b.speed * dt
          b.travel += step
          b.age += dt
          b.pose.x += step * Math.sin(b.yaw)
          b.pose.z -= step * Math.cos(b.yaw)
          read()
        }
      }
      release()
      const r = (x) => +x.toFixed(6)
      tests.push({
        mode,
        hz,
        frames,
        stanceIntervals: drift.length,
        soleRangeM: [r(minY), r(maxY)],
        maxLiftM: r(lift),
        stanceDriftM: stats(drift),
        swingMps: stats(swing),
        peakTurnRadPerSec: r(maxTurn),
        minViewerGapM: route ? r(minGap) : undefined,
      })
      g.dispose()
    }
    return tests
  })
  assert.deepEqual(errors, [])
  for (const t of tests) {
    console.log(t.mode, JSON.stringify(t))
    assert.ok(t.frames > 700 && t.stanceIntervals > 10 && t.maxLiftM > 0.035, t.mode + ' no steps')
    assert.ok(t.soleRangeM[0] > -0.003 && t.soleRangeM[1] < 0.004, t.mode + ' lost support')
    assert.ok(t.stanceDriftM.p95 < 0.002 && t.stanceDriftM.max < 0.005, t.mode + ' foot slide')
    assert.ok(t.peakTurnRadPerSec < 5.5 && t.swingMps.max < 12, t.mode + ' abrupt turn')
    if (t.minViewerGapM !== undefined) assert.ok(t.minViewerGapM > 0.76, t.mode + ' close pass')
  }
  mkdirSync('reports', { recursive: true })
  writeFileSync('reports/stride.json', JSON.stringify(tests, null, 2) + '\n')
  await checkSignals(page)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await dev.close()
}
