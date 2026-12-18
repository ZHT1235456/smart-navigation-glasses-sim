// Close-up of a paused first-person escort. Reproduce using the real motor and timing.
import { chromium } from '@playwright/test'
import { createServer } from 'vite'
import { writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const width = 1536,
  height = 960,
  w = 844,
  h = 568,
  fps = 25,
  count = 114
// RIFF stores little-endian fields. Top-level chunks and each frame
// have even-byte alignment, with padding excluded from the length.
const pack = (bytes, n) => {
  let b = Buffer.alloc(bytes)
  b.writeUIntLE(n, 0, bytes)
  return b
}
const u24 = (n) => pack(3, n)
function chunk(id, data) {
  const len = data.length
  return Buffer.concat([Buffer.from(id), pack(4, len), data, Buffer.alloc(len % 2)])
}
const dev = await createServer({
  configFile: false,
  cacheDir: '.tmp/wrist-vite',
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
  await page.evaluate(
    async ({ w, h, fps }) => {
      const { Simulator } = await import('/src/core/simulator.ts')
      const { walkable } = await import('/src/core/geometry.ts')

      const v = window.studyView
      v.reflect(true)

      const { catalogue } = await import('/src/core/mall.ts')
      const stand = { x: 0, z: 19.3, floor: 1 }
      const s = new Simulator('personal', stand)
      if (!s.navigate(catalogue.get('1-s10'))) throw Error('unavailable demonstration route')
      s.settings.crowd = false
      s.yaw = 0
      s.time = 10
      const b = s.escort
      // Begin just after a look over the right shoulder. The guide is
      // waiting on a paused route. Its own controller raises and lowers
      // the hand, without a visitor, cut or frozen frame in the loop.
      b.suit = 'falcon'
      b.active = true
      b.speed = 0
      b.age = 5
      b.travel = 4.1
      b.role = 'wait'
      b.pose = { ...stand, z: stand.z - 1.36 }
      b.yaw = 0.003
      b.look = b.yaw + 1.51
      b.handSide = -1
      v.vertical = 0.067 - 0.175
      v.refresh()
      v.render(s, [])
      await v.ready()
      for (let n = 0; n < 75; n++) {
        s.time += 1 / 75
        b.age += 1 / 75
        v.guide.update(b, s.eyes, 1 / 75)
      }
      const c = document.createElement('canvas')
      c.width = w
      c.height = h
      const ctx = c.getContext('2d', { alpha: false })
      ctx.imageSmoothingEnabled = true
      ctx.imageSmoothingQuality = 'high'
      window.captureHold = () => {
        const dt = 1 / (fps * 3)
        for (let k = 0; k < 3; k++) {
          b.step(s, dt, dt)
          if (b.handSide !== -1 || b.role !== 'wait' || !walkable(b.pose) || b.speed > 0.02)
            throw Error('wrong stance ' + [b.handSide, b.role, b.speed])
          s.time += dt
          if (k === 2) {
            v.refresh()
            v.render(s, [])
          } else {
            v.guide.update(b, s.eyes, dt)
            v.lastTime = s.time
          }
        }
        const canvas = v.renderer.domElement
        ctx.drawImage(
          canvas,
          canvas.width * 0.291,
          canvas.height * 0.092,
          canvas.width * 0.522,
          (canvas.width * 0.522 * c.height) / c.width,
          0,
          0,
          c.width,
          c.height,
        )
        const arm = v.guide.arms.find((a) => a.side < 0)
        return {
          data: c.toDataURL('image/webp', 0.86).split(',')[1],
          strength: b.halt,
          turn: arm.fore.rotation.y,
          flex: arm.hand.rotation.x,
          roll: arm.hand.rotation.y,
          look: b.look,
          gl: v.renderer.getContext().getError(),
        }
      }
    },
    { w, h, fps },
  )
  const frames = [],
    metrics = [],
    header = []
  header.push(chunk('VP8X', Buffer.concat([pack(4, 2), u24(w - 1), u24(h - 1)])))
  header.push(chunk('ANIM', Buffer.alloc(6)))
  for (let i = 0; i < count; i++) {
    const { data: raw, ...r } = await page.evaluate(() => window.captureHold())
    assert(!r.gl && !errors.length, errors.join(' '))
    assert(Math.abs(r.turn) < 0.28 && Math.abs(r.flex) < 0.2 && Math.abs(r.roll) < 1e-5)
    metrics.push(r)
    const frame = Buffer.from(raw, 'base64')
    // The canvas is opaque. Store each VP8 payload as a full
    // replacement frame so scrubbing and looping need no blend history.
    assert.equal(frame.toString('ascii', 8, 12), 'WEBP')
    let pos = 12
    while (pos + 8 <= frame.length && frame.toString('ascii', pos, pos + 4) !== 'VP8 ') {
      const length = frame.readUInt32LE(pos + 4)
      pos += 8 + length + (length & 1)
    }
    assert(pos + 8 <= frame.length, 'WebP frame missing VP8')
    const len = frame.readUInt32LE(pos + 4)
    const payload = frame.subarray(pos, pos + 8 + len + (len & 1))
    frames.push(
      chunk(
        'ANMF',
        Buffer.concat([u24(0), u24(0), u24(w - 1), u24(h - 1), u24(1000 / fps), pack(1, 2), payload]),
      ),
    )
  }
  // Begin while the hand is fully raised so the static poster also
  // shows the thumb. Keep the original frame order on wrap-around.
  const start = 42
  const body = Buffer.concat([
    Buffer.from('WEBP'),
    ...header,
    ...frames.slice(start),
    ...frames.slice(0, start),
  ])
  const webp = Buffer.concat([Buffer.from('RIFF'), pack(4, body.length), body])
  await page.route('**/hold.webp', (route) =>
    route.fulfill({ status: 200, contentType: 'image/webp', body: webp }),
  )
  const proof = await page.evaluate(async (n) => {
    const bytes = await (await fetch('/hold.webp')).arrayBuffer()
    const decoder = new ImageDecoder({ type: 'image/webp', data: bytes })
    await decoder.tracks.ready
    const t = decoder.tracks.selectedTrack
    const c = document.createElement('canvas')
    c.width = 144
    c.height = 104
    const g = c.getContext('2d', { willReadFrequently: true })
    let start,
      change = [],
      total = 0
    for (let i = 0; i < n; i++) {
      const { image } = await decoder.decode({ frameIndex: i })
      total += image.duration
      g.drawImage(image, 0, 0, c.width, c.height)
      image.close()
      const p = g.getImageData(0, 0, c.width, c.height).data
      if (i === 0) start = p
      if (i === n - 1 || i === 68)
        change.push(+(p.reduce((s, c, j) => s + Math.abs(c - start[j]), 0) / p.length).toFixed(3))
    }
    const stats = { n: t.frameCount, animated: t.animated, ms: total / 1000, change }
    decoder.close()
    return stats
  }, count)
  // Compare the raised pose with both a lowered frame and its loop seam.
  assert(
    proof.animated &&
      proof.n === count &&
      proof.ms === (1000 * count) / fps &&
      proof.change[0] > 1.2 &&
      proof.change[1] < 3,
  )
  assert(metrics[0].strength < 0.1 && metrics[40].strength > 0.97 && metrics.at(-1).strength < 0.01)
  writeFileSync('docs/导游等候右手近景.webp', webp)
  console.log(w, h, webp.length, proof)
} finally {
  await browser.close()
  await dev.close()
}
