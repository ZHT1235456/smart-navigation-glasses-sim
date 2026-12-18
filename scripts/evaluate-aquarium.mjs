import { chromium } from '@playwright/test'
import { createServer } from 'vite'
import { mkdirSync, writeFileSync } from 'node:fs'

const server = await createServer({
  configFile: false,
  cacheDir: '.tmp/sea-verify',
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
  const page = await browser.newPage({ viewport: { width: 1104, height: 690 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.stack))
  page.on('console', (m) => {
    if (m.type() === 'error' || m.text().includes('WebGL warning')) errors.push(m.text().slice(0, 900))
  })
  await page.goto(server.resolvedUrls.local[0] + 'art/walkthrough.html')
  await page.waitForFunction(() => !!window.studyView)
  const names = await page.evaluate(async () => {
    const v = window.studyView
    const { exhibits } = await import('/src/core/ocean.ts')
    const { arrivalTurn } = await import('/src/scene/arrival.ts')
    const { Simulator } = await import('/src/core/simulator.ts')
    const { project, walkable } = await import('/src/core/geometry.ts')
    const { transform } = await import('/src/core/layout.ts')
    const { openLens, collect } = await import('/src/core/observation.ts')
    const { consistent, loadModel, observe } = await import('/src/vision/observe.ts')
    const { encode, decode } = await import('/src/core/storage.ts')
    const canvas = v.renderer.domElement
    const temp = document.createElement('canvas')
    const ctx = temp.getContext('2d', { willReadFrequently: true })
    const render = (s) => {
      v.refresh()
      v.render(s, [])
    }
    v.reflect(false)
    window.verify = async (id) => {
      const p = exhibits.find((g) => g.id === id),
        floor = p.floor
      const model = await loadModel(floor)
      const rows = []
      const covered = []
      // Four reproducible off-axis and range cases plus the actual arrival pose.
      for (const [test, side, depth] of [
        ['front', 0, 0],
        ['far', 0, 1.65],
        ['left', -1.7, 0.55],
        ['right', 1.7, 0.55],
        ['arrival', 0, 0],
      ]) {
        const at = project({ floor, ...transform(p, p.face, side, depth) })
        if (!walkable(at)) throw Error('invalid pose ' + id)
        const s = new Simulator('aquarium', at)
        s.settings.crowd = false
        s.time = 3.84
        if (test === 'arrival') {
          const look = arrivalTurn(p, 0, 0).step(5)
          s.yaw = look.yaw
          v.vertical = look.pitch + 0.067
        } else v.aim(s, p)
        render(s)
        const hit = await v.scan()
        const ok =
          !!hit.fix && consistent(s.tracker, s.yaw, hit.place, hit.fix) && s.tracker.correct(hit.fix, 'image')
        rows.push({
          test,
          id,
          matched: hit.place?.id ?? null,
          accepted: ok,
          shape: +(hit.similarity ?? 0).toFixed(3),
          glyph: +(hit.glyph ?? 0).toFixed(3),
        })
        if (test !== 'front') continue
        for (const kind of ['blank', 'occluded', 'unknown']) {
          temp.width = canvas.width
          temp.height = canvas.height
          if (kind === 'occluded') {
            ctx.drawImage(canvas, 0, 0)
            ctx.fillStyle = '#304050'
            const theSign = v.model.children.find(
              (obj) =>
                obj.userData.signRegion &&
                obj.position.distanceTo({ x: p.plaque.x, y: p.plaque.y, z: p.plaque.z }) < 0.1,
            )
            if (!theSign) throw Error('missing plaque ' + p.id)
            const width = Math.abs(
              (p.plaque.w /
                (v.eyes.position.distanceTo(theSign.position) * Math.tan((v.eyes.fov * Math.PI) / 360) * 2)) *
                canvas.height,
            )
            ctx.fillRect((temp.width - width * 0.53) * 0.5, 0, width * 0.53, temp.height)
          } else {
            ctx.fillStyle = '#0b1f3b'
            ctx.fillRect(0, 0, temp.width, temp.height)
            if (kind === 'unknown') {
              ctx.fillStyle = '#ffe8ce'
              ctx.font = 'bold 32px serif'
              ctx.textAlign = 'center'
              ctx.textBaseline = 'middle'
              ctx.fillText('潮 汐 来 信    09', temp.width * 0.5, temp.height * 0.5)
            }
          }
          const r = observe(model, floor, v.model, v.eyes, temp)
          covered.push({ id, kind, matched: r.place?.id ?? null, score: +r.score.toFixed(2) })
        }
      }
      const s = new Simulator('aquarium', p)
      s.settings.crowd = false
      if (!openLens(s)) throw Error('cannot start observation at ' + id)
      const f = s.lens
      // A shutter pointed backward must not collect an animal.
      s.yaw = -p.face + Math.PI
      s.time = 0
      v.vertical = 0.1
      render(s)
      f.request = true
      if (v.frameSubject(s) || f.ready || s.sightings.length) throw Error('backward capture ' + id)
      const look = arrivalTurn(p, 0, 0).step(5)
      s.yaw = look.yaw
      v.vertical = look.pitch + 0.067
      let attempt = 0,
        obstructed = 0,
        result
      const moves = { 抬高镜头: [0, -32], 压低镜头: [0, 32], 向左转动: [-32, 0], 向右转动: [32, 0] }
      for (; attempt < 72; attempt++) {
        s.time += 0.15
        render(s)
        f.request = true
        const data = v.frameSubject(s)
        if (data && collect(s, data)) {
          result = decode(encode(s), 'aquarium').sightings[0]?.image
          if (result !== data || s.memory.length) throw Error('album restoration error ' + id)
          break
        }
        const d = moves[f.hint]
        if (d) v.rotate(s, ...d)
        else {
          obstructed++
          s.time += 0.33
        }
      }
      if (v.renderer.getContext().getError()) throw Error('WebGL error')
      return { rows, covered, result, photo: { id, ok: !!result, attempt, obstructed, hint: f.hint } }
    }
    return exhibits.map((g) => g.id)
  })
  const results = [],
    negative = [],
    pictures = []
  mkdirSync('.tmp/sea-album', { recursive: true })
  for (const key of names) {
    const { rows, covered, photo, result } = await page.evaluate((key) => window.verify(key), key)
    results.push(...rows)
    negative.push(...covered)
    pictures.push(photo)
    if (result) writeFileSync('.tmp/sea-album/' + key + '.jpg', Buffer.from(result.split(',')[1], 'base64'))
    console.log(
      key,
      'scan',
      rows.filter((q) => q.accepted && q.matched === q.id).length,
      '/5, rejected',
      covered.filter((q) => !q.matched).length,
      '/3, photo',
      photo.ok,
      photo.attempt,
      photo.obstructed,
    )
  }
  const stats = {
    observations: results.length,
    correct: results.filter((q) => q.id === q.matched).length,
    fixes: results.filter((q) => q.accepted).length,
    wrong: results.filter((q) => q.matched && q.matched !== q.id).length,
    negatives: negative.length,
    falseAccepts: negative.filter((q) => q.matched).length,
    photos: pictures.filter((q) => q.ok).length,
  }
  console.log(stats)
  mkdirSync('reports', { recursive: true })
  writeFileSync(
    'reports/exhibits.json',
    JSON.stringify({ stats, results, negative, pictures }, null, 2) + '\n',
  )
  if (errors.length) throw Error(errors.join('\n'))
  if (
    stats.wrong ||
    stats.falseAccepts ||
    stats.photos !== 12 ||
    stats.fixes < 57 ||
    results.some((q) => !q.accepted && ['front', 'arrival'].includes(q.test))
  )
    process.exitCode = 1
} finally {
  await browser.close()
  await server.close()
}
