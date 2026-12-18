// The guide at the default eye height in each venue. These samples use
// production meshes and animation, no debug camera in the application.
import { chromium } from '@playwright/test'
import { createServer } from 'vite'
import { mkdirSync, writeFileSync } from 'node:fs'
const draft = process.argv.includes('--draft')
const width = draft ? 800 : 1600,
  height = draft ? 500 : 1000
const fps = 30
const folder = draft ? '.tmp/guide-check' : '.tmp/guide-frames'
const shots = [
  { suit: 'falcon', f: 1, len: 4.25, label: '赤隼 · 猎隼短喙与挥手', scene: 'greet' },
  { suit: 'falcon', f: 1, len: 4.4, label: '赤隼 · 并肩行走', scene: 'stride' },
  { suit: 'falcon', f: 1, len: 6.47, label: '商场 · 右转指路与举掌等候', scene: 'lead' },
  { suit: 'alloy', f: 1, len: 4.1, label: '银翼 · 雪鸮面盘与摊掌介绍', scene: 'point' },
  { suit: 'falcon', f: 1, len: 5.6, label: '赤隼 · 路人经过时收手让行', scene: 'pass' },
  { suit: 'manta', f: 6, len: 4.4, label: '澜鳐 · 迎接', scene: 'greet' },
  { suit: 'manta', f: 6, len: 6.47, label: '水族馆 · 左转指路与举掌等候', scene: 'lead' },
  { suit: 'manta', f: 6, len: 7.3, label: '鳐鱼浅滩路线 · 停步回看和再次出发', scene: 'route' },
]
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
    const { stepInput } = await import('/scripts/step-input.ts')
    const { walkable } = await import('/src/core/geometry.ts')
    const { heading, catalogue } = await import('/src/core/mall.ts')
    const v = window.studyView
    v.reflect(true)
    let s, base
    const soft = (t) => {
      const u = Math.max(0, Math.min(1, t))
      return u * u * (3 - 2 * u)
    }
    const pi = Math.PI
    window.shoot = async ({ frame, shot, dt, save }) => {
      const { suit, scene, f, len } = shot
      const water = f === 6,
        side = water ? -1 : 1
      const lead = scene === 'lead',
        show = scene === 'point'
      const t = frame * dt,
        a = t / len
      // End with the real aquarium route. Only pause and resume are
      // scripted; the guide chooses its own gait, look and gestures.
      if (scene === 'route') {
        if (frame === 0) {
          s = new Simulator('aquarium')
          s.time = 7
          v.vertical = -0.064
          if (!s.navigate(catalogue.get('6-ray'))) throw Error('missing route')
          v.refresh()
          v.render(s, [])
          await v.ready()
        }
        if (frame < 57 || frame >= 131) stepInput(s, dt)
        else s.tick(dt)
        if (!s.escort.pose || s.escort.pose.floor !== 6) throw Error('unexpected floor')
        if (save) {
          v.refresh()
          v.render(s, [])
          return v.renderer.getContext().getError()
        }
        v.guide.update(s.escort, s.eyes, dt)
        v.lastTime = s.time
        return 0
      }
      if (frame === 0) {
        base = { floor: f, x: water ? -4 : -3.86, z: water ? 10.25 : 17.75 }
        const start = { ...base, z: base.z + 2.16 }
        s = new Simulator(water ? 'aquarium' : 'personal', start)
        s.settings.crowd = scene === 'pass'
        if (scene === 'pass') s.settings.density = 'quiet'
        s.time = water ? 7 : 4
        s.escort.active = true
        s.escort.suit = suit
        s.escort.pose = { ...base }
        s.escort.speed = 0
        s.escort.travel = 0
        s.escort.age = 0
        s.escort.yaw = 0
        s.escort.look = 0
      } else s.time += dt
      const b = s.escort,
        loc = b.pose
      const camera = s.truth
      const pan = soft(a)
      b.age = lead ? 3 + t : t + 0.13
      b.gesture = b.turn = 0
      if (scene === 'pass') {
        // A controlled pass-by. Only the visitor's path and the turn cue
        // are staged. The normal guide controller decides how far to reach.
        camera.x = loc.x - 0.11
        camera.z = loc.z + 2.61
        b.role = 'lead'
        b.age = 3 + t
        b.yaw = 0
        b.look = 0.95 * soft(t / 0.7)
        b.turn = 1.24
        b.gesture = soft(t / 0.45)
        b.pointAt = b.turn
        v.vertical = 0.067 - 0.225
      } else if (scene === 'stride') {
        // Walk alongside the guide at the usual eye height. Pass through
        // a side profile so the feet remain visible for a whole gait cycle.
        b.role = 'lead'
        b.age = 3 + t
        b.speed = 1.32 * soft(t / 0.38)
        b.yaw = pi / 2
        b.look = b.yaw + 0.48 * (1 - soft(t / 1.14))
        const step = b.speed * dt
        b.travel += step
        s.walked += step
        loc.x += step
        camera.x = loc.x + 1.18 - 2.33 * pan
        camera.z = loc.z + 2.17
        v.vertical = 0.067 - 0.264 - 0.016 * Math.sin(pi * a) + 0.003 * Math.sin(s.walked * 4.8)
      } else if (lead) {
        const hold = Math.max(0, t - 4.41)
        const walk = soft(t / 0.47) * (1 - soft((t - 3.81) / 0.6))
        b.role = hold > 0 ? 'wait' : 'lead'
        b.halt = soft(hold / 0.53)
        b.handSide = -side
        b.nod = soft((hold - 0.44) / 0.25) * (1 - soft((hold - 0.7) / 0.37))
        b.speed = 1.24 * walk
        const bend = soft((t - 1.7) / 1.22)
        b.yaw = side * (-0.15 + 1.18 * bend)
        const point = soft((t - 0.58) / 0.69) * (1 - soft((t - 1.72) / 1.1))
        b.look = b.yaw + side * (0.95 * point + soft(hold / 0.68) * 1.5)
        b.turn = side * 1.21 * soft((t - 0.68) / 0.45) * (1 - bend)
        b.gesture = point
        b.pointAt = side * 1.23
        const step = b.speed * dt
        b.travel += step
        s.walked += step
        loc.x += Math.sin(b.yaw) * step
        loc.z -= Math.cos(b.yaw) * step
        const follow = side * (-0.26 + 1.28 * soft((t - 1.97) / 2.38))
        const dist = 2.28 + 0.15 * Math.sin(a * pi) - 0.38 * soft((t - 4.21) / 1.72)
        camera.x = loc.x - Math.sin(follow) * dist
        camera.z = loc.z + Math.cos(follow) * dist
        v.vertical = 0.067 - 0.274 - 0.012 * Math.sin(a * pi) + 0.004 * walk * Math.sin(s.walked * 4.8 + 0.39)
      } else {
        b.role = show ? 'show' : 'meet'
        const reach = show ? 1.42 + pan * 0.51 : 1.91 - pan * 0.98
        const angle = show ? 0.33 - pan * 0.36 : side * (-0.24 + 0.91 * pan)
        camera.x = loc.x + Math.sin(angle) * reach
        camera.z = loc.z + Math.cos(angle) * reach
        b.yaw = pi + (show ? 0.67 : -side * 0.03)
        b.look = heading(loc, camera) + (show ? 0 : side * 0.55 * soft((t - 2.75) / 1.24))
        if (show) {
          b.gesture = soft((t - 0.52) / 0.76) * (1 - soft((t - len + 1.18) / 0.75))
          b.pointAt = b.yaw + 1.13
          b.look += 1.15 * b.gesture
        }
        v.vertical = 0.067 - (show ? 0.2 + pan * 0.092 : 0.354 - pan * 0.3)
      }
      s.yaw = heading(camera, loc) + (scene === 'pass' ? 0.141 : 0)
      if (!walkable(camera) || !walkable(loc))
        throw Error(JSON.stringify({ suit, scene, frame, camera, loc }))
      if (!frame) {
        v.refresh()
        v.render(s, [])
        await v.ready()
        if (scene === 'pass') {
          const walkers = v.people.walkers
          const actor = walkers.people.find((a) => !a.chair && !a.wait)
          if (!actor) throw Error('No passing visitor')
          const update = walkers.update.bind(walkers)
          walkers.update = (time, eye) => {
            update(time, eye)
            const seconds = time - 4,
              velocity = 1.31
            const pos = { floor: f, x: base.x + 1.05, z: base.z - 3.75 + velocity * seconds }
            if (!walkable(pos)) throw Error('Visitor left the aisle')
            Object.assign(actor, {
              pos,
              yaw: pi,
              turn: 0,
              pace: 1,
              velocity,
              speed: velocity,
              phaseDistance: seconds * velocity,
              activity: 'walk',
              chair: undefined,
              phone: 0,
              attention: 0,
              glance: 0,
              wait: 0,
            })
          }
        }
        for (let i = 0; i < 24; i++) v.guide.update(b, s.eyes, dt)
        s.time += dt
      }
      if (save || scene === 'pass') {
        v.refresh()
        v.render(s, [])
        if (scene === 'pass' && [35, 85, 152].includes(frame)) {
          const arm = v.guide.arms.find((a) => a.side < 0)
          const lowered = frame === 85
          if (lowered ? arm.glove.point > 0.1 : arm.glove.point < 0.8)
            throw Error('Lost pass-by cue at ' + frame + ' ' + arm.glove.point)
          if (!v.guide.body.signal.visible) throw Error('Rear arrow was hidden')
        }
        if (suit !== v.guide.suit) throw Error('Guide appearance lost')
        return v.renderer.getContext().getError()
      }
      v.guide.update(b, s.eyes, dt)
      v.lastTime = s.time
      return 0
    }
  })
  let index = 0
  const meta = []
  for (const shot of shots) {
    const from = index + 1
    const n = Math.round(shot.len * fps)
    const samples = [0, 0.22, 0.33, 0.43, 0.52, 0.67, 0.8, 1].map((x) => Math.round(x * (n - 1)))
    for (let frame = 0; frame < n; frame++) {
      const save = !draft || samples.includes(frame)
      const gl = await page.evaluate((data) => window.shoot(data), { shot, frame, dt: 1 / fps, save })
      if (gl || errors.length) throw Error([gl, ...errors].join(' '))
      if (save)
        await page.screenshot({
          type: 'jpeg',
          quality: 96,
          path: folder + '/' + String(++index).padStart(5, '0') + '.jpg',
        })
    }
    meta.push({ from, to: index, label: shot.label })
    console.log(shot.label, from, index)
  }
  writeFileSync(folder + '/shots.json', JSON.stringify({ width, height, index, fps, meta }, null, 2) + '\n')
} finally {
  await browser.close()
  await dev.close()
}
