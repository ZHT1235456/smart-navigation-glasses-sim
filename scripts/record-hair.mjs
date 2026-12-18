// Studio turntable for inspecting the same skinned actors rendered in the
// mall. Orbit the lens independently of the wearer's own gait and gaze.
import { chromium } from '@playwright/test'
import { createServer } from 'vite'
import { mkdirSync, writeFileSync } from 'node:fs'

const shots = [
  {
    label: '分缝与鬓角',
    ids: [0, 4],
    span: 0.38,
    start: [-0.81, 0.77],
    end: [0.46, -0.43],
    length: 4,
    focus: [0, 0],
  },
  {
    label: '盘发与低髻',
    ids: [3, 13],
    span: 0.429,
    start: [0.41, -0.44],
    end: [2.39, -2.61],
    length: 4.5,
    focus: [-0.013, -0.016],
  },
  {
    label: '短发回眸',
    ids: [1, 9],
    span: 0.448,
    start: [1.54, -1.77],
    end: [-0.41, 0.32],
    length: 4,
    focus: [0.018, 0.015],
  },
  {
    label: '马尾随步',
    ids: [11, 7],
    span: 0.507,
    start: [-1.47, 1.53],
    end: [-3.13, 3.41],
    length: 5,
    focus: [-0.048, -0.035],
  },
  {
    label: '披发与转身',
    ids: [15, 5],
    span: 0.508,
    start: [-2.42, 2.18],
    end: [0.33, -0.32],
    length: 5,
    focus: [0.012, 0.017],
  },
]
const draft = process.argv.includes('--draft')
const folder = '.tmp/' + (draft ? 'hair-check' : 'hair-frames')
mkdirSync(folder, { recursive: true })
const width = draft ? 960 : 1600,
  height = draft ? 540 : 900,
  fps = 30
const dev = await createServer({
  configFile: false,
  cacheDir: '.tmp/hair-movie-vite',
  optimizeDeps: { entries: ['art/portraits.html'] },
  server: { host: '127.0.0.1', port: 5239, watch: null, hmr: false },
  logLevel: 'error',
})
await dev.listen()
const browser = await chromium.launch({
  channel: 'msedge',
  args: ['--mute-audio', '--enable-unsafe-swiftshader'],
})
const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x))
const meta = []
let index = 0
try {
  const page = await browser.newPage({ viewport: { width, height } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error' || m.text().includes('WebGL warning')) errors.push(m.text().slice(0, 280))
  })
  await page.goto(dev.resolvedUrls.local[0] + 'art/portraits.html')
  await page.waitForFunction(() => window.pose !== undefined, null, { timeout: 16000 })
  for (const [i, shot] of shots.entries()) {
    const from = index + 1,
      total = Math.round(shot.length * fps)
    const keep = [0, 0.165, 0.385, 0.59, 0.807, 1].map((f) => Math.round((total - 1) * f))
    for (let frame = 0; frame < total; frame++) {
      const x = frame / (total - 1),
        t = frame / fps,
        save = !draft || keep.includes(frame)
      const mix = smooth(x * 0.89 + 0.055)
      const motion = i < 2 ? 0 : (0.88 + 0.09 * Math.cos(1.8 * t)) * (1 - smooth((x - 0.61) / 0.28))
      const look = 0.47 * smooth((x - 0.21) / 0.183) - 0.83 * smooth((x - 0.575) / 0.236) + 0.19
      const greeting = i >= 2 ? 0 : smooth((x - 0.07) / 0.34) * (1 - smooth((x - 0.56) / 0.33))
      const pose = {
        film: true,
        ids: shot.ids,
        width,
        height,
        span: shot.span,
        orbit: shot.start.map((a, j) => a + mix * (shot.end[j] - a)),
        focusZ: shot.focus,
        pitch: 0.078 * Math.sin(Math.PI * x),
        top: i === 1 ? 1.833 : 1.822,
        time: [t + 1.73 + i, t + 2.18 + i * 0.13],
        glance: [(i === 3 ? -0.84 : 0.72) * look, (i === 3 ? 0.96 : -0.67) * look],
        phase: [t * 0.837 + 0.274, t * 0.96 + 0.791],
        motion,
        greeting,
      }
      const gl = await page.evaluate((p) => {
        window.pose(p)
        return document.querySelector('canvas').getContext('webgl2').getError()
      }, pose)
      if (gl || errors.length) throw Error('WebGL ' + gl + ' ' + errors.join(' '))
      if (save) {
        index++
        await page.screenshot({
          path: folder + '/' + String(index).padStart(5, '0') + '.jpg',
          type: 'jpeg',
          quality: 97,
        })
      }
    }
    meta.push({ from, to: index, label: shot.label, ids: shot.ids })
    console.log(shot.label, from, index)
  }
  writeFileSync(folder + '/shots.json', JSON.stringify({ width, height, fps, index, meta }, null, 2))
} finally {
  await browser.close()
  await dev.close()
}
