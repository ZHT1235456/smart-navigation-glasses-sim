import { stepInput, enRoute } from './step-input'
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { allFloors, dist, heading, wrap } from '../src/core/mall'
import { walkable, visible } from '../src/core/geometry'
import { Simulator } from '../src/core/simulator'

// Each destination gets two independent approaches. In one the guide
// first appears along the route. In the other it must turn from greeting
// the visitor and find a side to pass without walking through them.
const hz = Number(process.argv[2] ?? 20)
assert.ok([15, 20, 30, 60].includes(hz))
const dt = 1 / hz
const rows = []
for (const floor of allFloors)
  for (const welcome of [false, true]) {
    const n = floor.length
    const direction = welcome ? -1 : 1
    let minimum = Infinity,
      settled = Infinity,
      visibleFrames = 0,
      frames = 0
    let closest = ''
    for (const [i, goal] of floor.entries()) {
      const start = floor[(i + n + direction * Math.floor(n * 0.43)) % n]
      const label = start.id + ' → ' + goal.id
      const s = new Simulator(start.floor > 5 ? 'aquarium' : 'personal', start)
      s.yaw = heading(start, goal)
      const b = s.escort
      if (welcome) {
        b.enable(s, true)
        for (let k = 0; k < hz; k++) s.tick(dt)
      }
      assert.ok(b.begin(s, [goal.id]), label)
      const step = () => {
        const prev = b.pose
        stepInput(s, dt)
        if (s.transfer) return
        const a = b.pose
        assert.ok(a && a.floor === s.truth.floor && walkable(a), label)
        if (prev && prev.floor === a.floor) assert.ok(dist(prev, a) < 2.63 * dt, label + ' jump')
        const gap = dist(s.truth, a)
        assert.ok(gap > 0.9, label + ' gap ' + gap)
        if (gap < minimum) {
          minimum = gap
          closest = label
        }
        if (s.moving) {
          frames++
          if (Math.abs(wrap(heading(s.truth, a) - s.yaw)) < 0.8 && gap < 3.65 && visible(a, s.truth, 0.15))
            visibleFrames++
        }
      }
      for (let i = 0; i < 180 * hz && enRoute(s); i++) step()
      assert.equal(s.reached?.id, goal.id, label)
      for (let j = 0; j < Math.ceil(4.5 * hz); j++) step()
      assert.ok(b.pose && b.role === 'show', label)
      const final = dist(s.truth, b.pose)
      assert.ok(final > 1.85, label + ' stop ' + final)
      settled = Math.min(final, settled)
    }
    rows.push({
      floor: floor[0].floor,
      welcome,
      routes: n,
      minViewerGapM: +minimum.toFixed(3),
      closest,
      minStopGapM: +settled.toFixed(3),
      movingFrames: frames,
      inView: visibleFrames,
    })
  }
const report = {
  hz: 1 / dt,
  routes: rows.reduce((a, b) => a + b.routes, 0),
  minViewerGapM: Math.min(...rows.map((r) => r.minViewerGapM)),
  minStopGapM: Math.min(...rows.map((r) => r.minStopGapM)),
  rows,
}
console.log(
  'Guide approaches',
  report.routes,
  'min gap',
  report.minViewerGapM,
  'min stop',
  report.minStopGapM,
)
mkdirSync('reports', { recursive: true })
writeFileSync(
  hz === 20 ? 'reports/escort.json' : 'reports/escort-' + hz + 'hz.json',
  JSON.stringify(report, null, 2) + '\n',
)
