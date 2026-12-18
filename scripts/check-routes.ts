import { stepInput, enRoute } from './step-input'
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { checkPath } from '../tests/check-path'
import { plan, stats, policies } from '../src/core/route'
import { dist, places } from '../src/core/mall'
import { Simulator } from '../src/core/simulator'
import { walkable } from '../src/core/geometry'

let pairs = 0,
  comparisons = 0,
  rides = 0,
  longest = 0,
  completed = 0
for (const policy of policies) {
  for (const a of places)
    for (const b of places) {
      const p = plan(a, b, policy)
      try {
        checkPath(p, a, b, policy)
        const t = stats(p)
        longest = Math.max(longest, t.seconds)
        if (t.transfers > 0) rides++
        if ((pairs + 13) % 89 === 0) {
          const reference = plan(a, b, policy, true)
          assert.ok(Math.abs(t.seconds - stats(reference).seconds) < 1e-6, 'A* 与 Dijkstra 时间不符')
          comparisons++
        }
        pairs++
      } catch (e) {
        console.error(a.id, b.id, policy, p)
        throw e
      }
    }
  console.log(policy, pairs)
  const s = new Simulator()
  s.settings.policy = policy
  const order = places.map((_, i) => places[(i * 37) % places.length])
  assert.equal(new Set(order).size, places.length)
  for (const target of order) {
    assert.ok(s.navigate(target))
    let j = 0
    while (enRoute(s) && ++j < 6400) {
      stepInput(s, 0.05)
      if (j % 20 === 0) assert.ok(walkable(s.truth) && walkable(s.pos))
    }
    assert.ok(
      !enRoute(s) &&
        s.reached &&
        s.reached.id === target.id &&
        s.truth.floor === target.floor &&
        dist(s.truth, target) < 0.55,
      '模拟方向输入未到达 ' + JSON.stringify([target.id, s.truth, s.pos, s.legs.slice(0, 2)]),
    )
    for (let i = 0; i < 80; i++) s.tick(0.05)
    completed++
  }
}
const result = {
  destinations: places.length,
  policies: policies.length,
  pairs,
  rides,
  comparisons,
  longestSeconds: +longest.toFixed(2),
  completed,
}
mkdirSync('reports', { recursive: true })
writeFileSync('reports/routes.json', JSON.stringify(result, null, 2) + '\n')
console.log(result)
