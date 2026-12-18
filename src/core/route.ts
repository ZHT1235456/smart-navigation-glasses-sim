import {
  closestPortal,
  portalsAt,
  levelsOf,
  dist,
  heading,
  level,
  nearest,
  point,
  wrap,
  type Pose,
} from './mall'
import { sameVenue } from './ocean'
import { publicAreas as decks, stallName, type Block } from './layout'
import { CLEARANCE, corners, project, visible, walkable } from './geometry'

export const SPEED = 1.35
export const policies = ['fast', 'lift', 'escalator'] as const
export type Policy = (typeof policies)[number]
export const policyNames: Record<Policy, string> = {
  fast: '用时最短',
  lift: '只乘直梯',
  escalator: '只乘扶梯',
}
export type Route = Pose[]
export const verticalKind = (a: Pose) => closestPortal(a).kind
export function travelTime(a: Pose, b: Pose) {
  const floors = Math.abs(a.floor - b.floor)
  if (floors === 0) return dist(a, b) / SPEED
  return verticalKind(a) === 'lift' ? 12 + 3 * floors : 10 * floors
}
export function stats(path: Route) {
  let meters = 0,
    seconds = 0,
    transfers = 0
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1],
      b = path[i]
    if (a.floor === b.floor) meters += dist(a, b)
    else transfers++
    seconds += travelTime(a, b)
  }
  return { meters, seconds, transfers }
}

// Compile per-floor visibility graphs and explicitly join matching shafts.
const nodes: Pose[] = []
const graph: number[][] = []
const indices: number[][] = []
const joins = new Map<string, number[]>()
function buildGraph(current: number) {
  if (indices[current]) return
  const FLOORS = levelsOf(current)
  const transports = portalsAt(current)
  for (const floor of FLOORS) {
    const local = [...transports.map(({ x, z }) => ({ x, z, floor })), ...corners(floor)]
    indices[floor] = local.map((p) => {
      graph.push([])
      return nodes.push(p) - 1
    })
    for (let i = 0; i < local.length; i++)
      for (let j = 0; j < i; j++) {
        const x = indices[floor][i],
          y = indices[floor][j]
        if (visible(nodes[x], nodes[y], CLEARANCE)) {
          graph[x].push(y)
          graph[y].push(x)
        }
      }
  }
  for (const f of FLOORS)
    for (const t of FLOORS)
      if (f !== t)
        transports.forEach((p, i) => {
          if (p.kind === 'lift' || Math.abs(f - t) === 1) graph[indices[f][i]].push(indices[t][i])
        })
}
function join(p: Pose, r: number) {
  const k = [p.floor, p.x, p.z, r].join('|')
  if (joins.has(k)) return joins.get(k)!
  const js = indices[p.floor].filter((i) => visible(p, nodes[i], r))
  if (joins.size >= 1500) joins.clear()
  joins.set(k, js)
  return js
}
// Admissible lower bound: planar distance + fastest possible rise. Vertical edges preserve x,z.
const heuristic = (a: Pose, b: Pose) => dist(a, b) / SPEED + Math.abs(a.floor - b.floor) * 3
export function plan(from: Pose, to: Pose, policy: Policy = 'fast', dijkstra = false): Route {
  if (!sameVenue(from.floor, to.floor)) return []
  if (
    ![from, to].every(
      (p) => levelsOf(p.floor).includes(p.floor) && Number.isFinite(p.x) && Number.isFinite(p.z),
    )
  )
    return []
  const a = project(point(from)),
    b = project(point(to))
  const r = walkable(a, CLEARANCE) && walkable(b, CLEARANCE) ? CLEARANCE : 0.36
  if (a.floor === b.floor && visible(a, b, r)) return [a, b]
  buildGraph(a.floor)
  const positions = [...nodes, a, b],
    A = nodes.length,
    B = A + 1
  const exits = new Set(join(b, r)),
    starts = join(a, r)
  const open = new Set([A])
  const best = new Float64Array(B + 1).fill(Infinity)
  const score = best.slice(),
    prev = new Int32Array(B + 1).fill(-1)
  best[A] = score[A] = 0
  while (open.size) {
    let i = -1,
      cost = Infinity
    for (const x of open)
      if (score[x] < cost) {
        cost = score[x]
        i = x
      }
    if (i === B) {
      const result: Route = []
      for (let k = B; k !== -1; k = prev[k]) {
        const p = positions[k],
          next = result[0]
        if (!next || p.floor !== next.floor || dist(p, next) > 1e-5) result.unshift(point(p))
      }
      return result
    }
    open.delete(i)
    const u = positions[i]
    const outgoing = i === A ? starts : exits.has(i) ? [...graph[i], B] : graph[i]
    for (const k of outgoing) {
      const v = positions[k]
      if (policy !== 'fast' && u.floor !== v.floor && verticalKind(u) !== policy) continue
      const g = best[i] + travelTime(u, v)
      if (g + 1e-8 >= best[k]) continue
      best[k] = g
      prev[k] = i
      score[k] = g + (dijkstra ? 0 : heuristic(v, b))
      open.add(k)
    }
  }
  return []
}

