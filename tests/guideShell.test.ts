import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { Assembly } from '../src/scene/guideHull'
import { animalHelm, shoulderWing } from '../src/scene/guideFauna'
import { gauntlet } from '../src/scene/guideCrest'
import { gestureRoom } from '../src/scene/guideHands'

function vertices(a: Assembly) {
  const unique = new Map<string, Vector3>()
  for (const g of a.parts.flat()) {
    const { position, normal } = g.attributes
    for (let i = 0; i < position.count; i++) {
      const p = new Vector3().fromBufferAttribute(position, i)
      assert.ok(Number.isFinite(p.lengthSq()))
      const n = new Vector3().fromBufferAttribute(normal, i)
      assert.ok(Math.abs(n.lengthSq() - 1) < 0.001)
      unique.set(
        p
          .toArray()
          .map((v) => v.toFixed(5))
          .join('/'),
        p,
      )
    }
    g.dispose()
  }
  return [...unique.values()]
}

// A visual regression guard for thin spikes. For 24 views in each of
// three planes, sample the last 8 mm of the silhouette and check its
// span along each tangent. This is not a physical contact simulation.
function silhouette(vertices: Vector3[]) {
  let narrowest = Infinity
  for (const up of [new Vector3(1, 0, 0), new Vector3(0, 1, 0), new Vector3(0, 0, 1)]) {
    const axis = up.x ? new Vector3(0, 1, 0) : new Vector3(1, 0, 0)
    for (let i = 0; i < 24; i++) {
      const normal = axis.clone().applyAxisAngle(up, (i * Math.PI) / 12)
      const along = normal.clone().cross(up)
      let limit = -Infinity
      for (const p of vertices) limit = Math.max(limit, normal.dot(p))
      const rim = vertices.filter((p) => normal.dot(p) >= limit - 0.008)
      for (const dir of [up, along]) {
        const slice = rim.map((p) => p.dot(dir))
        narrowest = Math.min(narrowest, Math.max(...slice) - Math.min(...slice))
      }
    }
  }
  return narrowest
}

for (const suit of ['falcon', 'manta', 'alloy'] as const)
  test(suit + ' 的头盔、肩甲和护腕没有细长外刺，活动部件保持紧凑', () => {
    const h = new Assembly(suit),
      wing = new Assembly(suit),
      arm = new Assembly(suit)
    animalHelm(h)
    shoulderWing(wing, 1)
    gauntlet(arm)
    const head = vertices(h),
      shoulder = vertices(wing),
      wrist = vertices(arm)
    assert.ok(head.every((p) => Math.abs(p.x) < 0.22 && p.z < 0.18))
    assert.ok(shoulder.every((p) => p.x < 0.18))
    assert.ok(wrist.every((p) => Math.hypot(p.x, p.z) < 0.07))
    for (const part of [head, shoulder, wrist]) assert.ok(silhouette(part) > 0.015)
  })

test('导游只收起路人靠近一侧的手，转过身或换层后重算', () => {
  const p = { x: 0, z: 0, floor: 1 },
    eye = { ...p, z: 2.2 }
  const still = { pos: { ...p, x: 1, z: 0.18 }, yaw: 0, velocity: 0 }
  const room = (side: number, yaw = 0) => gestureRoom(p, yaw, 0, side, eye, [still])
  assert.equal(room(-1), 0)
  assert.equal(room(1), 1)
  assert.equal(room(-1, Math.PI), 1)
  assert.equal(room(1, Math.PI), 0)
  still.pos.floor = 2
  assert.equal(room(-1), 1)
  assert.equal(gestureRoom(p, 0, 0, -1, { ...p, x: 0.96 }, []), 0)
})
test('导游预判横穿和迎面相遇，路人离开后恢复手势', () => {
  const p = { x: 0, z: 0, floor: 1 },
    eye = { ...p, z: 2.2 }
  const other = { pos: { ...p, x: 1.78, z: 0 }, yaw: -Math.PI / 2, velocity: 1.45 }
  const room = (speed = 0) => gestureRoom(p, 0, speed, -1, eye, [other])
  assert.equal(room(), 0)
  other.yaw = Math.PI / 2
  assert.equal(room(), 1)
  other.pos.x = 0.8
  other.pos.z = -1.55
  other.yaw = Math.PI
  assert.equal(room(1.2), 0)
  other.pos.z = 2
  assert.equal(room(), 1)
})
