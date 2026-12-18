import { glances, itinerary, steps, seeds, length, transfers } from '../scripts/trajectory'
import { Simulator } from '../src/core/simulator'
import { Sensor, Tracker, sample, metrics, type Observation, type Sample } from '../src/core/localization'
import { dist, heading, point, type Place } from '../src/core/mall'
import { SPEED } from '../src/core/route'
import { consistent, signLocation } from '../src/vision/observe'
import type { SceneView } from '../src/scene/view'

type Frame = { yaw: number; place: Place; fix: Observation }
export async function replay(view: SceneView) {
  const frames = new Map<number, Frame>()
  let exposures = 0
  const sim = new Simulator('personal', steps[0])
  view.reflect(false)
  // The same rendered pixels are replayed for all seeds. Classification gets
  // neither the destination nor the observation's known physical identity.
  let floor = -1
  for (let j = 1; j < steps.length; j++) {
    const prev = steps[j - 1],
      p = steps[j]
    if (prev.floor !== p.floor) continue
    sim.truth = point(p)
    sim.walked += dist(prev, p)
    sim.time = sim.walked / SPEED
    sim.yaw = heading(prev, p)
    view.vertical = 0.04
    const look = glances.get(j)
    if (look) {
      const sign = signLocation(look)
      sim.yaw = heading(p, sign)
      view.vertical = Math.atan2(0.92, dist(p, sign)) + 0.067
    }
    if (floor !== p.floor) {
      floor = p.floor
      view.render(sim, [])
      await view.ready()
    }
    view.render(sim, [])
    const r = await view.scan()
    exposures++
    if (r.fix && r.place) frames.set(j, { yaw: sim.yaw, place: r.place, fix: r.fix })
    if (look && r.place?.id !== look.id && r.fix) throw new Error('Unexpected sign on arrival at ' + look.id)
  }
  const results = []
  for (const [synthetic, image] of [
    [false, false],
    [false, true],
    [true, false],
    [true, true],
  ]) {
    const all: Sample[] = []
    let syntheticFixes = 0,
      visualFixes = 0,
      rejected = 0,
      gated = 0
    for (const seed of seeds) {
      const sensor = new Sensor(seed),
        tracker = new Tracker(steps[0])
      for (let j = 1; j < steps.length; j++) {
        const prev = steps[j - 1],
          p = steps[j]
        if (prev.floor !== p.floor) tracker.transfer(p)
        else tracker.update(sensor.step(prev, p, 'normal'), synthetic)
        const frame = frames.get(j)
        if (image && frame) {
          if (consistent(tracker, frame.yaw, frame.place, frame.fix)) tracker.correct(frame.fix, 'image')
          else gated++
        }
        all.push(sample(j, p, tracker))
      }
      syntheticFixes += tracker.syntheticFixes
      visualFixes += tracker.visualFixes
      rejected += tracker.rejected
    }
    const m = metrics(all, 9)
    results.push({
      synthetic,
      image,
      samples: all.length,
      rmse: +m.rmse.toFixed(4),
      p95: +m.p95.toFixed(4),
      max: +m.max.toFixed(4),
      syntheticFixes,
      visualFixes,
      geometryRejected: gated,
      filterRejected: rejected,
    })
  }
  const images = [...frames].map(([step, { place, fix }]) => ({
    step,
    place: place.name,
    plannedGlance: glances.has(step),
    error: +Math.hypot(
      place.x - fix.offset.x - steps[step].x,
      place.z - fix.offset.z - steps[step].z,
    ).toFixed(4),
  }))
  return {
    kind: 'paired-rendered-sign-replay',
    noise: 'normal',
    itinerary,
    seeds,
    meters: length,
    transfers,
    exposures,
    plannedGlances: glances.size,
    recognized: images.length,
    results,
    images,
  }
}
