import assert from 'node:assert/strict'
import { closestPortal, dist, type Pose } from '../src/core/mall'
import { visible, walkable } from '../src/core/geometry'
import { stats, type Policy, type Route } from '../src/core/route'

export function checkPath(path: Route, from: Pose, to: Pose, policy: Policy) {
  const first = path[0],
    last = path.at(-1)
  assert.ok(first && last, '地点不连通')
  assert.ok(dist(first, from) < 1e-5 && first.floor === from.floor, '起点有误')
  assert.ok(dist(last, to) < 1e-5 && last.floor === to.floor, '终点有误')
  assert.ok(Number.isFinite(stats(path).seconds), '非有限时间')
  for (let i = 0; i < path.length; i++) {
    const p = path[i],
      prev = path[i - 1]
    assert.ok(walkable(p), '路径点不可达 ' + JSON.stringify(p))
    if (!prev) continue
    if (p.floor === prev.floor) {
      assert.ok(visible(prev, p), '路线穿过障碍 ' + JSON.stringify([prev, p]))
    } else {
      const portal = closestPortal(p)
      assert.ok(dist(prev, p) < 1e-5 && dist(portal, p) < 1e-5, '非换层点跨楼层')
      if (policy !== 'fast') assert.equal(portal.kind, policy)
      if (portal.kind === 'escalator') assert.equal(Math.abs(p.floor - prev.floor), 1)
    }
  }
}
