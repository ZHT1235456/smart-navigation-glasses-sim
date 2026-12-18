// Test-only wearer. Supply the same directional input as a keyboard or thumbstick,
// including a deliberate floor selection. No changes to the simulator's position,
// route, sensors, arrival state or memory are allowed here.
import type { Simulator } from '../src/core/simulator'
import { dist, heading, wrap, type Destination, type Pose } from '../src/core/mall'
import { SPEED, plan } from '../src/core/route'
import { visible } from '../src/core/geometry'

const inputs = new WeakMap<Simulator, { goal: Destination; path: Pose[] }>()
export function enRoute(s: Simulator) {
  const route = inputs.get(s)
  return (
    !!s.goal || !!s.transfer || !!(route && s.reached === route.goal && dist(s.truth, route.goal) > 0.024)
  )
}
export function stepInput(s: Simulator, dt: number, wall = dt) {
  if (s.transfer || !enRoute(s)) return s.tick(dt, undefined, wall)
  let command = inputs.get(s)
  if (s.goal && (!command || command.goal !== s.goal)) {
    command = { goal: s.goal, path: [...s.legs] }
    inputs.set(s, command)
  }
  if (!command) return s.tick(dt, undefined, wall)
  const p = s.truth,
    path = command.path
  while (path.length && p.floor === path[0].floor && dist(p, path[0]) <= 0.024) path.shift()
  if (!path.length) return s.tick(dt, undefined, wall)
  let q = path[0]
  if (q.floor !== p.floor) {
    if (!s.board(q.floor)) throw new Error('Invalid test boarding ' + JSON.stringify([p, q, s.landing]))
    path.shift()
    return s.tick(dt, undefined, wall)
  }
  if (!visible(p, q)) {
    const bypass = plan(p, q, s.settings.policy)
    if (bypass.length > 2) {
      path.unshift(...bypass.slice(1, -1))
      q = path[0]
    }
  }
  const a = heading(p, q),
    d = dist(p, q)
  if (d > 0.08) s.yaw = wrap(s.yaw + wrap(a - s.yaw) * (1 - Math.exp(-dt * 10)))
  const force = Math.min(1, d / (dt * SPEED))
  s.tick(dt, { x: Math.sin(a) * force, z: -Math.cos(a) * force }, wall)
}
