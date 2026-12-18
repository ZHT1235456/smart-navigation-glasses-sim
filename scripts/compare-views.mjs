// Replay the same motors and IMU seeds as test:transfer. Only the rendered
// view channel is added at the two stops. No synthetic anchors or plaque offsets.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { withGallery } from './survey.mjs'

const control = JSON.parse(readFileSync('reports/transfer.json', 'utf8'))
const { seeds } = control.conditions
const byVenue = []
const dims = { width: 880, height: 550 }
const limit = Number(process.argv[2]) || seeds.length
await withGallery(async (page) => {
  await page.evaluate(async () => {
    const { ViewFinder, viewBank } = await import('/src/vision/views.ts')
    const { Sensor } = await import('/src/core/localization.ts')
    const { dist, catalogue } = await import('/src/core/mall.ts')
    const { arrivalTurn, landmarkThumbnail } = await import('/src/scene/arrival.ts')
    const { trialStops, trialHint } = await import('/src/core/feedback.ts')
    const { Simulator } = await import('/src/core/simulator.ts')
    const { stepInput, enRoute } = await import('/scripts/step-input.ts')
    const { interpret } = await import('/src/core/dialogue.ts')
    const v = window.studyView
    await viewBank()
    const dt = 0.05
    v.reflect(true)
    const run = (s, id) => {
      for (let j = 0; j < 4000 && enRoute(s); j++) stepInput(s, dt)
      if (s.reached?.id !== id || dist(s.truth, catalogue.get(id)) > 0.05) throw Error('motor ' + id)
    }
    let trials = []
    window.initTrials = (water, seeds) => {
      trials = seeds.map((seed) => {
        const s = new Simulator(water ? 'aquarium' : 'demo', undefined, 1)
        s.sensor = new Sensor(seed)
        s.settings.noise = 'high'
        s.settings.anchors = false
        s.settings.crowd = true
        const finder = new ViewFinder()
        finder.warm()
        return { s, seed, finder, ids: trialStops(s), records: [] }
      })
    }
    window.compareStop = async (i, j) => {
      const { s, finder, ids, records, seed } = trials[i]
      const id = ids[j]
      const ok = !j ? s.escort.begin(s, ids) : s.escort.next(s)
      if (!ok) throw Error('lost itinerary')
      run(s, id)
      const errors = +dist(s.pos, s.truth).toFixed(3)
      // The guide is active in both venues. Match the settled first-person
      // walking pitch in Stage before the camera turns to the display.
      const aimed = arrivalTurn(catalogue.get(id), s.yaw, -0.064 - 0.067)
      if (!aimed) throw Error(id + ' has no sightline')
      finder.reset()
      const hits = []
      let first = 0,
        photo = false
      let atFixedDwell = false
      for (let frame = 1; frame <= 110; frame++) {
        s.tick(dt)
        const look = aimed.step(dt)
        s.yaw = look.yaw
        v.vertical = look.pitch + 0.067
        const stay = s.memory.find((m) => m.id === id)
        if (stay && !first) first = +(frame * dt).toFixed(2)
        if (frame === 65) atFixedDwell = !!stay
        if (frame >= 65 && first) break
        if (frame % 10 !== 5 || first) continue
        if (i === 0 && frame === 5) {
          v.refresh()
          v.render(s, [])
          await v.ready()
        }
        v.refresh()
        v.render(s, [])
        const canvas = v.renderer.domElement
        // Neither expected ID nor ground truth are arguments to recognition.
        const hit = finder.observe(canvas, v.verticalFov, s.pos, s.yaw, look.pitch, frame * dt)
        if (hit) {
          const image = landmarkThumbnail(canvas)
          hits.push(hit.place.id)
          if (s.observe({ ...hit, source: 'view', time: s.time, image })) photo = photo || !!image
        } else s.reading = undefined
        if (v.renderer.getContext().getError()) throw Error('webgl')
      }
      records.push({
        id,
        errors,
        hits,
        photo,
        first,
        atFixedDwell,
        evidence: s.memory.find((m) => m.id === id)?.evidence ?? null,
      })
      return { seed, first }
    }
    window.finishTrials = () =>
      trials.map(({ s, seed, ids, records }) => {
        const t = interpret(trialHint(s), {
          pos: s.pos,
          policy: s.settings.policy,
          memory: s.memory,
          goal: s.goal,
          running: s.moving,
          trailLength: s.trail.length,
        })
        const choice = t.action === 'go' ? t.location?.id : null
        const recalled = choice === ids[0]
        let returned = false
        if (recalled && s.navigate(t.location)) {
          run(s, ids[0])
          returned = s.journey.snapshot(s).status === 2
        }
        if (s.tracker.syntheticFixes || s.tracker.visualFixes) throw Error('Unexpected coordinate fix')
        return { seed, records, choice, recalled, returned }
      })
  })
  for (const venue of ['mall', 'aquarium']) {
    const base = control.details
      .filter((r) => r.venue === venue && r.noise === 'high' && !r.anchors)
      .slice(0, limit)
    await page.evaluate((args) => window.initTrials(...args), [venue === 'aquarium', seeds.slice(0, limit)])
    for (let stop = 0; stop < 2; stop++) {
      for (let i = 0; i < base.length; i++) {
        const a = await page.evaluate((args) => window.compareStop(...args), [i, stop])
        if (i % 10 === 0) console.log(venue, stop, i, a)
      }
    }
    const runs = await page.evaluate(() => window.finishTrials())
    const record = runs.flatMap((r) => r.records)
    const summary = {
      venue,
      n: runs.length,
      controlReturn: base.filter((r) => r.returned).length,
      at325: runs.filter((r) => r.records.every((a) => a.atFixedDwell)).length,
      at550: runs.filter((r) => r.records.every((a) => a.first)).length,
      visual: record.filter((r) => r.evidence === 'sight').length,
      wrongHits: record.filter((r) => r.hits.some((v) => v !== r.id)).length,
      wrongChoices: runs.filter((r) => r.choice && !r.recalled).length,
      returned: runs.filter((r) => r.returned).length,
    }
    console.log(JSON.stringify(summary))
    const baselineDrift = runs.map((r, i) => ({
      seed: r.seed,
      delta: Math.max(...r.records.map((a, j) => Math.abs(a.errors - base[i].errors[j]))),
    }))
    byVenue.push({ summary, runs, maxErrorDelta: Math.max(...baselineDrift.map((r) => r.delta)) })
  }
}, dims)
if (limit === seeds.length)
  writeFileSync(
    'reports/rendered-transfer.json',
    JSON.stringify(
      { dims, dt: 0.05, dwell: 3.25, maxWait: 5.5, anchors: false, visualCoordinates: false, byVenue },
      null,
      2,
    ) + '\n',
  )
for (const { summary, maxErrorDelta } of byVenue) {
  assert.equal(summary.wrongHits + summary.wrongChoices, 0)
  assert.ok(summary.returned >= summary.controlReturn)
  assert.equal(summary.at325, summary.n)
  assert.equal(summary.returned, summary.n)
  assert.ok(maxErrorDelta < 0.005)
}
