import test from 'node:test'
import assert from 'node:assert/strict'
import { Group, Quaternion, Vector3 } from 'three'
import { Simulator } from '../src/core/simulator'
import { byId } from '../src/core/mall'
import { disposeTree } from '../src/scene/build'
import { GuideHand } from '../src/scene/guideHands'

// Exercise the normal pause controller and the rotation chain without a
// browser. check-signals.mjs additionally measures the actual fingertip meshes.
for (const hz of [15, 24, 30, 60, 120]) {
  test(`每秒 ${hz} 帧下从正后方左右轻移，等候手势保持同侧，手腕不翻转`, () => {
    for (const side of [-1, 1]) {
      const s = new Simulator('personal', { floor: 1, x: 0, z: 19.3 })
      assert.ok(s.navigate(byId.get('1-s10')!))
      const b = s.escort
      b.active = true
      b.pose = { ...s.truth, z: s.truth.z - 2 }
      b.role = 'lead'
      b.travel = 2
      b.yaw = 0
      const upper = new Group(),
        fore = new Group(),
        wrist = new Group(),
        wing = new Group()
      upper.add(fore)
      fore.add(wrist)
      const hand = new GuideHand(wrist, side, 'falcon')
      const dt = 1 / hz,
        current = new Quaternion(),
        last = new Quaternion()
      const axis = (x: number, y: number, z: number) => new Vector3(x, y, z).applyQuaternion(current)
      try {
        for (let i = 0; i <= Math.ceil(4.5 * hz); i++) {
          const t = i * dt
          // Cross the rear bearing seam several times after the initial cue.
          s.truth.x = -side * 0.07 * Math.cos(t * 5)
          b.step(s, dt, dt)
          assert.equal(b.role, 'wait')
          assert.equal(b.handSide, side)
          hand.update(b, upper, fore, wing, 0, 0, 0, dt, 1)
          wrist.getWorldQuaternion(current)
          if (i) assert.ok(last.angleTo(current) < 10 * dt, '手部旋转突跳')
          last.copy(current)
          assert.equal(wrist.rotation.y, 0)
          assert.ok(Math.abs(fore.rotation.y) < 0.3)
          if (t >= 1 && t <= 2.8) {
            assert.ok(axis(0, -1, 0).y > 0.95, '手指应朝上')
            assert.ok(-side * axis(0, 0, 1).x > 0.95, '拇指应向内')
            assert.ok(axis(-side, 0, 0).z > 0.95, '手背应朝向跟随者')
          }
          if (t >= 4.4) assert.ok(axis(0, -1, 0).y < -0.93, '等候结束应放下手')
        }
      } finally {
        disposeTree(upper)
      }
    }
  })
}
