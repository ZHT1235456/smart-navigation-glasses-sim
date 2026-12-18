import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { decks } from '../src/core/layout'
import { transports } from '../src/core/mall'
import { walkable } from '../src/core/geometry'
import { Build, disposeTree } from '../src/scene/build'
import { paving } from '../src/scene/architecture'
import { bridgeAperture } from '../src/scene/balustrade'
import { crossing, galleryDeck, lowerCourt, upperArcade } from '../src/scene/galleries'
import { lightCenter, birdCount, foldedBirds } from '../src/scene/lightfall'
import { lowerSlab, lowerWell, lanterns } from '../src/scene/lowerHall'
import { dimensions, escalatorPose, aperture, rise, returnFlight, Treads } from '../src/scene/ride'
import { waterFooting } from '../src/scene/transit'
import { bloom, shrub } from '../src/scene/foliage'
import { fountain } from '../src/scene/water'
import type { Finishes } from '../src/scene/finishes'

function horizontalRays(floor: number, width: number) {
  const mat = new T.MeshBasicMaterial({ side: T.DoubleSide })
  const mesh = new T.Mesh(paving(floor, width), mat)
  mesh.rotation.x = -Math.PI / 2
  mesh.updateMatrixWorld()
  const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, -1, 0))
  return {
    stone: (x: number, z: number) => {
      ray.ray.origin.set(x, 2, z)
      return ray.intersectObject(mesh).length > 0
    },
    close: () => {
      mesh.geometry.dispose()
      mat.dispose()
    },
  }
}

test('各层石材与反射面的开口一致，玻璃的观察区两侧保留承重边', () => {
  const { left, right, back, front } = bridgeAperture
  for (const [f, deck] of decks.entries()) {
    const slab = horizontalRays(f, 126)
    const mirror = horizontalRays(f, 124)
    for (const west of [true, false]) {
      const c = lowerCourt(west)
      for (let i = -8; i <= 8; i++)
        for (let j = -8; j <= 8; j++) {
          const x = c.x + (c.rx * i) / 9,
            z = c.z + (c.rz * j) / 9
          const stone = slab.stone(x, z)
          assert.equal(stone, mirror.stone(x, z), 'Mirror edge ' + [f, x, z])
          if (f < 2) assert.ok(stone)
          if (f >= 2 && i * i + j * j <= 64 && (!west || !deck.bridge || z < -1.08 || z > 3.08))
            assert(!stone)
        }
    }
    if (deck.bridge) {
      for (let x = left + 0.1; x < right; x += 0.2) {
        assert(!slab.stone(x, 1))
        assert(slab.stone(x, back - 0.15))
        assert(slab.stone(x, front + 0.15))
        assert(walkable({ floor: f, x, z: 1 }))
      }
      assert(slab.stone(left - 0.22, 1) && slab.stone(right + 0.22, 1))
    }
    slab.close()
    mirror.close()
  }
})

test('两处椭圆回廊各一圈 96 个接点，店面下沿均落在楼板上', () => {
  const map = new T.Texture()
  for (const west of [true, false]) {
    const { x, z, rx, rz } = lowerCourt(west)
    const shop = upperArcade(1, west, map)
    shop.scale.set(rx + 3.968, 1, rz + 3.968)
    shop.position.set(x, 2.24, z)
    shop.updateMatrixWorld()
    const deck = galleryDeck(x, z, rx, rz, 0)
    deck.updateMatrixWorld()
    const p = shop.geometry.getAttribute('position')
    const pt = new T.Vector3()
    for (let i = 0; i < 96; i++) {
      pt.fromBufferAttribute(p, i).applyMatrix4(shop.matrixWorld)
      const ray = new T.Raycaster(pt, new T.Vector3(0, -1, 0))
      assert(ray.intersectObject(deck).length > 0)
    }
    for (const mesh of [shop, deck]) {
      mesh.geometry.dispose()
      mesh.material.dispose()
    }
  }
  map.dispose()
})

