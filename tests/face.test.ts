import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { SkinnedMesh, Vector3 } from 'three'
import { Person, COSTUMES } from '../src/scene/person'
import { blinkAt, focusOffset, restGaze, responseAt } from '../src/scene/expression'

test('眨眼节奏互不锁定，注视的方向、幅度与连续性有界', () => {
  for (let id = 0; id < COSTUMES; id++) {
    const bias = id / 8 - 1
    const period = 3.11 + 1.13 * (1 + bias)
    let previous = blinkAt(0, period, bias),
      closed = 0
    for (let i = 1; i < 30 * 240; i++) {
      const t = i / 240
      const blink = blinkAt(t, period, bias)
      const { x, y } = restGaze(t, bias)
      assert.ok(blink >= 0 && blink <= 1)
      assert.ok(Math.abs(x) <= 1 && Math.abs(y) <= 1)
      assert.ok(Math.abs(blink - previous) < 0.11)
      if (blink === 1 && previous < 1) closed++
      previous = blink
    }
    assert.ok(closed >= 4 && closed <= 12)
  }
  const samples = Array.from({ length: COSTUMES }, (_, i) =>
    Array.from({ length: 360 }, (_, j) => Number(blinkAt(j / 60, 4.2, i / 8 - 1) > 0.5)).join(''),
  )
  assert.equal(new Set(samples).size, COSTUMES)
  for (let turn = -3.14; turn < 3.15; turn += 0.01) {
    const gaze = focusOffset(turn, -turn)
    assert.ok(gaze.x * turn >= 0 && gaze.y * turn <= 0)
    assert.ok(Math.abs(gaze.x) <= 2.93 && Math.abs(gaze.y) <= 1.68)
  }
})

test('交谈时短暂移开视线，点头与重新注视前后姿势连续', () => {
  for (let id = 0; id < COSTUMES; id++) {
    const bias = id / 8 - 1
    let previous = responseAt(0, bias)
    let breaks = 0
    let contact = 0
    for (let frame = 1; frame <= 30 * 120; frame++) {
      const next = responseAt(frame / 120, bias)
      if (previous.away < 0.6 && next.away >= 0.6) breaks++
      if (next.away < 0.01) contact++
      for (const key of ['away', 'turn', 'nod', 'acknowledge'] as const) {
        assert.ok(Math.abs(next[key]) <= 1)
        assert.ok(Math.abs(next[key] - previous[key]) < 0.11)
      }
      previous = next
    }
    assert.ok(breaks >= 5 && breaks <= 10)
    assert.ok(contact > 30 * 120 * 0.72 && contact < 30 * 120 * 0.96)
  }
})

test('全部角色的眼睑与眼球经蒙皮后仍然贴合，闭眼时不留开口', async (t) => {
  const loader = new GLTFLoader()
  let checks = 0,
    maxSeam = 0,
    maxGap = 0
  for (let id = 0; id < COSTUMES; id++) {
    const bytes = await readFile('public/people/shopper' + id + '.glb')
    const { scene } = await loader.parseAsync(Uint8Array.from(bytes).buffer, '')
    const actor = new Person(scene, id, id, 7913, 1, 1)
    const near = actor.root.getObjectByName('P' + id + '_Near')
    assert.ok(near instanceof SkinnedMesh)
    const geometry = near.geometry
    const pos = geometry.getAttribute('position')
    const uv = geometry.getAttribute('uv')
    const skin: number[] = [],
      upper: number[] = [],
      lower: number[] = []
    for (let i = 0; i < pos.count; i++) {
      if (pos.getY(i) < 1.604 || pos.getY(i) > 1.672 || pos.getZ(i) < 0.082) continue
      const slot = Math.floor(uv.getX(i) * 16)
      if (slot === 0) skin.push(i)
      if (slot === 13 && uv.getY(i) === 0) upper.push(i)
      if (slot === 13 && uv.getY(i) === 1) lower.push(i)
    }
    assert.equal(upper.length, 50)
    assert.equal(lower.length, 46)
    const byX = (a: number, b: number) => pos.getX(a) - pos.getX(b)
    const top = upper.sort(byX).filter((_, i) => ![0, 24, 25, 49].includes(i))
    lower.sort(byX)
    const point = (i: number) => near.applyBoneTransform(i, new Vector3().fromBufferAttribute(pos, i))
    const seam = [...upper, ...lower].map((i) => {
      const k = skin.find(
        (k) =>
          Math.abs(pos.getX(i) - pos.getX(k)) +
            Math.abs(pos.getY(i) - pos.getY(k)) +
            Math.abs(pos.getZ(i) - pos.getZ(k)) <
          1e-6,
      )
      assert.notEqual(k, undefined, '眼睑与眼球边缘缺少对应顶点 ' + id + ' ' + i)
      return [i, k!]
    })
    for (let frame = 0; frame <= 16; frame++) {
      const amount = frame / 16
      actor.setExpression(amount, 1, -0.4, 0.62, 1, -0.55)
      actor.root.updateMatrixWorld(true)
      near.skeleton.update()
      for (const [i, k] of seam) {
        maxSeam = Math.max(maxSeam, point(i).distanceTo(point(k)) * 1000)
        checks++
      }
      for (let j = 0; j < lower.length; j++) {
        const gap = (point(top[j]).y - point(lower[j]).y) * 1000
        assert.ok(gap > -0.002 && gap < 12, '眼睑交叉或开度异常 ' + id + ' ' + gap)
        if (frame === 16) maxGap = Math.max(maxGap, Math.abs(gap))
      }
    }
    actor.dispose()
  }
  t.diagnostic(JSON.stringify({ checks, maxSeamMm: maxSeam, maxGapMm: maxGap }))
  assert.ok(maxSeam < 0.002 && maxGap < 0.002)
})
