import { chromium } from '@playwright/test'
import { createServer } from 'vite'
import { mkdirSync, writeFileSync } from 'node:fs'
import { Random } from '../src/core/localization'
import {
  D,
  infer,
  threshold,
  accepted,
  referenceCrops,
  compareArtwork,
  minShape,
  minGlyph,
  GLYPH,
} from '../src/vision/classifier'

const sea = process.argv.includes('--aquarium')
const prefix = 'public/vision/' + (sea ? 'sea-' : '')
const server = await createServer({
  configFile: false,
  cacheDir: 'node_modules/.vision-cache',
  optimizeDeps: { entries: ['scripts/train.html'] },
  server: { host: '127.0.0.1', port: 0, watch: null, hmr: false },
  logLevel: 'warn',
})
await server.listen()
type SetData = { rows: string; inputs: string }
type Data = { labels: string[]; train: SetData; test: SetData; glyphs: string; templates: string }
async function readData(): Promise<Data> {
  const browser = await chromium.launch(process.platform === 'win32' ? { channel: 'msedge' } : {})
  try {
    const page = await browser.newPage()
    page.on('pageerror', (error) => console.error('Training page', error.message))
    await page.goto(server.resolvedUrls!.local[0] + 'scripts/train.html' + (sea ? '?aquarium' : ''), {
      timeout: 90000,
    })
    await page.waitForFunction(() => 'dataset' in window)
    return await page.evaluate(() => (window as unknown as { dataset: () => Data }).dataset())
  } finally {
    await browser.close()
  }
}
const data = await readData().finally(() => server.close())
const glyphs = Buffer.from(data.glyphs, 'base64')
const unpack = (set: SetData) => {
  const bytes = Buffer.from(set.rows, 'base64'),
    images = Buffer.from(set.inputs, 'base64')
  const rows = new Float32Array(bytes.buffer, bytes.byteOffset, bytes.length / 4)
  return Array.from({ length: rows.length / (D + 1) }, (_, i) => {
    const start = i * (D + 1)
    return {
      y: rows[start],
      x: rows.subarray(start + 1, start + D + 1),
      gray: images.subarray(i * GLYPH, (i + 1) * GLYPH),
    }
  })
}
const rows = unpack(data.train),
  test = unpack(data.test)
const n = data.labels.length
const weights = new Float32Array(D * n),
  probs = new Float64Array(n)
const rng = new Random(271828)
const epochs = 24
for (let epoch = 0; epoch < epochs; epoch++) {
  for (let i = rows.length - 1; i > 0; i--) {
    const j = Math.floor(rng.next() * (i + 1))
    ;[rows[i], rows[j]] = [rows[j], rows[i]]
  }
  const lr = 0.067 / (1 + epoch * 0.1)
  for (const { x, y } of rows) {
    infer(x, weights, probs)
    for (let i = 0; i < n; i++) {
      const delta = lr * ((i === y ? 1 : 0) - probs[i])
      if (Math.abs(delta) < 1e-8) continue
      for (let j = 0; j < D; j++) weights[i * D + j] += delta * x[j]
    }
  }
}
const raw = Buffer.from(data.templates, 'base64')
const templates = new Float32Array(raw.buffer, raw.byteOffset, raw.byteLength / 4)
let correct = 0,
  known = 0,
  recognized = 0,
  wrong = 0,
  falseAccepts = 0
for (const { x, y, gray } of test) {
  const p = infer(x, weights, probs)
  const { similarity, glyph } = compareArtwork(x, gray, templates, glyphs, p.index)
  if (y > 0) {
    known++
    if (p.index === y) correct++
    if (accepted(p, similarity, glyph)) {
      recognized++
      if (p.index !== y) wrong++
    }
  } else if (accepted(p, similarity, glyph)) falseAccepts++
}
mkdirSync('public/vision', { recursive: true })
const report = {
  model: sea ? 'exhibit-linear-v1' : 'sign-linear-v4',
  references: referenceCrops.length,
  minGlyph,
  minShape,
  epochs,
  dimensions: D,
  labels: data.labels,
  threshold,
  train: rows.length,
  test: test.length,
  known,
  correct,
  recognized,
  wrong,
  unknown: test.length - known,
  falseAccepts,
}
writeFileSync(prefix + 'signs.f32', new Uint8Array(weights.buffer))
writeFileSync(prefix + 'glyphs.u8', glyphs)
writeFileSync(prefix + 'templates.f32', new Uint8Array(templates.buffer))
writeFileSync(prefix + 'signs.json', JSON.stringify(report, null, 2) + '\n')
console.log({ ...report, labels: n })
