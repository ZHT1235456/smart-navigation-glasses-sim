import { mkdirSync, writeFileSync } from 'node:fs'
import { itinerary, steps, length, seeds, transfers } from './trajectory'
import { Sensor, Tracker, sample, metrics, type Sample } from '../src/core/localization'
const summary = (data: Sample[], key: 8 | 9) => {
  const m = metrics(data, key)
  return { rmse: +m.rmse.toFixed(4), p95: +m.p95.toFixed(4), max: +m.max.toFixed(4) }
}
const results = []
for (const noise of ['low', 'normal', 'high'] as const) {
  const constrained: Sample[] = [],
    fused: Sample[] = []
  let accepted = 0,
    rejected = 0
  for (const seed of seeds) {
    const sensor = new Sensor(seed),
      baseline = new Tracker(steps[0]),
      tracker = new Tracker(steps[0])
    for (let j = 1; j < steps.length; j++) {
      const prev = steps[j - 1],
        truth = steps[j]
      if (prev.floor !== truth.floor) {
        baseline.transfer(truth)
        tracker.transfer(truth)
      } else {
        const s = sensor.step(prev, truth, noise)
        baseline.update(s, false)
        tracker.update(s, true)
      }
      const a = sample(j, truth, baseline),
        b = sample(j, truth, tracker)
      if (a[8] !== b[8]) throw new Error('两组基线不一致')
      constrained.push(a)
      fused.push(b)
    }
    accepted += tracker.fixes
    rejected += tracker.rejected
  }
  results.push({
    noise,
    samples: fused.length,
    pdr: summary(fused, 8),
    mapAndLandings: summary(constrained, 9),
    withSyntheticAnchors: summary(fused, 9),
    accepted,
    rejected,
  })
}
const report = {
  kind: 'simulated-landmark-replay',
  itinerary,
  seeds,
  steps: steps.length - 1,
  walkMeters: length,
  transfers,
  results,
}
mkdirSync('reports', { recursive: true })
writeFileSync('reports/localization.json', JSON.stringify(report, null, 2) + '\n')
console.log(JSON.stringify(report, null, 2))
