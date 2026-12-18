import { withGallery } from './survey.mjs'
import { writeFileSync } from 'node:fs'
const buffers = []
await withGallery(async (page) => {
  const n = await page.evaluate(() => window.surveys.length)
  for (let i = 0; i < n; i++) {
    const q = await page.evaluate(async (i) => {
      const a = window.surveys[i]
      const { vector } = await window.captureView(a)
      if (!vector) throw Error('Missing or flat reference ' + a.id)
      return { id: a.id, vector: Array.from(vector) }
    }, i)
    buffers.push(Buffer.from(q.vector))
    if (i % 5 === 2) console.log(i + 1, n, q.id)
  }
})
const bank = Buffer.concat(buffers)
writeFileSync('public/vision/views.u8', bank)
console.log(buffers.length, 'views', bank.length, 'bytes')
