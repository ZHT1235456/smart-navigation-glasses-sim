// A developer-only walk at the wearer's normal eye height. All pedestrians
// are driven by the same seeded routes, materials and gait as the application.
import { chromium } from '@playwright/test'
import { createServer } from 'vite'
import { mkdirSync, writeFileSync } from 'node:fs'
const shots = [
  { label: '南廊擦肩', seconds: 4.3, a: [-22.45, 20.78, 1.436, -0.177], b: [-22.45, 20.78, 0.863, -0.076] },
  { label: '北廊步行', seconds: 4.4, a: [7.86, -22.82, -1.011, -0.174], b: [7.86, -22.82, -1.91, -0.104] },
  {
    label: '数码橱窗',
    seconds: 5.1,
    a: [-16.01, -20.09, 1.282, -0.166],
    b: [-16.01, -20.09, 0.838, -0.095],
  },
  {
    label: '西庭相遇',
    seconds: 4.4,
    a: [-28.63, -11.98, -1.195, -0.179],
    b: [-28.63, -11.98, -0.608, -0.087],
  },
  { label: '雾铃咖啡', seconds: 4.3, a: [10.9, -18.83, 0.69, 0.093], b: [15.32, -19.31, 0.252, 0.124] },
  { label: '绯芒美妆', seconds: 4.1, a: [-0.75, -26.98, -0.09, 0.12], b: [3.95, -27.26, -0.747, 0.101] },
  { label: '中段导向', seconds: 3.9, a: [0.18, 5.6, 0.025, 0.096], b: [0.18, 3.6, -0.039, 0.3] },
  { label: '周末展台', seconds: 4.2, a: [4.82, 17.37, 0, -0.062], b: [2.45, 15.75, 0.445, 0.056] },
  { label: '西庭喷泉', seconds: 5.2, a: [-20.78, -7.99, 2.945, -0.23], b: [-20.12, -9.22, 3.1, 0.096] },
  {
    label: '玻璃连桥',
    floor: 2,
    seconds: 4.8,
    a: [-24.81, 1.026, 1.376, -0.093],
    b: [-20.31, 0.984, 1.809, -0.028],
  },
  {
    label: '桥面俯看',
    floor: 2,
    seconds: 4.7,
    a: [-23.32, 0.939, 1.52, -0.282],
    b: [-22.484, 0.873, 1.409, -0.99],
  },
  {
    label: '三楼回廊',
    floor: 3,
    seconds: 4.3,
    a: [-26.71, 0.5, 1.246, -0.243],
    b: [-26.71, 0.5, 1.874, -0.738],
  },
  { label: '东庭花园', seconds: 4.3, a: [15.38, 11.72, 0.179, 0.032], b: [12.911, 10.02, 0.747, 0.077] },
  { label: '西翼直梯', seconds: 4.1, a: [-28.91, -0.7, -1.571, 0.088], b: [-30.37, -1.035, -1.89, 0.091] },
  { label: '南门入口', seconds: 4.7, a: [0.31, 22.91, 2.71, 0.051], b: [0.42, 27.118, 3.035, 0.041] },
  { label: '地下一层扶梯', seconds: 5.3, ride: true, floor: 1, a: [-13, -9.4, 0, 0], b: [-13, -9.4, 0, 0] },
  {
    label: '地下光瀑',
    floor: 0,
    seconds: 4.5,
    a: [-20.686, -8.89, 2.821, 0.06],
    b: [-20.686, -8.89, 3.372, 0.015],
  },
  {
    label: '地下门厅',
    floor: 0,
    seconds: 4.1,
    a: [0.04, 22.52, -3.124, 0.09],
    b: [0.04, 22.52, -2.527, -0.042],
  },
  { label: '西庭环灯', seconds: 4.6, a: [-19.94, -10.21, 2.614, 0.236], b: [-19.94, -10.21, 3.084, 0.503] },
  {
    label: '五楼扶梯平台',
    floor: 5,
    seconds: 4.4,
    a: [-12.21, -10.83, 3.13, -0.084],
    b: [-12.183, -8.739, 3.14, -0.52],
  },
  { label: '扶梯下行', seconds: 5.6, ride: true, a: [-13, -9.4, 0, 0], b: [-13, -9.4, 0, 0] },
  { label: '花园长椅', seconds: 5.7, a: [-23.52, -12.88, 0.07, -0.23], b: [-23.52, -12.88, 0.69, -0.194] },
]
// Fixed eye-height plates used in the walkthrough documentation. Each is
// a normal, walkable viewpoint (or a sample of the in-game escalator ride).
const stills = [
  ['店面光泽', [11.143, -18.93, 0.637, 0.104]],
  ['弧形橱窗', [0.39, -27.016, -0.229, 0.125]],
  ['中庭环灯', [-19.94, -10.21, 2.782, 0.371]],
  ['西庭下行', [-13, -9.4, 0, 0], 2, true],
  ['花园长椅', [-23.52, -12.88, 0.34, -0.139]],
  ['西庭喷泉', [-20.47, -8.593, 3.068, -0.073]],
  ['东庭花园', [15.38, 11.72, 0.182, 0.045]],
  ['周末展台', [4.367, 16.969, 0.306, 0.037]],
  ['五楼下行', [-13.042, -11.58, 3.14, 0.033], 5],
  ['玻璃连桥', [-23.398, 1.036, 1.575, -0.053], 2],
  ['地下休息区', [-0.312, 25.35, -1.473, 0.107], 0],
  ['地铁连廊', [-0.758, 24.19, -3.057, 0.044], 0],
  ['西翼直梯', [-28.91, -0.7, -1.571, 0.066]],
  ['东翼沙发', [40.641, 0.031, 1.911, -0.138]],
  ['南门入口', [0.31, 22.91, 3.1, 0.08]],
  ['中段导向', [0.18, 3.5, 0, 0.276]],
  ['桥面俯看', [-23, 0.839, 1.4, -0.794], 2],
  ['三楼回廊', [-26.71, 0.5, 1.63, -0.546], 3],
  ['东庭挑空', [16.36, 8.75, 0.381, -0.832], 3],
  ['五楼扶梯平台', [-12.183, -8.739, 3.14, -0.521], 5],
  ['影院层路标', [1.28, -15.95, -0.21227, 0.27], 5],
  ['地下门厅', [0.04, 22.52, -2.903, 0.062], 0],
  ['地下光瀑', [-20.686, -8.89, 3.121, 0.036], 0],
  ['地下一层扶梯', [-13, -9.4, 0, 0], 1, true],
].map(([label, a, floor = 1, ride = false]) => ({
  label,
  a,
  b: a,
  floor,
  ride,
  seconds: ride ? (floor === 1 ? 1.14 : 0.82) : 1.58,
}))
const plates = process.argv.includes('--stills')
const draft = process.argv.includes('--draft')
const folder = plates ? 'docs' : '.tmp/' + (draft ? 'showcase-check' : 'showcase')
const width = draft ? 800 : 1600,
  height = draft ? 500 : 1000,
  fps = 30
