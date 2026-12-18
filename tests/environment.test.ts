import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { decks, stallName, transform } from '../src/core/layout'
import { floors, level, THEMES, transports } from '../src/core/mall'
import { walkable } from '../src/core/geometry'
import { directory } from '../src/scene/transit'
import { aperture, Treads, escalatorPose, dimensions, rise } from '../src/scene/ride'
import { westGarden } from '../src/scene/water'
import { paving } from '../src/scene/architecture'
import { BatchDetail, Build, disposeTree } from '../src/scene/build'
import { stallTheme } from '../src/scene/stalls'
import { returnInset } from '../src/scene/shops'
import { cushion } from '../src/scene/upholstery'
import { branch, bloom, shrub } from '../src/scene/foliage'
import { displayScreens, screened } from '../src/scene/occlusion'
import { underCove } from '../src/scene/concourse'

const near = (x: number, y: number, epsilon = 1e-5) => assert.ok(Math.abs(x - y) < epsilon, x + ' vs ' + y)
test('东西直梯导览逐层标注本层并按所在翼列出实际店铺', () => {
  for (let f = 0; f < 6; f++)
    for (const east of [true, false]) {
      const rows = directory(f, east)
      assert.equal(rows.length, 6)
      assert.deepEqual(
        rows.filter((r) => r.here).map((r) => r.level),
        [level(f)],
      )
      rows.forEach((row, i) => {
        const g = 5 - i
        assert.equal(row.theme, THEMES[g])
        assert.equal(row.level, level(g))
        const stores = floors[g].filter((p) => !!p.room)
        const expected = stores
          .sort((a, b) => (east ? b.x - a.x : a.x - b.x))
          .slice(0, 2)
          .map((p) => p.name)
        assert.deepEqual(row.stores, expected)
      })
    }
})

test('六层斜店铺收边避让南门公共墙，保留校准过的门头中心和宽度', () => {
  for (const [f, deck] of decks.entries()) {
    const i = deck.walls.findIndex((w) => w.shop === 12)
    const wall = deck.walls[i],
      p = floors[f].find((p) => p.id === f + '-s12')!
    const room = p.room!
    const length = room.d - 0.06
    const inset = returnInset(deck.walls, i, length)
    assert.ok(inset > 0)
    assert.ok(room.w - 2 * inset - 0.11 > 5.32)
    const c = transform(room, p.face, 0, room.d / 2)
    near(c.x, wall.x)
    near(c.z, wall.z)
    for (const side of [-1, 1])
      for (const end of [-1, 1]) {
        const v = transform(room, p.face, side * (0.5 * room.w - inset - 0.055), end * length * 0.5)
        assert.ok(v.x >= 6, 'floor ' + f + ' has an exposed corner at ' + v.x)
      }
  }
})

test('每个商场展台的陈列与本层的展览名称相符', () => {
  const data = new Map<string, string>()
  for (const [f, deck] of decks.entries())
    deck.blocks.forEach((r, i) => {
      if (r.type !== 'kiosk' && r.type !== 'gallery') return
      const title = stallName(f, i, r.type)
      data.set(title, stallTheme(title))
    })
  assert.equal(data.get('花艺展廊'), 'flowers')
  assert.equal(data.get('周末展台'), 'weekend')
  assert.equal(data.get('茶点试饮'), 'tea')
  assert.equal(data.get('拼图小展'), 'model')
  assert.equal(data.get('新书小展'), 'books')
  assert.equal(data.get('香气岛'), 'scent')
  assert.equal(data.get('城市剪影'), 'city')
  assert.equal(data.get('鲜味市集'), 'bakery')
  assert.equal(data.get('声光剧亭'), 'film')
})

test('玻璃连桥与水景分离，两个中庭的采光口不重复安装平顶筒灯', () => {
  assert.ok(underCove(-16, 0))
  assert.ok(underCove(17, 1))
  assert.ok(!underCove(0, 24))
  const { bowls, sculpture } = westGarden
  assert.equal(bowls.length, 2)
  for (const { x, z, scale } of bowls) {
    assert(Math.hypot(x - sculpture.x, z - sculpture.z) > 2.47 * scale + 1.35)
  }
  for (const [f, deck] of decks.entries()) {
    if (!deck.bridge) continue
    for (let x = -25; x <= -7; x += 0.25) assert.ok(walkable({ x, z: 1, floor: f }))
  }
})

