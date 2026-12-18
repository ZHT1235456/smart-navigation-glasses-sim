// Decode representative frames from the actual MP4s and match them to the recordings.
import { chromium } from '@playwright/test'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'

const names = [
  ['导游铠甲与披风', 'guide-frames'],
  ['水族馆导览与水下观测', 'aquarium-frames'],
  ['第一人称导航演示', 'demo-frames'],
  ['景物问路与自动记忆', 'landmark-frames'],
  ['游乐与对话演示', 'play-frames'],
  ['行人与店面近景', 'showcase'],
  ['人脸动态近景', 'face-frames'],
  ['发型动态近景', 'hair-frames'],
]
const output = '.tmp/media-check'
mkdirSync(output, { recursive: true })
const browser = await chromium.launch({ channel: 'msedge' })
try {
  const page = await browser.newPage({ viewport: { width: 768, height: 480 } })
  for (const [name, folder] of names) {
    const {
      index,
      fps,
      width,
      height,
      meta: shots,
    } = JSON.parse(readFileSync('.tmp/' + folder + '/shots.json', 'utf8'))
    const file = pathToFileURL('发布版/' + name + '.mp4').href
    const preview = output + '/' + folder + '.html'
    writeFileSync(
      preview,
      '<style>*{margin:0}video{width:100%}</style><video muted preload="auto" src="' + file + '"></video>',
    )
    await page.goto(pathToFileURL(preview).href)
    await page.waitForFunction(() => {
      const v = document.querySelector('video')
      if (v.error) throw Error(v.error.message)
      return v.readyState >= 2
    })
    const video = page.locator('video')
    const meta = await video.evaluate((v) => [v.videoWidth, v.videoHeight, v.duration])
    assert.deepEqual(meta.slice(0, 2), [width, height])
    assert.ok(Math.abs(meta[2] - index / fps) < 0.04, name + ' duration differs')
    const checks =
      folder === 'guide-frames'
        ? shots.map(({ from, to }) => (from + to - 1) / (2 * index))
        : [0.06, 0.39, 0.72, 0.98]
    const errors = []
    for (const position of checks) {
      await video.evaluate((v, fraction) => {
        v.pause()
        v.currentTime = v.duration * fraction
      }, position)
      await page.waitForFunction((fraction) => {
        const v = document.querySelector('video')
        if (v.error) throw Error(v.error.message)
        return v.readyState >= 2 && !v.seeking && Math.abs(v.currentTime / v.duration - fraction) < 0.003
      }, position)
      const frame = await video.screenshot({
        path: output + '/' + folder + '-' + Math.round(position * 100) + '.png',
      })
      // Match the decoded picture to the corresponding capture. Compare
      // reduced RGB samples to allow for resampling and chroma compression.
      const id = String(Math.floor(position * index) + 1).padStart(5, '0')
      const raw = readFileSync('.tmp/' + folder + '/' + id + '.jpg')
      const error = await page.evaluate(
        async ([png, jpg]) => {
          const c = document.createElement('canvas')
          c.width = 128
          c.height = 80
          const g = c.getContext('2d', { willReadFrequently: true })
          async function read(url) {
            const im = new Image()
            im.src = url
            await im.decode()
            g.imageSmoothingQuality = 'high'
            g.drawImage(im, 0, 0, c.width, c.height)
            return g.getImageData(0, 0, c.width, c.height).data
          }
          const a = await read('data:image/png;base64,' + png)
          const b = await read('data:image/jpeg;base64,' + jpg)
          let sum = 0
          for (let i = 0; i < a.length; i += 4)
            sum += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2])
          return +(sum / (3 * c.width * c.height)).toFixed(2)
        },
        [frame.toString('base64'), raw.toString('base64')],
      )
      errors.push(error)
      assert.ok(error < 12, name + ' decoded frame ' + id + ' differs by ' + error)
    }
    console.log(name, meta, 'RGB', errors)
  }
} finally {
  await browser.close()
}
