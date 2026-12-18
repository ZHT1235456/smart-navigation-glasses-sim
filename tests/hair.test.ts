import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Matrix4, SkinnedMesh, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { HairMotion, prepareHair } from '../src/scene/hair'
import { COSTUMES, Person } from '../src/scene/person'

async function model(id: number) {
  const bytes = await readFile('public/people/shopper' + id + '.glb')
  return (await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '')).scene
}

test('发束方向由共用模型生成一次，单独保留头皮、发根与发梢的权重', async (t) => {
  let total = 0
  const dir = new Vector3()
  for (let id = 0; id < COSTUMES; id++) {
    const scene = await model(id)
    const prefix = 'P' + id + '_'
    const actor = new Person(scene, id, id, 219, 1, 1)
    for (const lod of ['Near', 'Far']) {
      const part = actor.root.getObjectByName(prefix + lod)
      assert.ok(part instanceof SkinnedMesh)
      const geo = part.geometry
      const field = geo.getAttribute('hairDirection')
      assert.ok(field.normalized && field.array instanceof Int8Array)
      prepareHair(geo)
      assert.equal(geo.getAttribute('hairDirection'), field)
      const uv = geo.getAttribute('uv')
      const joints = geo.getAttribute('skinIndex')
      const weights = geo.getAttribute('skinWeight')
      const bones = part.skeleton.bones
      const head = part.skeleton.getBoneByName(prefix + 'Head')!
      const base = part.skeleton.getBoneByName(prefix + 'Tress')!
      const tip = part.skeleton.getBoneByName(prefix + 'TressTip')
      assert.equal(base.parent, head)
      if (tip) assert.equal(tip.parent, base)
      let roots = 0,
        ends = 0,
        count = 0
      for (let i = 0; i < field.count; i++) {
        const hair = Math.floor(uv.getX(i) * 16) === 1
        const length = dir.fromBufferAttribute(field, i).length()
        if (!hair) {
          assert.equal(length, 0)
          continue
        }
        assert.ok(length > 0.992 && length < 1.008)
        const density = uv.getY(i)
        assert.ok(density >= -0.0001 && density <= 2.011)
        count++
        let sum = 0
        for (let k = 0; k < 4; k++) {
          const w = weights.getComponent(i, k)
          assert.ok(w >= 0 && w <= 1.0001)
          if (!w) continue
          const b = bones[joints.getComponent(i, k)]
          assert.ok(b === head || b === base || (tip && b === tip))
          if (density > 1.001) {
            assert.equal(b, head)
            roots++
          }
          if (tip && b === tip && w > 0.19) ends++
          sum += w
        }
        assert.ok(Math.abs(sum - 1) < 0.0001)
      }
      assert.ok(roots > 10 && count > 150, id + '/' + lod + ': ' + roots + '/' + count)
      if (tip) assert.ok(ends > 3, id + '/' + lod + ' tips ' + ends)
      total += count
    }
    actor.dispose()
  }
  t.diagnostic('共检查 ' + total + ' 个发型顶点')
})

test('转身跨过正负 π 不甩发，停下时发梢迟于发束回落，变帧率下保持稳定', () => {
  const rate = (fps: number) => {
    const motion = new HairMotion(11, 0.1)
    const samples: number[] = []
    for (let j = 0; j <= fps * 4; j++) {
      const time = j / fps
      const direction = Math.PI - 0.3 + Math.min(time, 0.6)
      const heading = Math.atan2(Math.sin(direction), Math.cos(direction))
      motion.advance(time, heading, 0, 0, 0)
      assert.ok(motion.base.angle.length() < 0.075)
      if (j % (fps / 10) === 0) samples.push(motion.tip.angle.z)
    }
    assert.ok(motion.base.angle.length() < 1e-7 && motion.tip.angle.length() < 1e-6)
    return samples
  }
  const fine = rate(120)
  for (const fps of [30, 60]) {
    const other = rate(fps)
    for (let i = 0; i < fine.length; i++) assert.ok(Math.abs(other[i] - fine[i]) < 0.0001)
  }
  assert.ok(fine[7] > 0.012)
  const pony = new HairMotion(7, 0.12)
  const bob = new HairMotion(1, 0.12)
  let high = 0,
    low = 0
  for (let i = 0; i <= 240; i++) {
    for (const style of [pony, bob]) style.advance(i / 60, 0, (i * Math.PI) / 30, 1, 0)
    high = Math.max(high, pony.tip.angle.length())
    low = Math.max(low, bob.tip.angle.length())
  }
  assert.ok(high > low * 1.7 && high < 0.18)
  pony.advance(30, 1, 0, 0, 0)
  assert.equal(pony.tip.angle.lengthSq(), 0)
  pony.advance(29, 2, 0, 0, 0)
  assert.equal(pony.base.angle.lengthSq(), 0)
})