test('一楼水景的实际铜环网格低于玻璃桥的钢梁，水面和水花随楼层一起平移', () => {
  const scene = new Build(29)
  fountain(scene, { reflections: {} } as Finishes, { value: 1 })
  const group = scene.finish()
  group.position.y = -rise
  group.updateMatrixWorld()
  const m = new T.Matrix4(),
    v = new T.Vector3()
  let peak = -Infinity,
    rings = 0
  group.traverse((obj) => {
    if (!(obj instanceof T.InstancedMesh) || obj.userData.shape !== 'ring') return
    const vertices = obj.geometry.getAttribute('position')
    for (let i = 0; i < obj.count; i++) {
      obj.getMatrixAt(i, m)
      rings++
      for (let j = 0; j < vertices.count; j++) {
        v.fromBufferAttribute(vertices, j).applyMatrix4(m).applyMatrix4(obj.matrixWorld)
        peak = Math.max(peak, v.y)
      }
    }
  })
  assert.ok(rings >= 8)
  assert(peak < -0.365, 'Bridge clearance ' + peak)
  assert(peak > -2)
  const suspended = group.children.filter(
    (obj) => obj instanceof T.Mesh && obj.material instanceof T.ShaderMaterial,
  )
  assert.equal(suspended.length, 3)
  assert(suspended.every((obj) => obj.matrixWorld.elements[13] === -rise))
  const surface = group.getObjectByName('West water')!
  assert.equal(surface.matrixWorld.elements[13], -rise)
  disposeTree(group)
})

test('顶层回程梯段在连桥前收平，落脚平台不与桥南侧的栏杆相交', () => {
  const { left, right, front } = aperture(true)
  const flight = returnFlight(true)
  assert(-flight.foot > 0 && -flight.foot < 1.5)
  assert(front + 0.1 < 2.95)
  assert(left > bridgeAperture.left && right < bridgeAperture.right)
  assert(Math.atan2(rise, flight.length) < 0.62)
})

test('远处顾客沿连桥绕行，经过桥头转角和闭环接缝时不断步', () => {
  let checked = 0
  for (const f of [0, 1, 2, 3, 4, 5])
    for (const tier of [-1, 0, 1])
      for (const lane of [-1, 1]) {
        const route = crossing(f, tier, lane)
        if (!route) continue
        checked++
        const start = route.pose(0),
          last = route.pose(route.length)
        assert(Math.hypot(start.x - last.x, start.z - last.z) < 1e-5)
        let onBridge = 0
        for (let m = -0.02; m < route.length; m += 0.068) {
          const p = route.pose(m),
            next = route.pose(m + 0.068)
          const speed = Math.hypot(p.x - next.x, p.z - next.z)
          const note = f + ' ' + tier + ' ' + lane + ' ' + JSON.stringify(p)
          assert(speed > 0.064 && speed < 0.071, note)
          assert(Math.sin(p.angle) * (next.x - p.x) + Math.cos(p.angle) * (next.z - p.z) > 0.058, note)
          if (p.x < -25.5 || p.x > -6.5 || p.z < -0.8 || p.z > 3) continue
          onBridge++
          if (tier === 0) assert(Math.abs(p.x + 13) > 2.86, note)
          if (tier < 0 && f === 5) assert(p.z > 1.8 && p.z < 2.62, note)
        }
        assert(onBridge > 100)
      }
  assert.equal(checked, 7)
})

