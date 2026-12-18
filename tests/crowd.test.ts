import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { SkinnedMesh } from 'three'
import { COSTUMES } from '../src/scene/person'
import { walkable } from '../src/core/geometry'
import { dist, FLOORS } from '../src/core/mall'
import { Pedestrians, walkerCounts } from '../src/core/pedestrians'
import { Simulator } from '../src/core/simulator'
import { gait, SUPPORT, strideFor } from '../src/scene/gait'
import { casting } from '../src/scene/crowd'

test('每个发布模型均带有近远两套网格、完整骨骼和两组纹理坐标', async () => {
  const loader = new GLTFLoader()
  for (let id = 0; id < COSTUMES; id++) {
    const bytes = await readFile('public/people/shopper' + id + '.glb')
    const { scene } = await loader.parseAsync(Uint8Array.from(bytes).buffer, '')
    const count: number[] = []
    for (const lod of ['Near', 'Far']) {
      const prefix = 'P' + id + '_'
      const actor = scene.getObjectByName(prefix + lod)
      assert.ok(actor instanceof SkinnedMesh)
      const geo = actor.geometry
      const n = geo.getAttribute('position').count
      for (const key of ['normal', 'uv', 'uv1', 'color', 'skinIndex', 'skinWeight']) {
        assert.equal(geo.getAttribute(key).count, n)
      }
      const tip = [1, 5, 7, 9, 11, 15].includes(id)
      assert.equal(actor.skeleton.bones.length, tip ? 23 : 22)
      assert.equal(Boolean(actor.skeleton.getBoneByName(prefix + 'TressTip')), tip)
      for (const key of [
        'Head',
        'Hips',
        'Lid',
        'LowerLid',
        'Smile',
        'Brow',
        'Tress',
        'FootL',
        'FootR',
        'PalmL',
        'PalmR',
        'LoadL',
      ]) {
        assert.ok(actor.skeleton.getBoneByName(prefix + key))
      }
      count.push(n)
    }
    assert.ok(count[0] > count[1] * 3)
  }
})

test('六层人流在 45 秒内保持可行走、连续并相互避让', () => {
  for (const floor of FLOORS) {
    const crowd = new Pedestrians(floor)
    assert.equal(crowd.people.length, walkerCounts.lively)
    assert.ok(crowd.people.filter((a) => a.follows).length >= 20)
    assert.ok(crowd.people.some((a) => a.activity === 'browse'))
    assert.ok(crowd.people.some((a) => a.activity === 'chat'))
    assert.ok(crowd.people.some((a) => a.activity === 'phone'))
    const rested = crowd.people.filter((a) => a.chair)
    assert.ok(rested.length >= 11)
    assert.ok(rested.every((a) => a.settling === 1 && a.chair!.slot !== a.chair!.stop.visitor))
    const s = new Simulator('personal', { floor, x: 0, z: 20 })
    const start = crowd.people.map((a) => a.travel)
    for (let i = 0; i <= 450; i++) {
      const before = crowd.people.map((a) => a.pos)
      const dir = { x: Math.sin(i * 0.018), z: Math.cos(i * 0.018) }
      s.tick(0.05, dir)
      s.tick(0.05, dir)
      crowd.update(i * 0.1, s.truth)
      for (const [j, a] of crowd.people.entries()) {
        assert.ok(walkable(a.pos))
        assert.ok(Number.isFinite(a.yaw + a.turn + a.pace))
        assert.ok(dist(before[j], a.pos) < 0.18)
        for (let k = 0; k < j; k++) assert.ok(dist(a.pos, crowd.people[k].pos) > 0.54)
      }
    }
    assert.ok(rested.some((a) => a.activity !== 'sit' && a.travel > 2))
    crowd.people.forEach((a, i) => {
      if (!a.chair) assert.ok(a.travel - start[i] > 10, 'floor ' + floor + ' visitor ' + i)
    })
  }
})

test('不同步幅下的双腿逆运动学、着地脚与鞋底离地高度', () => {
  for (const style of [-1, 0, 1]) {
    for (const speed of [0.83, 1.2, 1.44]) {
      const stride = strideFor(speed, style < 0 ? 1.05 : 0.93, 63 + style * 63)
      assert.ok(stride >= 1.025 && stride <= 1.388)
      for (let i = 0; i < 500; i++) {
        const phase = i / 500
        const { height, right, left, sway, roll, yaw } = gait(phase, 1, stride, style)
        assert.ok(height > 0.85 && height < 0.96)
        assert.ok(Math.abs(gait(phase + 0.5, 1, stride, style).right.foot.z - left.foot.z) < 1e-8)
        assert.ok(Math.min(left.foot.clearance, right.foot.clearance) < 1e-9)
        for (const leg of [left, right]) {
          const side = leg === left ? 1 : -1
          const shin = leg.thigh + leg.knee
          const h = 0.42 * (Math.cos(leg.thigh) + Math.cos(shin))
          const dx = side * 0.094 * Math.cos(roll)
          const footX = sway + dx * Math.cos(yaw) + h * Math.sin(leg.lateral)
          const footY = height + side * 0.094 * Math.sin(roll) - h * Math.cos(leg.lateral)
          const footZ = -dx * Math.sin(yaw) - 0.42 * (Math.sin(leg.thigh) + Math.sin(shin))
          assert.ok(Math.abs(footX - leg.foot.x) < 1e-7)
          assert.ok(Math.abs(footY - leg.foot.y) < 1e-7)
          assert.ok(Math.abs(footZ - leg.foot.z) < 1e-7)
          assert.ok(leg.knee >= 0 && leg.knee < 1.54)
          const pitch = shin + leg.ankle
          const ground = footY - 0.097 * Math.cos(pitch) - leg.foot.pivot * Math.sin(pitch)
          assert.ok(Math.abs(ground - 0.005 - leg.foot.clearance) < 1e-8)
        }
        if (phase <= SUPPORT) {
          // Translated into world coordinates, the heel or toe must not skate.
          const f = right.foot
          const local = -0.097 * Math.sin(f.pitch) + f.pivot * Math.cos(f.pitch)
          const planted = phase * stride + f.z + Math.cos(f.angle) * local
          assert.ok(Math.abs(planted - (0.239 * stride + Math.cos(f.angle) * f.pivot)) < 1e-8)
        }
      }
      assert.deepEqual(gait(0, 1, stride, style), gait(1, 1, stride, style))
    }
  }
  const idle = gait(0, 0)
  assert.ok(idle.left.foot.z === 0 && idle.right.foot.z === 0)
  assert.equal(idle.left.thigh, idle.right.thigh)
  assert.equal(idle.left.ankle, idle.right.ankle)
})

test('外观分配可复现，同款角色在启程处错开，服饰分别搭配', () => {
  for (const floor of FLOORS) {
    const { people } = new Pedestrians(floor)
    const cast = casting(people, floor)
    assert.deepEqual(cast, casting(people, floor))
    assert.equal(new Set(cast.map((a) => a.id)).size, 16)
    assert.equal(new Set(cast.map((a) => a.id + '-' + a.outfit)).size, people.length)
    cast.forEach(({ id }, i) => {
      for (let j = 0; j < i; j++) if (cast[j].id === id) assert.ok(dist(people[i].pos, people[j].pos) > 6)
    })
  }
})
