import { withGallery } from './survey.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const rows = []
const blind = process.argv.includes('--portrait')
const dims = blind ? { width: 408, height: 768 } : { width: 1184, height: 740 }
await withGallery(async (page) => {
  const count = await page.evaluate(async (blind) => {
    const { viewBank, inFrame } = await import('/src/vision/views.ts')
    const { rankView, passes } = await import('/src/vision/panorama.ts')
    const { dist, catalogue } = await import('/src/core/mall.ts')
    const bank = await viewBank()
    const { sightline } = await import('/src/scene/arrival.ts')
    const { stations } = await import('/src/vision/views.ts')
    const unrelated = [...catalogue.values()]
      .filter(
        (p) =>
          p.kind === 'exhibit' ||
          (p.room && p.id.endsWith('s4')) ||
          /display/.test(p.id) ||
          (p.floor >= 6 && /rest|lift|wc|bench/.test(p.id)),
      )
      .filter((p) => !stations.includes(p))
      .slice(0, 55)
    window.otherView = async () => {
      const results = []
      for (const [i, p] of unrelated.entries()) {
        const angle = sightline(p, 0) ?? { yaw: -p.face, pitch: 0.1 }
        if (blind) {
          angle.yaw += 0.076
          angle.pitch -= 0.054
        }
        const q = {
          id: p.id,
          yaw: angle.yaw,
          pitch: angle.pitch,
          guide: false,
          crowd: i % 2 === 1,
          time: 17.813 + i * 0.37,
        }
        const { eye, vector } = await window.captureView(q)
        const result = vector ? rankView(vector, bank[p.floor]) : undefined
        const hit = result && passes(result) ? result.id : null
        const gated = hit && inFrame(catalogue.get(hit), eye, q.yaw, q.pitch) ? hit : null
        results.push({
          id: p.id,
          test: 'unmapped',
          positive: false,
          offset: 0,
          hit,
          gated,
          top: result?.id ?? null,
          score: +(result?.score ?? 0).toFixed(4),
          margin: +(result?.margin ?? 0).toFixed(4),
        })
      }
      return results
    }
    const centres = window.surveys.filter((_, i) => i % 5 === 2)
    window.validateView = async (idx) => {
      const result = []
      const { id, yaw, pitch } = centres[idx]
      const p = catalogue.get(id)
      // The bridge is surveyed in both legal directions. Turning to
      // the opposite end is still a view of this landmark.
      const bridge = /^[24]-west$/.test(id)
      for (const [test, dy, dp, shift, along, guide, crowd] of [
        ['arrival', 0.012, -0.008, 0, 0, true, true],
        ['right', 0.086, 0.029, -0.36, -0.22, false, true],
        ['left', -0.099, -0.044, 0.58, -0.21, false, false],
        ['edge', -0.155, 0.08, -0.91, -0.57, false, true],
        [bridge ? 'oppositeEnd' : 'backward', Math.PI, 0, 0, 0, true, true],
        ['offAxis', -0.87, 0.019, -0.17, -0.42, false, true],
        ['aside', 1.21, 0.06, 0, 0.1, false, false],
        ['down', -0.12, -0.68, 0.15, 0.03, false, false],
      ]) {
        const positive = ['arrival', 'left', 'right', 'edge', 'oppositeEnd'].includes(test)
        const q = blind
          ? {
              id,
              yaw: yaw - dy + 0.016 * Math.sin(idx),
              pitch: pitch + dp * 0.83 + 0.014 * Math.cos(1.76 * idx),
              shift: -shift + 0.035 * Math.cos(idx),
              along: along - 0.049,
              guide: guide || test === 'left',
              crowd: true,
              time: 31.36 + idx * 0.519 + result.length * 0.17,
              reflect: test === 'arrival' || test === 'right',
            }
          : {
              id,
              yaw: yaw + dy,
              pitch: pitch + dp,
              shift,
              along,
              guide,
              crowd,
              time: 14.73 + idx * 0.731 + result.length * 0.38,
              reflect: test === 'arrival' || test === 'left',
            }
        const { eye, vector } = await window.captureView(q)
        const ranked = vector ? rankView(vector, bank[p.floor]) : undefined
        const hit = ranked && passes(ranked) ? ranked.id : null
        const gated = hit && inFrame(catalogue.get(hit), eye, q.yaw, q.pitch) ? hit : null
        const small = (n) => +n.toFixed(4)
        result.push({
          id,
          test,
          positive,
          offset: small(dist(eye, p)),
          hit,
          gated,
          top: ranked?.id ?? null,
          score: small(ranked?.score ?? 0),
          margin: small(ranked?.margin ?? 0),
        })
      }
      return result
    }
    return centres.length
  }, blind)
  for (let i = 0; i < count; i++) {
    const batch = await page.evaluate((j) => window.validateView(j), i)
    rows.push(...batch)
    console.log(batch[0].id, batch.map((r) => (r.top === r.id ? r.score : 'other ' + r.score)).join(' '))
  }
  rows.push(...(await page.evaluate(() => window.otherView())))
}, dims)
const pos = rows.filter((r) => r.positive),
  neg = rows.filter((r) => !r.positive)
const stats = {
  positive: pos.length,
  top: pos.filter((r) => r.top === r.id).length,
  correct: pos.filter((r) => r.gated === r.id).length,
  wrong: pos.filter((r) => r.gated && r.gated !== r.id).length,
  negative: neg.length,
  rawFalse: neg.filter((r) => r.hit).length,
  falseAccept: neg.filter((r) => r.gated).length,
}
mkdirSync('reports', { recursive: true })
writeFileSync(
  blind ? 'reports/view-portrait.json' : 'reports/view-validation.json',
  JSON.stringify({ dims, stats, rows }, null, 2) + '\n',
)
console.log(JSON.stringify(stats))
assert.equal(stats.wrong + stats.falseAccept, 0)
assert.ok(pos.filter((r) => r.test === 'arrival' && r.gated === r.id).length >= 30)