test('地下门厅吊顶仅在两组扶梯上方开口，乘客上行和下行途中都有足够净空', () => {
  for (const portal of transports.filter((p) => p.kind === 'escalator')) {
    const west = portal.key === 'escalatorWest'
    const well = lowerWell(west)
    const slab = new T.Mesh(lowerSlab(west), new T.MeshBasicMaterial({ side: T.DoubleSide }))
    slab.position.y = 5.014
    slab.updateMatrixWorld()
    const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, 1, 0))
    const roof = (x: number, z: number) => {
      ray.ray.origin.set(x, 0, z)
      return ray.intersectObject(slab).length > 0
    }
    assert(roof(west ? -20.32 : 17, west ? 0.36 : 5.1))
    for (const s of [-1, 1]) {
      assert(roof(well.x + s * (well.w / 2 + 0.12), well.z))
      assert(roof(well.x, well.z + s * (well.d / 2 + 0.12)))
    }
    for (const up of [true, false]) {
      const p = { ...portal, floor: up ? 1 : 0 }
      for (let j = 0; j <= 180; j++) {
        const q = escalatorPose(p, up, j / 180)
        const solid = roof(q.x, q.z)
        const note = portal.key + ' ' + up + ' ' + j
        if (solid) assert(slab.position.y - (q.y - 1.69) > 2.42, note)
        if (q.y > 3.44) assert(!solid, note)
        if (q.y < 2.15) assert(solid, note)
      }
    }
    slab.material.dispose()
    slab.geometry.dispose()
  }
})

test('地下层灯盘不伸入扶梯井，飞鸟的网格和吊线避开光柱、栏杆与扶梯', () => {
  for (const west of [true, false]) {
    const well = lowerWell(west)
    const lamps = lanterns(west)
    for (const [index, p] of lamps.entries()) {
      const dx = Math.max(Math.abs(p.x - well.x) - well.w / 2, 0)
      const dz = Math.max(Math.abs(p.z - well.z) - well.d / 2, 0)
      assert(Math.hypot(dx, dz) > p.radius + 0.1)
      for (const other of lamps.slice(0, index))
        assert(Math.hypot(p.x - other.x, p.z - other.z) > p.radius + other.radius)
    }
  }
  const b = new Build()
  const birds = foldedBirds(b)
  b.group.add(birds)
  const group = b.finish()
  const positions = birds.geometry.getAttribute('position')
  const well = lowerWell(true)
  const wires = group.children.filter((o): o is T.InstancedMesh => o instanceof T.InstancedMesh)
  assert.equal(
    wires.reduce((a, m) => a + m.count, 0),
    birdCount,
  )
  for (const mesh of wires)
    for (let i = 0; i < mesh.count; i++) {
      const m = new T.Matrix4()
      mesh.getMatrixAt(i, m)
      const top = new T.Vector3(0, 0.5, 0).applyMatrix4(m)
      assert(top.y >= 5.014 && top.y < 5.12)
      assert(top.x < well.x - well.w / 2 - 0.15)
    }
  for (let i = 0; i < positions.count; i++) {
    const p = new T.Vector3().fromBufferAttribute(positions, i)
    assert(p.y > 1.37 && p.y < 4.72)
    assert(!walkable({ x: p.x, z: p.z, floor: 0 }, 0))
    assert(p.x < well.x - well.w / 2 - 0.08)
    assert(Math.hypot(p.x - lightCenter.x, p.z - lightCenter.z) > 1.62)
  }
  disposeTree(group)
})