const blockNames = {
  voidW: '西庭',
  voidE: '东庭',
  elevatorW: '西翼直梯',
  elevatorE: '东翼直梯',
  seating: '休息区',
  lounge: '沙发休息区',
  claw: '星团抓娃娃机',
  match: '记忆翻牌机',
  planter: '绿植花坛',
  islet: '树池',
  pillar: '立柱',
  tank: '水箱',
  drum: '圆缸',
  kiosk: '展台',
  gallery: '展廊',
}
function labelOf(b: Block, p: Pose, i: number) {
  if (b.label) return b.label
  return b.type === 'kiosk' || b.type === 'gallery' ? stallName(p.floor, i, b.type) : blockNames[b.type]
}
// Match route vertices to the physical corner being rounded. A point on the
// long side of a display may be a long way from its nominal arrival point.
function passing(from: Pose, at: Pose) {
  const blocks = decks[at.floor].blocks
  let closest = 2.15,
    block: Block | undefined,
    index = -1
  blocks.forEach((b, i) => {
    for (const v of b.poly) {
      const gap = dist(v, at)
      if (gap < closest) {
        closest = gap
        block = b
        index = i
      }
    }
  })
  if (!block) {
    const shop = nearest(at)
    if (shop && dist(shop, at) < 4.5) return { key: shop.id, label: shop.name, phrase: '经过' + shop.name }
    return null
  }
  const label = labelOf(block, at, index)
  const right = (block.x - from.x) * (from.z - at.z) + (block.z - from.z) * (at.x - from.x) > 0
  return { key: at.floor + '-' + index, label, phrase: '从' + label + (right ? '左' : '右') + '侧通过' }
}

export function guidancePath(path: Route) {
  if (path.length < 3) return path
  let i = 1
  while (
    i + 1 < path.length &&
    path[i + 1].floor === path[0].floor &&
    dist(path[0], path[i]) < 1.4 &&
    visible(path[0], path[i + 1], 0.2)
  )
    i++
  return i === 1 ? path : [path[0], ...path.slice(i)]
}
export const turnThreshold = 0.395
const turn = (value: number) =>
  Math.abs(value) > 2.53 ? '转身' : Math.abs(value) < turnThreshold ? '直行' : value > 0 ? '右转' : '左转'
export function instruction(path: Route, yaw: number) {
  const [a, b, c] = guidancePath(path)
  if (!a || !b) return { title: '已到达', detail: '已到达目的地', angle: 0 }
  if (a.floor !== b.floor) {
    const name = closestPortal(a).name
    return {
      title: (verticalKind(a) === 'lift' ? '直梯' : '扶梯') + '至 ' + level(b.floor),
      detail: name + ' · 出口继续跟随引导',
      angle: 0,
    }
  }
  const delta = wrap(heading(a, b) - yaw),
    m = Math.max(1, Math.ceil(dist(a, b)))
  if (turn(delta) !== '直行')
    return { title: '请' + turn(delta), detail: '转向后直行 ' + m + ' 米', angle: delta }
  const spot = passing(a, b)
  const bend = c ? turn(wrap(heading(b, c) - heading(a, b))) : ''
  const detail = !c
    ? '前方到达目的地'
    : c.floor !== b.floor
      ? '换乘' + closestPortal(b).name + '至 ' + level(c.floor)
      : bend !== '直行'
        ? (spot ? spot.label + '旁' : '前方') + bend
        : (spot?.phrase ?? '沿当前通道继续前行')
  return { title: '直行 ' + m + ' 米', detail, angle: delta }
}

export function routeSteps(path: Route, goal: string) {
  type Part = { floor: number; key: string; hint: string; meters: number }
  const parts: Part[] = []
  let span = 0
  for (let i = 1; i < path.length; i++) {
    const p = path[i - 1],
      q = path[i],
      next = path[i + 1]
    if (p.floor !== q.floor) {
      const lift = closestPortal(p)
      const last = parts.at(-1)
      if (last?.key === 'ride-' + lift.key) last.hint = '乘' + lift.name + '至 ' + level(q.floor)
      else
        parts.push({
          floor: q.floor,
          key: 'ride-' + lift.key,
          meters: 0,
          hint: '乘' + lift.name + '至 ' + level(q.floor),
        })
      continue
    }
    span += dist(p, q)
    const end = !next || next.floor !== q.floor
    const angle = end ? 0 : wrap(heading(q, next) - heading(p, q))
    const landmark = passing(p, q)
    const key = end ? 'end' : (landmark?.key ?? 'turn-' + i)
    if (!end && ((!landmark && Math.abs(angle) < 0.55) || (span < 2.2 && Math.abs(angle) < 0.47))) continue
    const hint = end
      ? '到达' + (next ? closestPortal(q).name : goal)
      : (landmark?.phrase ?? '在前方' + turn(angle))
    const last = parts.at(-1)
    if (last?.key === key && last.floor === p.floor) last.meters += span
    else parts.push({ floor: p.floor, key, hint, meters: span })
    span = 0
  }
  return parts.map((p) =>
    p.meters < 0.08 ? p.hint : level(p.floor) + ' · 步行 ' + Math.round(p.meters) + ' 米，' + p.hint,
  )
}