test('顶层两处扶梯井贯通反射面与铺装，楼层切换在同一时刻也会翻转踏步', () => {
  const check = (surface: T.BufferGeometry) => {
    const mesh = new T.Mesh(surface, new T.MeshBasicMaterial({ side: T.DoubleSide }))
    mesh.rotation.x = -Math.PI * 0.5
    mesh.updateMatrixWorld()
    const hits = (x: number, z: number) =>
      new T.Raycaster(new T.Vector3(x, 1.6, z), new T.Vector3(0, -1, 0)).intersectObject(mesh).length
    for (const west of [true, false]) {
      const { left, right, front, back } = aperture(west)
      for (const x of [left + 0.1, (left + right) * 0.5, right - 0.1])
        for (const z of [back + 0.1, (back + front) * 0.5, front - 0.1]) {
          assert.equal(hits(x, z), 0)
          assert.ok(!walkable({ x, z, floor: 5 }, 0))
        }
      // The whole lightwell is open now. The landing in front of it remains solid.
      const approach = transports.find((t) => t.key === (west ? 'escalatorWest' : 'escalator'))!
      assert.ok(hits(approach.x, approach.z) > 0)
    }
    assert.ok(hits(0, 0) > 0)
    mesh.geometry.dispose()
    mesh.material.dispose()
  }
  check(paving(5, 124))
  check(paving(5))
  const treads = new Treads()
  const m = new T.Matrix4()
  const y = (i: number) => {
    const mesh = treads.group.children[i] as T.InstancedMesh
    mesh.getMatrixAt(Math.floor(mesh.count / 4) * 2, m)
    return m.elements[13]
  }
  treads.update(4, 2)
  for (let i = 0; i < 4; i++) assert.ok(y(i) > 2)
  treads.update(5, 2)
  const y0 = [0, 1, 2, 3].map(y)
  for (let i = 0; i < 4; i++) assert.ok(y0[i] < -2)
  treads.update(5, 2.014)
  for (let i = 0; i < 4; i++) assert.ok(i % 2 ? y(i) < y0[i] : y(i) > y0[i])
  treads.update(4, 2.014)
  for (let i = 0; i < 4; i++) assert.ok(y(i) > 2)
  treads.dispose()
})

test('扶梯上、下行视点与梯级坡长一致，并分处两列', () => {
  for (const portal of transports.filter((t) => t.kind === 'escalator')) {
    const p = { ...portal, floor: 2 }
    const west = portal.key === 'escalatorWest'
    const { run } = dimensions(west)
    for (let j = 0; j <= 100; j++) {
      const t = j / 100,
        up = escalatorPose(p, true, t),
        down = escalatorPose(p, false, 1 - t)
      near(up.y, down.y)
      near(up.y, 1.69 + rise * t)
      near(west ? up.z : up.x, west ? down.z : down.x)
      near(Math.abs(west ? up.x - down.x : up.z - down.z), 2.31)
    }
    const a = escalatorPose(p, true, 0),
      b = escalatorPose(p, true, 1)
    near(Math.hypot(a.x - b.x, a.z - b.z), run)
  }
})

test('坐垫、枝干和花叶的远景网格保留有效法线和纹理坐标', () => {
  for (const build of [
    (far: boolean) => cushion(true, far),
    (far: boolean) => cushion(false, far),
    branch,
    bloom,
    (far: boolean) => shrub(true, far),
    (far: boolean) => shrub(false, far),
  ]) {
    const high = build(false),
      low = build(true)
    assert.ok(high.index!.count > low.index!.count)
    for (const g of [high, low]) {
      for (const name of ['position', 'normal', 'uv']) {
        const a = g.getAttribute(name)
        assert.equal(a.count, g.getAttribute('position').count)
        assert.ok(a.array.every(Number.isFinite))
      }
      g.computeBoundingSphere()
      assert.ok(g.boundingSphere!.radius > 0)
      g.dispose()
    }
  }
})

test('倒影切换只降低副视图细节，离开楼层时每张共享贴图只释放一次', () => {
  const b = new Build()
  b.form('round', 0, 0, 0, 1, 1, 1, '#ffcb85')
  const group = b.finish()
  const instances = group.children[0] as T.InstancedMesh
  const details = new BatchDetail()
  details.load(group)
  details.update(new T.Vector3())
  const nearGeo = instances.geometry
  details.reflection(true)
  const farGeo = instances.geometry
  assert.notEqual(farGeo, nearGeo)
  details.reflection(false)
  assert.equal(instances.geometry, nearGeo)
  details.update(new T.Vector3(33, 0, 0))
  details.reflection(true)
  details.reflection(false)
  assert.equal(instances.geometry, farGeo)
  let released = 0
  const map = new T.Texture()
  map.addEventListener('dispose', () => released++)
  for (let i = 0; i < 2; i++)
    group.add(new T.Mesh(new T.BoxGeometry(), new T.MeshLambertMaterial({ map, aoMap: map })))
  disposeTree(group)
  assert.equal(released, 1)
})

test('仅在视线穿过中岛实心部分时省去被挡住的角色', () => {
  for (const [floor, deck] of decks.entries()) {
    const screens = displayScreens(floor)
    const kiosks = deck.blocks.filter((b) => b.type === 'kiosk' || b.type === 'gallery')
    assert.equal(screens.length, kiosks.length)
    for (const [i, stall] of kiosks.entries()) {
      const at = (x: number, z: number, y = 1.66) => ({ ...transform(stall, stall.face, x, z), y })
      const box = [screens[i]]
      const a = stall.w * 0.5,
        b = stall.d * 0.5
      assert.ok(screened(box, at(-a - 2, 0), at(a + 2, 0)))
      assert.ok(screened(box, at(0, b + 2), at(0, -b - 2)))
      assert.ok(screened(box, at(-a - 1, -b - 1), at(a + 1, b + 1)))
      assert.ok(!screened(box, at(-a - 2, b - 0.17), at(a + 2, b - 0.17)))
      assert.ok(!screened(box, at(-a - 2, 0, 4.12), at(a + 2, 0)))
      assert.ok(!screened(box, at(-a - 3, 0), at(-a - 1, 0)))
      assert.ok(!screened(box, at(a + 0.7, -b - 1), at(a + 0.7, b + 1)))
    }
  }
})
