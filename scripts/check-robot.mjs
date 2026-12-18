// The guide at the default eye height in each venue. These samples use
// production meshes and animation, no debug camera in the application.
import { chromium } from '@playwright/test'
import { createServer } from 'vite'
import { mkdirSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const sets = {
  check: [6, 1.63, -0.22, Math.PI, 'check'],
  sign: [1, 1.36, -0.175, Math.PI, 'wait'],
  signLeft: [1, 1.36, -0.175, Math.PI, 'waitLeft'],
  signNear: [1, 1.16, -0.185, Math.PI + 0.41, 'wait'],
  signAway: [1, 1.31, -0.19, Math.PI - 0.51, 'wait'],
  signWater: [6, 1.42, -0.19, Math.PI, 'waitLeft'],
  signOwl: [1, 1.42, -0.19, Math.PI, 'wait', 'alloy'],
  inviteLeft: [6, 1.55, -0.19, Math.PI, 'inviteLeft'],
  invite: [6, 1.57, -0.22, Math.PI, 'invite'],
  catchup: [1, 1.57, -0.208, Math.PI + 0.23, 'invite'],
  follow: [1, 2.21, -0.29, Math.PI, 'invite'],
  signal: [6, 1.55, -0.21, Math.PI, 'right'],
  left: [6, 1.55, -0.21, Math.PI, 'left'],
  explain: [6, 1.55, -0.235, Math.PI - 0.12, 'show'],
  palm: [1, 1.37, -0.169, 0.1, 'wave'],
  claws: [1, 1.26, -0.22, Math.PI + 0.44, 'right'],
  owl: [1, 0.91, -0.073, 0, 'meet', 'alloy'],
  owlAngle: [1, 1.01, -0.086, 0.79, 'meet', 'alloy'],
  owlShow: [1, 1.44, -0.181, -0.54, 'show', 'alloy'],
  owlRear: [1, 1.02, -0.093, 2.95, 'meet', 'alloy'],
  ray: [6, 0.98, -0.051, 0],
  raySide: [6, 1.01, -0.087, 1.39],
  rayBack: [6, 1.07, -0.083, Math.PI],
  hawkBack: [1, 1.07, -0.083, Math.PI],
  portrait: [1, 0.85, -0.059, 0],
  angle: [1, 0.96, -0.104, 0.61],
  side: [1, 1, -0.094, 1.44],
  back: [1, 1.37, -0.31, Math.PI, 'lead'],
  turn: [1, 1.59, -0.3, Math.PI, 'right'],
  mall: [1, 1.84, -0.36, 0.19],
  greet: [1, 1.54, -0.245, -0.17, 'wave'],
  point: [1, 1.78, -0.261, -0.72, 'show'],
  marine: [6, 1.24, -0.107, 0.34],
  night: [6, 0.95, -0.029, -0.28],
  visitor: [6, 1.97, -0.335, -0.055, 'wave'],
  lead: [6, 1.69, -0.295, Math.PI, 'lead'],
  gait: [6, 2, -0.348, 1.12, 'walk'],
  rear: [1, 2.08, -0.342, Math.PI + 0.31, 'lead'],
  rest: [1, 1.94, -0.36, Math.PI, 'wait'],
  wide: [6, 2.06, -0.35, Math.PI - 0.42, 'lead'],
  escort: [6, 2.32, -0.268, Math.PI + 0.17, 'lead'],
  salute: [6, 2.14, -0.285, 0.26, 'wave'],
  falcon: [1, 2.14, -0.285, -0.22, 'wave'],
  front: [1, 2.12, -0.267, 0],
  walk: [1, 2.13, -0.29, 0.45, 'walk'],
  pace: [1, 2.12, -0.268, 1.51, 'walk'],
  full: [6, 1.85, -0.368, -0.44],
  wait: [6, 1.22, -0.103, 0.27, 'wait'],
}
const label = process.argv[2] || 'robot'
if (!/^[a-z0-9-]+$/i.test(label)) throw Error('label')
const folder = '.tmp/' + label
const width = Number(process.argv[4]) || 1336,
  height = Math.round(width * 0.625)
const ids = process.argv[3] && process.argv[3] !== 'all' ? process.argv[3].split(',') : Object.keys(sets)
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
  await page.evaluate(async () => {
    const { Simulator } = await import('/src/core/simulator.ts')
    const { walkable } = await import('/src/core/geometry.ts')

    const v = window.studyView
    v.reflect(true)
    window.poseGuide = async ([floor, gap, pitch, angle, role = 'meet', suit]) => {
      const start = floor === 6 ? { x: -4, z: 10.8, floor } : { x: 0, z: 19.3, floor }
      const s = new Simulator(floor === 6 ? 'aquarium' : 'personal', start)
      s.settings.crowd = false
      s.yaw = 0
      const b = s.escort
      const mirror = role.endsWith('Left')
      if (mirror) role = role.slice(0, -4)
      b.suit = suit
      b.active = true
      const walk = ['walk', 'right', 'left', 'lead', 'invite', 'check'].includes(role)
      b.role = walk ? 'lead' : role === 'wave' ? 'meet' : role
      b.speed = walk ? 1.2 : 0
      b.yaw = Math.PI - angle
      const turning = role === 'right' || role === 'left'
      const sense = role === 'left' || mirror ? -1 : 1
      b.look =
        b.yaw +
        (turning || role === 'show'
          ? 0.92 * sense
          : role === 'wait' || role === 'check' || role === 'invite'
            ? 1.5 * sense
            : 0)
      b.halt = +(role === 'wait')
      b.invite = +(role === 'invite')
      b.handSide = -sense
      b.gesture = +(role === 'show' || turning)
      b.pointAt = b.yaw + (role === 'show' || turning ? 1.1 * sense : 0)
      b.turn = turning ? 1.06 * sense : 0
      b.pose = { ...start, z: start.z - gap }
      v.vertical = 0.067 + pitch
      s.time = floor === 1 ? 10 : 5
      v.refresh()
      v.render(s, [])
      await v.ready()
      // Walk into the selected mark using actual world translation.
      // The capture camera and final position stay the same for each run.
      const frames = walk ? (role === 'walk' ? 41 : 69) : 41
      const dt = walk ? 1 / 60 : 0.017
      for (let i = 0; i <= frames; i++) {
        b.age = (role === 'wave' ? 0.45 : role === 'invite' ? (floor === 1 ? 0.21 : 0.53) : 4.01) + i * dt
        b.travel = b.speed * i * dt
        const remaining = b.speed * (frames - i) * dt
        b.pose.x = start.x - remaining * Math.sin(b.yaw)
        b.pose.z = start.z - gap + remaining * Math.cos(b.yaw)
        v.guide.update(b, s.eyes, dt)
      }
      s.time += 0.016
      v.refresh()
      v.render(s, [])
      const g = v.guide.group
      let meshes = 0,
        tris = 0
      g.traverse((m) => {
        if (m.isMesh) {
          meshes++
          tris += (m.geometry.index?.count ?? m.geometry.getAttribute('position').count) / 3
        }
      })
      const geo = g.getObjectByProperty('isMesh', true).geometry
      geo.computeBoundingBox()
      const box = geo.boundingBox.clone().setFromObject(g, true)
      return {
        meshes,
        tris,
        top: +box.max.y.toFixed(3),
        bottom: +box.min.y.toFixed(3),
        ok: walkable(s.truth) && walkable(b.pose),
        gl: v.renderer.getContext().getError(),
      }
    }
  })
  const results = []
  for (const id of ids) {
    assert.ok(sets[id])
    const r = await page.evaluate((data) => window.poseGuide(data), sets[id])
    if (errors.length || r.gl) throw Error([r.gl, ...errors].join(' '))
    console.log(id, JSON.stringify(r))
    results.push({ id, ...r })
    await page.screenshot({ path: folder + '/' + id + '.png' })
  }
  writeFileSync(folder + '/stats.json', JSON.stringify(results, null, 2) + '\n')
} finally {
  await browser.close()
  await dev.close()
}
