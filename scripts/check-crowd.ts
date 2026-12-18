import { mkdirSync, writeFileSync } from 'node:fs'
import { strict as assert } from 'node:assert'
import { FLOORS, dist, wrap } from '../src/core/mall'
import { SEA_LEVELS, seaStart } from '../src/core/ocean'
import { Pedestrians, walkerCounts, waterCounts } from '../src/core/pedestrians'
import { walkable } from '../src/core/geometry'
import { Simulator } from '../src/core/simulator'
const round = (x: number) => +x.toFixed(3)
mkdirSync('reports', { recursive: true })
for (const water of [false, true]) {
  const report = []
  for (const [density, count] of Object.entries(water ? waterCounts : walkerCounts)) {
    const groups: number[] = []
    const away: number[] = []
    let sameDirection = 0,
      sideBySide = 0,
      rejoined = 0,
      separated = 0,
      unreachable = 0
    let walkers = 0,
      seated = 0,
      started = 0,
      longest = 0,
      minDistance = Infinity,
      maxStep = 0,
      stopped = 0
    let recoveredAfterSample = 0
    let slowest = 1e6,
      turns = 0,
      active = 0,
      changed = 0
    for (const floor of water ? SEA_LEVELS : FLOORS) {
      const sim = water
        ? new Simulator('aquarium', floor === 6 ? seaStart : { floor, x: 17, z: 7.1 })
        : new Simulator('personal', { floor, x: 0, z: 20 })
      const c = new Pedestrians(floor, count)
      assert.equal(c.people.length, count)
      const flags = c.people.map(() => 0)
      const start = c.people.map((a) => a.travel)
      walkers += count
      seated += c.people.filter((a) => a.chair).length
      for (let frame = 0; frame <= 750; frame++) {
        const before = c.people.map((a) => a.pos)
        const move = { x: Math.sin(frame * 0.018), z: Math.cos(frame * 0.018) }
        sim.tick(0.05, move)
        sim.tick(0.05, move)
        c.update(frame * 0.1, sim.truth)
        c.people.forEach((a, i) => {
          if (!walkable(a.pos)) unreachable++
          maxStep = Math.max(maxStep, dist(a.pos, before[i]))
          for (let j = i + 1; j < count; j++) {
            const b = c.people[j]
            if (Math.abs(a.pos.x - b.pos.x) > minDistance) continue
            minDistance = Math.min(minDistance, dist(a.pos, b.pos))
          }
          if (a.wait === 0) {
            active++
            if (Math.abs(a.turn) > 2.95) turns++
          } else stopped++
          if (!a.follows) return
          const b = c.people[a.partner],
            gap = dist(a.pos, b.pos)
          if (gap > 2.8 && !flags[i]) {
            flags[i] = frame
            separated++
          }
          if (gap < 1.72 && flags[i]) {
            away.push(0.1 * (frame - flags[i]))
            flags[i] = 0
            rejoined++
          }
          if (frame % 5) return
          groups.push(gap)
          if (Math.abs(wrap(a.yaw - b.yaw)) < 0.6) sameDirection++
          if (gap < 1.5) sideBySide++
          longest = Math.max(longest, gap)
        })
      }
      c.people.forEach((a, i) => {
        if (!a.chair) slowest = Math.min(slowest, a.travel - start[i])
        if (a.chair && a.travel - start[i] > 1) started++
        if (a.visits > 0) changed++
      })
      // A separation in the last few seconds is right-censored. Follow only
      // the outstanding pairs for up to 45 more seconds, keeping the initial
      // 75 s speed, separation and occupancy distributions unchanged.
      for (let frame = 751; frame <= 1200 && flags.some(Boolean); frame++) {
        const move = { x: Math.sin(frame * 0.018), z: Math.cos(frame * 0.018) }
        sim.tick(0.05, move)
        sim.tick(0.05, move)
        c.update(frame * 0.1, sim.truth)
        flags.forEach((when, i) => {
          if (when && dist(c.people[i].pos, c.people[c.people[i].partner].pos) < 1.72) {
            flags[i] = 0
            recoveredAfterSample++
          }
        })
      }
    }
    const quant = (v: number[], p: number) => round(v.sort((a, b) => a - b)[Math.floor(v.length * p)] ?? 0)
    const data = {
      density,
      count,
      seconds: 75,
      walkers,
      seated,
      stoodUp: started,
      visitedStore: changed,
      minDistance: round(minDistance),
      maxStep: round(maxStep),
      slowest: round(slowest),
      unreachable,
      stopped: round(stopped / (active + stopped)),
      turning: round(turns / active),
      pairMedian: quant(groups, 0.5),
      pairP90: quant(groups, 0.9),
      pairMax: round(longest),
      within1_5m: round(sideBySide / groups.length),
      closeYaw: round(sameDirection / groups.length),
      separated,
      rejoined,
      recoveredAfterSample,
      reunionMedian: quant(away, 0.5),
    }
    console.log(water ? 'aquarium' : 'mall', JSON.stringify(data))
    report.push(data)
    assert.equal(unreachable, 0)
    assert.ok(slowest > 10 && minDistance > 0.54 && maxStep < 0.18)
  }
  writeFileSync(
    water ? 'reports/crowd-aquarium.json' : 'reports/crowd.json',
    JSON.stringify(report, null, 2) + '\n',
    'utf8',
  )
}
