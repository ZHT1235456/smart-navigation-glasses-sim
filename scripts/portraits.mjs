import { chromium } from '@playwright/test'
import { createServer } from 'vite'
const dev = await createServer({
  configFile: false,
  cacheDir: '.tmp/preview-vite',
  optimizeDeps: {
    entries: ['art/portraits.html'],
    include: [
      'three',
      'three/addons/loaders/GLTFLoader.js',
      'three/addons/utils/SkeletonUtils.js',
      'clipper-lib',
    ],
  },
  server: { host: '127.0.0.1', port: 5227, watch: null, hmr: false },
  logLevel: 'error',
})
await dev.listen()
console.log('Serving', dev.resolvedUrls.local[0])
const browser = await chromium.launch({ channel: 'msedge', args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', (err) => {
    console.error(err.message)
    errors.push(err)
  })
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      console.log(msg.text().slice(0, 2600))
      errors.push(msg)
    }
  })
  await page.goto(dev.resolvedUrls.local[0] + 'art/portraits.html')
  console.log('Page open')
  await page.waitForFunction(() => window.pose !== undefined, null, { timeout: 12000 })
  const all = Array.from({ length: 16 }, (_, i) => i)
  const images = {
    发型后侧: {
      ids: [3, 7, 11, 13, 1, 5, 9, 15],
      cols: 4,
      width: 1680,
      height: 840,
      span: 0.499,
      top: 1.832,
      yaw: [-2.07, 1.97, -1.86, 2.16, 2.78, -2.4, -2.24, 2.45],
    },
    行人近景: {
      ids: all,
      cols: 4,
      width: 1536,
      height: 1536,
      top: 1.818,
      span: 0.392,
      yaw: [
        -0.34, 0.18, 0.428, -0.289, 0.26, -0.181, 0.44, -0.39, -0.179, 0.315, -0.11, 0.185, 0.394, -0.32, 0.1,
        -0.395,
      ],
    },
    行人服饰: {
      ids: [0, 3, 2, 15, 8],
      width: 1800,
      height: 900,
      span: 1.91,
      top: 1.83,
      yaw: [-0.7, -0.1, 0.46, 1.52, 2.72],
      phase: [0.1, 0.25, 0.4, 0.5, 0.75],
      motion: 1,
    },
    眨眼过程: {
      ids: [0, 0, 0, 0, 3, 3, 3, 3, 8, 8, 8, 8],
      cols: 4,
      width: 1504,
      height: 1128,
      span: 0.255,
      top: 1.751,
      yaw: [0, 0, 0, 0, 0.183, 0.183, 0.183, 0.183, 0.374, 0.374, 0.374, 0.374],
      eyeClose: [0, 0.32, 0.68, 1, 0, 0.32, 0.68, 1, 0, 0.32, 0.68, 1],
    },
    行人侧脸: {
      ids: [0, 3, 8, 5, 1, 11, 14, 4],
      cols: 4,
      width: 1536,
      height: 768,
      span: 0.37,
      top: 1.797,
      yaw: [-1.45, 1.42, 1.14, -1.02, 0.87, -0.65, -1.27, 1.57],
    },
    面部与发丝: {
      ids: [0, 3, 8, 5],
      width: 1664,
      height: 552,
      span: 0.382,
      top: 1.819,
      yaw: [-0.433, 0.179, 0.52, -0.26],
    },
  }
  for (const [label, config] of Object.entries(images)) {
    const pose = { time: 1.34, ...config }
    const file = 'docs/' + label + '.png'
    await page.setViewportSize({ width: pose.width, height: pose.height })
    await page.evaluate((p) => window.pose(p), pose)
    await page.screenshot({ path: file })
    console.log(file)
  }
  if (errors.length) process.exitCode = 1
} finally {
  await browser.close()
  await dev.close()
}