test('低头动作会影响发梢，切到远景后清除摆动，发根与短发保持固定', async () => {
  for (const id of [0, 1, 5, 7, 9, 11, 15]) {
    const actor = new Person(await model(id), id, id, 7913, 1, 1)
    const part = actor.root.getObjectByName('P' + id + '_Near')
    assert.ok(part instanceof SkinnedMesh)
    const base = part.skeleton.getBoneByName('P' + id + '_Tress')!
    const tip = part.skeleton.getBoneByName('P' + id + '_TressTip')
    for (let j = 0; j < 120; j++) actor.animate(2, j / 60, j / 60, 1, 0.6)
    const before = base.rotation.x
    actor.social(119 / 60, 0, 1, 0, 0, true)
    if (id === 0) assert.equal(base.quaternion.w, 1)
    else {
      assert.ok(tip && tip.quaternion.w < 1)
      assert.ok(base.rotation.x < before - 0.05)
    }
    actor.animate(13, 2, 0, 0, 0)
    assert.equal(base.quaternion.w, 1)
    if (tip) assert.equal(tip.quaternion.w, 1)
    actor.dispose()
  }
})

test('高马尾抬头、转身、看手机时，发梢避开背包主体并保持连续', async (t) => {
  const scene = await model(11)
  const actor = new Person(scene, 11, 11, 7913, 1, 1)
  const part = actor.root.getObjectByName('P11_Near')
  assert.ok(part instanceof SkinnedMesh)
  const spine = part.skeleton.getBoneByName('P11_Spine')!
  const base = part.skeleton.getBoneByName('P11_Tress')!
  const p = part.geometry.getAttribute('position'),
    uv = part.geometry.getAttribute('uv')
  const tail: number[] = []
  for (let i = 0; i < p.count; i++) {
    if (Math.floor(uv.getX(i) * 16) === 1 && p.getY(i) < 1.485 && p.getZ(i) < -0.07 && uv.getY(i) > 0.47)
      tail.push(i)
  }
  assert.ok(tail.length > 300)
  const point = new Vector3(),
    inverse = new Matrix4()
  let previous = 0,
    checks = 0,
    maxChange = 0
  for (let j = 0; j <= 16 * 60; j++) {
    const time = j / 60,
      phone = Math.max(0, Math.sin(time * 1.211)) ** 2
    actor.animate(2, time, time * 0.91, 0.91, 0.98 * Math.sin(time * 2.23), undefined, Math.sin(1.14 * time))
    actor.social(time, 0, phone, 0.23, 1 - phone, true, 0.31 * Math.sin(1.15 * time))
    if (j > 0) maxChange = Math.max(maxChange, Math.abs(base.rotation.x - previous))
    previous = base.rotation.x
    if (j % 6 !== 0) continue
    actor.root.updateMatrixWorld(true)
    part.skeleton.update()
    inverse.copy(spine.matrixWorld).invert()
    for (const i of tail) {
      point.fromBufferAttribute(p, i)
      part.applyBoneTransform(i, point)
      point.applyMatrix4(part.matrixWorld).applyMatrix4(inverse)
      point.y += 1.05
      checks++
      // Inscribed volume of the pack, independently of the motion solver.
      if (point.y < 1.2 || point.y > 1.443) continue
      const x = Math.abs(point.x) / 0.114,
        y = Math.max(0, (point.y - 1.353) / 0.089),
        z = (point.z + 0.145) / 0.078
      assert.ok(x ** 2.7 + y ** 2.1 + Math.abs(z) ** 2.5 >= 1, 'frame ' + j + ' vertex ' + i)
    }
  }
  assert.ok(maxChange < 0.045)
  t.diagnostic('检测 ' + checks + ' 次发梢位置，最大单帧俯仰变化 ' + maxChange.toFixed(4) + ' rad')
  actor.dispose()
})

test('反射面可复用远景人物，主镜头的发型、表情和可见性保持不变', async () => {
  const actor = new Person(await model(11), 11, 3, 7913, 1, 1)
  const close = actor.root.getObjectByName('P11_Near') as SkinnedMesh
  const far = actor.root.getObjectByName('P11_Far') as SkinnedMesh
  for (const d of [4, 24, 2]) {
    actor.animate(d, 1.7, 1.23, 0.94, 0.3, 0.82, 0.76)
    const head = close.skeleton.getBoneByName('P11_Head')!
    const tail = close.skeleton.getBoneByName('P11_TressTip')!
    const turn = head.quaternion.clone(),
      bend = tail.quaternion.clone()
    assert.equal(close.visible, d < 9)
    actor.reflection(true)
    assert.ok(!close.visible && far.visible)
    actor.reflection(false)
    assert.equal(close.visible, d < 9)
    assert.equal(far.visible, d > 9)
    assert.ok(head.quaternion.equals(turn) && tail.quaternion.equals(bend))
  }
  actor.dispose()
})