mkdirSync(folder, { recursive: true })
const server = await createServer({
  configFile: false,
  cacheDir: '.tmp/showcase-vite',
  optimizeDeps: { entries: ['art/walkthrough.html'] },
  server: { host: '127.0.0.1', port: 5231, hmr: false, watch: null },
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
    if (msg.type() === 'error' || msg.text().includes('WebGL warning'))
      errors.push(msg.text().slice(0, 300))
  })
  for (const shot of plates ? stills : shots) {
    await page.goto(server.resolvedUrls.local[0] + 'art/walkthrough.html')
    await page.waitForFunction(() => !!window.startClip, null, { timeout: 12000 })
    try {
      await page.evaluate((s) => window.startClip(s), shot)
      if (plates) {
        for (let i = 1; i <= 12; i++) {
          const gl = await page.evaluate((u) => window.frame(u), i / 12)
          if (gl !== 0 || errors.length) throw Error([gl, ...errors].join(' '))
        }
        await page.screenshot({ path: folder + '/' + shot.label + '.png' })
        console.log(shot.label)
        continue
      }
      const total = Math.round(shot.seconds * fps)
      const from = index + 1
      const keep = [0, 0.42, 0.7, 0.805, 0.91, 1].map((f) => Math.round((total - 1) * f))
      for (let i = 0; i < total; i++) {
        const save = !draft || keep.includes(i)
        if (draft && !save && i % 3) continue
        const gl = await page.evaluate((u) => window.frame(u), i / (total - 1))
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
      meta.push({ from, to: index, label: shot.label })
      console.log(shot.label, from, index)
    } catch (e) {
      if (!draft) throw e
      console.error(e.message)
      process.exitCode = 1
    }
  }
  if (!plates)
    writeFileSync(folder + '/shots.json', JSON.stringify({ width, height, fps, index, meta }, null, 2))
} finally {
  await browser.close()
  await server.close()
}
