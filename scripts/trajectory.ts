import { byId, dist, point, type Pose, type Place } from '../src/core/mall'
import { plan, stats } from '../src/core/route'

// A deterministic common path independent of the estimated trajectory.
// The camera always faces forward except for a single glance at each goal.
export const itinerary = ['1-gate', '1-s3', '1-s10', '1-display12', '2-s6', '4-s2', '5-s2', '0-s0', '1-gate']
export const seeds = Array.from({ length: 30 }, (_, i) => 20261216 + i * 104729)
const stops = itinerary.map((id) => byId.get(id)!)
const path = [point(stops[0])]
export const steps: Pose[] = [path[0]]
export const glances = new Map<number, Place>()
for (let i = 1; i < stops.length; i++) {
  const route = plan(stops[i - 1], stops[i])
  for (const [index, b] of route.entries()) {
    if (index === 0) continue
    const a = route[index - 1]
    path.push(b)
    if (a.floor !== b.floor) {
      steps.push(b)
      continue
    }
    const n = Math.ceil(dist(a, b) / 0.68)
    for (let j = 1; j <= n; j++)
      steps.push({ x: a.x + ((b.x - a.x) * j) / n, z: a.z + ((b.z - a.z) * j) / n, floor: a.floor })
  }
  if (stops[i].room) glances.set(steps.length - 1, stops[i])
}
export const length = +stats(path).meters.toFixed(2)
export const transfers = stats(path).transfers