test('临水花池位于水池内，绿植避开扶梯底板，石材不伸入运行中的两条梯带', (ctx) => {
  // Use the production instance transforms without requiring a browser to paint the leaf texture.
  const b = new Build()
  const { start, run } = dimensions(true)
  const meshes = { leaf: shrub(), bloom: bloom() }
  const fixtures: T.Box3[] = []
  let leafClearance = Infinity
  b.form = (kind, x, y, z, w, h, d, _color, _finish, angle = 0) => {
    const m = new T.Matrix4()
      .makeRotationY(angle)
      .scale(new T.Vector3(w, h, d))
      .setPosition(x, y, z)
    let box = new T.Box3(new T.Vector3(-0.5, -0.5, -0.5), new T.Vector3(0.5, 0.5, 0.5)).applyMatrix4(m)
    if (kind === 'leaf' || kind === 'bloom') {
      const vertices = meshes[kind].getAttribute('position')
      const v = new T.Vector3()
      box = new T.Box3()
      for (let i = 0; i < vertices.count; i++) {
        v.fromBufferAttribute(vertices, i).applyMatrix4(m)
        box.expandByPoint(v)
        const soffit = ((start - v.x) * rise) / run - 1.027 - 0.0235 * Math.hypot(1, rise / run)
        leafClearance = Math.min(leafClearance, soffit - v.y)
      }
    }
    fixtures.push(box)
    // Rotate the west flight's local coordinates into the oval basin.
    for (const u of [box.min.x, box.max.x])
      for (const v of [box.min.z, box.max.z]) assert(Math.hypot((3 + v) / 10.11, u / 7.94) < 1)
  }
  waterFooting(b)
  for (const mesh of Object.values(meshes)) mesh.dispose()
  assert(fixtures.length > 0)
  assert(Number.isFinite(leafClearance) && leafClearance > 0.02, 'plant clearance ' + leafClearance)
  const steps = new Treads()
  const lanes = steps.group.children.filter(
    (o): o is T.InstancedMesh => o instanceof T.InstancedMesh && o.position.x === -13,
  )
  assert.equal(lanes.length, 2)
  const unit = new T.Box3(new T.Vector3(-0.5, -0.5, -0.5), new T.Vector3(0.5, 0.5, 0.5))
  const step = new T.Box3()
  const m = new T.Matrix4()
  let clearance = Infinity
  for (let frame = 0; frame < 600; frame++) {
    steps.update(1, frame / 60)
    for (const belt of lanes)
      for (let i = 0; i < belt.count; i++) {
        belt.getMatrixAt(i, m)
        step.copy(unit).applyMatrix4(m)
        for (const f of fixtures) {
          if (step.min.x > f.max.x || step.max.x < f.min.x || step.min.z > f.max.z || step.max.z < f.min.z)
            continue
          clearance = Math.min(clearance, step.min.y - f.max.y)
        }
      }
  }
  steps.dispose()
  assert(Number.isFinite(clearance) && clearance > 0.08, 'tread clearance ' + clearance)
  ctx.diagnostic(
    '花池上方梯级最小净距 ' + clearance.toFixed(3) + ' 米，枝叶上方净距 ' + leafClearance.toFixed(3) + ' 米',
  )
})

test('同层水面只在主画面读取地面反射，关闭反射与嵌套渲染都释放采样绑定', () => {
  const texture = new T.Texture()
  const projection = new T.Matrix4()
  const mirror = new T.Mesh(
    new T.PlaneGeometry(),
    new T.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: texture },
        textureMatrix: { value: projection },
      },
    }),
  )
  mirror.renderOrder = -5
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera()
  const b = new Build(29)
  fountain(b, { reflections: {} } as Finishes, { value: 0 }, false, mirror)
  const group = b.finish()
  const surface = group.getObjectByName('West water')
  assert(surface instanceof T.Mesh && surface.material instanceof T.ShaderMaterial)
  assert(surface.renderOrder > mirror.renderOrder && surface.renderOrder < 0)
  assert(surface.material.depthWrite)
  const uniforms = surface.material.uniforms
  assert.equal(uniforms.floorProjection.value, projection)
  for (const [visible, offscreen] of [
    [true, false],
    [true, true],
    [true, false],
    [false, false],
    [true, false],
  ]) {
    mirror.visible = visible
    const renderer = { getRenderTarget: () => (offscreen ? {} : null) } as T.WebGLRenderer
    surface.onBeforeRender(renderer, scene, camera, surface.geometry, surface.material, group)
    assert.equal(uniforms.floorView.value, visible && !offscreen ? texture : null)
    assert.equal(uniforms.planar.value, Number(visible && !offscreen))
  }
  disposeTree(group)
  texture.dispose()
  mirror.geometry.dispose()
  mirror.material.dispose()
})
