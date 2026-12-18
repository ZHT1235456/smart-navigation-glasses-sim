import { stepInput, enRoute } from './step-input'
// Paired, deterministic end-to-end trials. Motion uses the simulator's motor,
// which knows scene collision geometry. Recognition is deliberately disabled
// here: evaluate real rendered pixels separately via test:exhibits and test:vision.
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { Simulator } from '../src/core/simulator'
import { seaPlaces, dist, catalogue } from '../src/core/mall'
import { visible } from '../src/core/geometry'
import { DWELL } from '../src/core/memory'
import { trialHint, trialStops } from '../src/core/feedback'
import { interpret } from '../src/core/dialogue'
import { plan, stats } from '../src/core/route'
import { Sensor, metrics, type Noise, type Sample } from '../src/core/localization'
import { seeds } from './trajectory'
const round = (x: number) => +x.toFixed(3)
const dt = 0.05
function arrive(s: Simulator, id: string) {
  for (let i = 0; i < 4000 && enRoute(s); i++) stepInput(s, dt)
  const goal = catalogue.get(id)!
  return s.reached?.id === id && s.truth.floor === goal.floor && dist(s.truth, goal) < 0.05
}
const allPairs = { total: 0, matchingTimes: 0, clear: 0, arrivals: 0 }
for (const from of seaPlaces)
  for (const to of seaPlaces) {
    if (from.id === to.id) continue
    const path = plan(from, to)
    assert.ok(path.length >= 2, from.id + ' → ' + to.id)
    allPairs.total++
    if (Math.abs(stats(path).seconds - stats(plan(from, to, 'fast', true)).seconds) < 1e-4)
      allPairs.matchingTimes++
    if (path.every((p, i) => !i || p.floor !== path[i - 1].floor || visible(path[i - 1], p))) allPairs.clear++
    const s = new Simulator('aquarium', from)
    if (s.navigate(to) && arrive(s, to.id)) allPairs.arrivals++
  }
console.log('aquarium ordered pairs', allPairs)
for (const count of Object.values(allPairs)) assert.equal(count, seaPlaces.length * (seaPlaces.length - 1))

function trial(water: boolean, seed: number, noise: Noise, anchors: boolean) {
  const s = new Simulator(water ? 'aquarium' : 'demo', undefined, 1)
  s.settings.noise = noise
  s.settings.visual = false
  s.settings.anchors = anchors
  s.sensor = new Sensor(seed)
  const stops = trialStops(s)
  const seen: boolean[] = [],
    errors: number[] = []
  for (const [i, id] of stops.entries()) {
    const routed = i === 0 ? s.escort.begin(s, stops) : s.escort.next(s)
    if (!routed || !arrive(s, id)) break
    errors.push(round(dist(s.pos, s.truth)))
    for (let t = 0; t < DWELL + 0.25; t += dt) s.tick(dt)
    seen.push(s.memory.some((p) => p.id === id))
  }
  const approach = s.samples.slice()
  const ask = (q: string) =>
    interpret(q, {
      pos: s.pos,
      policy: s.settings.policy,
      memory: s.memory,
      goal: s.goal,
      running: s.moving,
      trailLength: s.trail.length,
    })
  const turn = ask(trialHint(s))
  const choice = turn.action === 'go' ? turn.location?.id : undefined
  const recalled = choice === stops[0]
  const returned = !!(
    seen.length === 2 &&
    recalled &&
    turn.location &&
    s.navigate(turn.location) &&
    arrive(s, stops[0])
  )
  if (returned) {
    const result = s.journey.snapshot(s)
    assert.equal(result.task, 4)
    assert.equal(result.status, 2)
  }
  assert.equal(s.tracker.visualFixes, 0)
  if (!anchors) assert.equal(s.tracker.syntheticFixes, 0)
  // Compare the common approach legs only. Return distance is variable
  // and disappears when the wearer has no unambiguous memory.
  return { seed, seen, errors, choice: choice ?? null, recalled, returned, samples: approach }
}
const scores = []
const details = []
for (const water of [false, true])
  for (const noise of ['low', 'normal', 'high'] as const)
    for (const anchors of [false, true]) {
      const runs = seeds.map((seed) => trial(water, seed, noise, anchors))
      const samples: Sample[] = runs.flatMap((r) => r.samples)
      const error = metrics(samples, 9)
      const first = runs.filter((r) => r.seen[0]).length
      const summary = {
        venue: water ? 'aquarium' : 'mall',
        noise,
        anchors,
        n: runs.length,
        arrivedBoth: runs.filter((r) => r.seen.length === 2).length,
        firstRemembered: first,
        secondRemembered: runs.filter((r) => r.seen[1]).length,
        rememberedBoth: runs.filter((r) => r.seen[0] && r.seen[1]).length,
        recalled: runs.filter((r) => r.recalled).length,
        wrong: runs.filter((r) => r.choice && !r.recalled).length,
        returned: runs.filter((r) => r.returned).length,
        rmse: round(error.rmse),
        p95: round(error.p95),
        max: round(error.max),
      }
      console.log(JSON.stringify(summary))
      scores.push(summary)
      for (const r of runs) {
        const { samples: _, ...row } = r
        details.push({ venue: summary.venue, noise, anchors, ...row })
      }
    }
mkdirSync('reports', { recursive: true })
writeFileSync(
  'reports/transfer.json',
  JSON.stringify(
    {
      conditions: {
        dt,
        dwell: DWELL + 0.25,
        visual: false,
        driver: 'simulator',
        errorUnit: 'm',
        errorInterval: 'approach to both stops',
        seeds,
      },
      allPairs,
      scores,
      details,
    },
    null,
    2,
  ) + '\n',
)
assert.ok(scores.every((r) => r.wrong === 0))
assert.ok(scores.filter((r) => r.anchors && r.noise === 'normal').every((r) => r.returned === r.n))
