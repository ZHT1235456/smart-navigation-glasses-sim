// First-person detail reel. Only the recording lens changes. The heads,
// poses, lighting and conversation reactions come from the running simulation.
import { chromium } from '@playwright/test'
import { createServer } from 'vite'
import { mkdirSync, writeFileSync } from 'node:fs'
const shots = [
  {
    label: '店前问路',
    index: 122,
    id: 6,
    x: -21.02,
    z: 27.85,
    yaw: -0.564,
    hello: 0.54,
    seconds: 4.7,
    fov: 25,
  },
  {
    label: '西庭花园',
    index: 131,
    id: 3,
    x: -20.7,
    z: -14.76,
    yaw: -0.432,
    hello: 0.61,
    seconds: 4.6,
    fov: 21,
  },
  {
    label: '北庭问候',
    index: 73,
    id: 0,
    x: -18.06,
    z: -19.94,
    yaw: -1.192,
    hello: 0.04,
    seconds: 4.45,
    fov: 26,
  },
  {
    label: '橱窗回眸',
    index: 108,
    id: 13,
    x: -21.81,
    z: -24.2,
    yaw: 2.437,
    hello: 0.54,
    seconds: 4.8,
    fov: 23,
  },
  {
    label: '长椅抬头',
    index: 123,
    id: 11,
    x: -36.72,
    z: 11.02,
    yaw: 0.69,
    hello: 0.65,
    seconds: 4.75,
    fov: 23,
  },
]
const draft = process.argv.includes('--draft')
const folder = '.tmp/' + (draft ? 'face-check' : 'face-frames')
const width = draft ? 832 : 1440,
  height = draft ? 520 : 900,
  fps = 30
mkdirSync(folder, { recursive: true })
const server = await createServer({
  configFile: false,
  cacheDir: '.tmp/express-vite',
  optimizeDeps: { entries: ['art/walkthrough.html'] },
  server: { host: '127.0.0.1', port: 5235, hmr: false, watch: null },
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
    if (msg.type() === 'error' || msg.text().includes('WebGL warning')) errors.push(msg.text().slice(0, 300))
  })
  for (const shot of shots) {
    await page.goto(server.resolvedUrls.local[0] + 'art/walkthrough.html')
    await page.waitForFunction(() => !!window.studyView, null, { timeout: 12000 })
    try {
      const setup = await page.evaluate(async (s) => {
        const { Simulator } = await import('/src/core/simulator.ts')
        const { walkable, visible } = await import('/src/core/geometry.ts')
        const { heading, dist, wrap } = await import('/src/core/mall.ts')
        const view = window.studyView
        const visitor = new Simulator('personal', { x: s.x, z: s.z, floor: 1 })
        visitor.yaw = s.yaw
        if (!walkable(visitor.truth, 0.4)) throw new Error('机位不在通道内')
        view.reflect(true)
        view.render(visitor, [])
        await view.ready()
        const actor = view.people.models[s.index]
        const walker = view.people.walkers.people[s.index]
        if (view.people.ids[s.index] !== s.id || !visible(visitor.truth, walker.pos, 0.04))
          throw new Error('路人或视线已改变')
        const target = actor.lid.clone()
        const refresh = () => {
          view.refresh()
          view.render(visitor, [])
        }
        visitor.time = 0.001
        refresh()
        view.eyes.fov = s.fov
        view.eyes.updateProjectionMatrix()
        // The lens follows the eyes from the same standing position as a visitor.
        // Keep the original motion and allow small nods to show in frame.
        const aim = (strength) => {
          actor.bones.Head.localToWorld(target.copy(actor.lid))
          const eye = visitor.eyes
          visitor.yaw = wrap(visitor.yaw + strength * wrap(heading(eye, target) - visitor.yaw))
          const pitch = Math.atan2(target.y - eye.y, dist(eye, target))
          view.vertical += strength * (0.067 + pitch - 0.023 - view.vertical)
        }
        for (let i = 0; i < 8; i++) {
          aim(1)
          refresh()
          await new Promise((resolve) => requestAnimationFrame(resolve))
        }
        window.frame = (t) => {
          visitor.time = t + 0.001
          view.talkTo(t >= s.hello ? s.index : -1)
          aim(0.27)
          refresh()
          const gl = view.renderer.getContext().getError()
          return { gl, blink: actor.gaze.z, attention: walker.attention }
        }
        return { person: s.id, activity: walker.activity }
      }, shot)
      const total = Math.round(shot.seconds * fps)
      const from = index + 1
      let blink = 0,
        attention = 0,
        max = 0
      const keep = [0, 0.12, 0.22, 0.55, 0.83, 1].map((f) => Math.round((total - 1) * f))
      for (let i = 0; i < total; i++) {
        const save = !draft || keep.includes(i)
        const result = await page.evaluate((t) => window.frame(t), i / fps)
        const { gl } = result
        if (result.blink > max) {
          max = result.blink
          blink = i
        }
        if (result.attention > attention) attention = result.attention
        if (gl !== 0 || errors.length) throw Error([gl, ...errors].join(' '))
        if (save) {
          index++
          await page.screenshot({
            path: folder + '/' + String(index).padStart(5, '0') + '.jpg',
            type: 'jpeg',
            quality: 96,
          })
        }
      }
      if (max < 0.8) throw new Error(shot.label + ' 镜头内没有可检查的眨眼')
      if (attention < 0.8) throw new Error(shot.label + ' 未能完成对视')
      meta.push({
        from,
        to: index,
        label: shot.label,
        ...setup,
        peakBlink: max > 0.8 && !draft ? from + blink : null,
      })
      console.log(shot.label, from, index, setup.person, max.toFixed(3), blink, attention.toFixed(2))
    } catch (e) {
      if (!draft) throw e
      console.error(e.message)
      process.exitCode = 1
    }
  }
  writeFileSync(folder + '/shots.json', JSON.stringify({ width, height, fps, index, meta }, null, 2))
} finally {
  await browser.close()
  await server.close()
}
