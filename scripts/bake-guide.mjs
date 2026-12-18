import { chromium } from '@playwright/test'
import { createServer } from 'vite'
import { mkdirSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const check = process.argv.includes('--check')
const width = 456,
  height = 456
const folder = 'public/scenes'
mkdirSync(folder, { recursive: true })
const dev = await createServer({
  configFile: false,
  cacheDir: '.tmp/guide-vite',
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
  const samples = await page.evaluate(async () => {
    const { GuideBody } = await import('/src/scene/guideBody.ts')
    const { Simulator } = await import('/src/core/simulator.ts')
    const { guideSuits } = await import('/src/core/escort.ts')
    const v = window.studyView
    const sc = new v.scene.constructor()
    const r = new v.renderer.constructor({ alpha: true, antialias: true, preserveDrawingBuffer: true })
    r.setSize(innerWidth, innerHeight)
    r.setClearColor(0, 0)
    for (const l of v.scene.children) {
      if (l.isLight) {
        const c = l.clone()
        c.castShadow = false
        sc.add(c)
      }
    }
    const cam = v.eyes.clone()
    cam.aspect = 1
    cam.fov = 33.1
    cam.position.set(0, 1.692, 1.32)
    cam.lookAt(0, 1.622, 0)
    cam.updateProjectionMatrix()
    const res = []
    for (const suit of Object.keys(guideSuits)) {
      const s = new Simulator('personal')
      const b = s.escort
      b.pose = { floor: 1, x: 0, z: 0 }
      b.active = true
      b.yaw = Math.PI - 0.45
      b.look = Math.PI - 0.185
      b.age = 4
      b.role = 'meet'
      const eye = { floor: 1, x: 0, z: 1.32 }
      const g = new GuideBody(suit)
      sc.add(g.group)
      for (let i = 0; i < 9; i++) g.update(b, eye, 1 / 30)
      g.coreGlow.visible = false
      r.render(sc, cam)
      g.coreGlow.visible = true
      const url = r.domElement.toDataURL('image/webp', 0.965)
      const hipHeight = g.hips.position.y * g.group.scale.y
      const chain = (-g.legs[0].shin.position.y - g.legs[0].foot.position.y) * g.group.scale.y
      const shape = g.cape.mesh.geometry
      shape.computeBoundingBox()
      const box = shape.boundingBox.clone()
      const n = shape.attributes.position.count
      let low = Infinity,
        high = -Infinity,
        clearance = Infinity,
        binding = 0,
        behind = 0,
        still = 0,
        relax = 0,
        trail = 0,
        late = 0,
        opening = Infinity
      let turnRight = 0,
        turnLeft = 0,
        arrowBack = 0,
        peak = 0,
        bar = false
      const p = g.group.position.clone(),
        top = g.group.position.clone()
      const dt = 1 / 60
      let samples = 0
      for (let i = 0; i <= 360; i++) {
        b.speed = i < 36 || i >= 242 ? 0 : i < 155 ? 1.46 : 1.94
        b.travel += b.speed * dt
        b.age += dt
        b.role = i < 310 ? 'lead' : 'wait'
        b.turn = i >= 85 && i < 127 ? 1.2 : i >= 158 && i < 211 ? -1.3 : 0
        b.yaw += b.turn * 1.6 * dt
        b.look = b.yaw
        b.pose.x += Math.sin(b.yaw) * b.speed * dt
        b.pose.z -= Math.cos(b.yaw) * b.speed * dt
        eye.x = b.pose.x
        eye.z = b.pose.z + 1.32
        g.update(b, eye, dt)
        g.group.updateMatrixWorld(true)
        if (i % 3) continue
        samples++
        let contact = Infinity
        for (const l of g.legs) contact = Math.min(contact, box.setFromObject(l.foot, true).min.y)
        low = Math.min(low, contact)
        high = Math.max(high, contact)
        if (i === 120) turnRight = g.body.signal.rotation.z
        if (i === 207) turnLeft = g.body.signal.rotation.z
        if (i === 303) arrowBack = g.body.signal.rotation.z
        if (i === 324) bar = g.body.standby.visible && !g.body.signal.visible
        const { position: a } = shape.attributes
        // Track the gap between the inner edges in the pelvis frame.
        opening = Math.min(opening, a.getX(n - 17) - a.getX(n - 18))
        for (let j = 0; j < n; j++) {
          p.fromBufferAttribute(a, j)
          if (!Number.isFinite(p.x + p.y + p.z)) throw Error('cloth instability')
          peak = Math.max(peak, Math.abs(p.x))
          if (j < 33) {
            top
              .fromArray(g.cape.rest, j * 3)
              .sub(g.chest.position)
              .applyQuaternion(g.chest.quaternion)
              .add(g.chest.position)
            binding = Math.max(binding, p.distanceTo(top))
          }
          if (j >= n - 33) {
            behind = Math.max(behind, -p.z)
            if (i === 30) still -= p.z / 33
            if (i === 360) relax -= p.z / 33
            if (i >= 78 && i < 231) {
              trail -= p.z
              late++
            }
          }
          clearance = Math.min(clearance, p.applyMatrix4(g.cape.mesh.matrixWorld).y)
        }
      }
      const round = (x) => +x.toFixed(5)
      res.push({
        suit,
        url,
        hipHeight: round(hipHeight),
        hipToAnkle: round(chain),
        vertices: n,
        frames: 361,
        posesChecked: samples,
        gl: r.getContext().getError(),
        contactMin: round(low),
        contactMax: round(high),
        hemAboveFloor: round(clearance),
        minVentWidth: round(opening * g.group.scale.x),
        bindingError: round(binding),
        maxTrail: round(behind),
        maxLateral: round(peak),
        idle: round(still),
        walking: round(trail / late),
        relaxed: round(relax),
        turnRight: round(turnRight),
        turnLeft: round(turnLeft),
        straight: round(arrowBack),
        waitingBars: bar,
      })
      sc.remove(g.group)
      g.dispose()
    }
    r.dispose()
    return res
  })
  assert.deepEqual(errors, [])
  const report = []
  for (const { url, ...item } of samples) {
    assert.match(url, /^data:image\/webp;base64,/)
    console.log(item.suit, JSON.stringify(item))
    assert.equal(item.gl, 0)
    assert.ok(
      item.contactMin > -0.005 && item.contactMax < 0.005 && item.hipToAnkle > 0.94 && item.hipHeight > 1.04,
      'foot contact',
    )
    assert.ok(
      item.hemAboveFloor > 0.28 && item.minVentWidth > 0.14 && item.bindingError < 0.0001,
      'mantle binding or drag',
    )
    assert.ok(
      item.maxTrail < 1.25 &&
        item.maxLateral < 0.95 &&
        item.walking > item.idle + 0.045 &&
        Math.abs(item.relaxed - item.idle) < 0.075,
      'mantle damping',
    )
    assert.ok(
      item.turnRight > 1.52 && item.turnLeft < -1.52 && Math.abs(item.straight) < 0.01 && item.waitingBars,
      'signals',
    )
    const data = Buffer.from(url.split(',')[1], 'base64')
    assert.ok(data.length > 4096)
    if (!check) writeFileSync(folder + '/' + item.suit + '.webp', data)
    report.push(item)
  }
  mkdirSync('reports', { recursive: true })
  writeFileSync('reports/guide.json', JSON.stringify(report, null, 2) + '\n')
} finally {
  await browser.close()
  await dev.close()
}
