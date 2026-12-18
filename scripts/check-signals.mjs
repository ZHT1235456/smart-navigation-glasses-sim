// Run alongside the stride tests in the same local Three.js scene. All
// measurements come from simulated routes, not the portrait poses.
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
export async function checkSignals(page) {
  const results = await page.evaluate(async () => {
    const { GuideBody } = await import('/src/scene/guideBody.ts')
    const { Simulator } = await import('/src/core/simulator.ts')
    const { stepInput, enRoute } = await import('/scripts/step-input.ts')
    const { catalogue, wrap } = await import('/src/core/mall.ts')
    const rows = []
    const hz = 30,
      dt = 1 / hz
    const degree = 180 / Math.PI
    const rounded = (x) => +x.toFixed(4)
    for (const suit of ['falcon', 'manta', 'alloy']) {
      const water = suit === 'manta'
      const s = new Simulator(water ? 'aquarium' : 'demo')
      const b = s.escort
      b.enable(s, true)
      b.suit = suit
      const g = new GuideBody(suit)
      const sample = g.group.position.clone()
      // Remove world heading, keep pelvis, shoulder and finger motion.
      function local(node, y = 0) {
        const p = sample.set(0, y, 0).applyMatrix4(node.matrixWorld)
        return g.group.worldToLocal(p).multiplyScalar(g.group.scale.y).clone()
      }
      let palmUp = 0,
        indexLength = 0,
        waveSpan = 0,
        palmForward = 0,
        backFacing = 0,
        pausing = 0
      let point = 0,
        across = 0,
        announcing = 0,
        stops = 0,
        still = 0,
        actual = 0,
        raised = 0
      let speed = 0,
        frames = 0,
        showing = 0
      // Sample wing and helmet vertices against a 72 mm forearm capsule,
      // in the rotating forearm frame. This is a clearance check for the
      // five hand signals, not a full mesh-to-mesh collision detector.
      const x = sample.clone(),
        inverse = g.group.matrix.clone(),
        matrix = inverse.clone()
      let clearance2 = Infinity
      function inspectArm(arm) {
        inverse.copy(arm.fore.matrixWorld).invert()
        for (const group of [arm.wing, g.head])
          for (const mesh of group.children) {
            if (!mesh.geometry || mesh.material.transparent) continue
            const pos = mesh.geometry.getAttribute('position')
            matrix.multiplyMatrices(inverse, mesh.matrixWorld)
            for (let v = 0; v < pos.count; v++) {
              x.fromBufferAttribute(pos, v).applyMatrix4(matrix)
              x.y += Math.max(0.02, Math.min(0.214, -x.y))
              clearance2 = Math.min(clearance2, x.lengthSq())
            }
          }
      }
      const last = []
      const wave = []
      const angles = []
      const tick = (moving = false) => {
        if (moving) stepInput(s, dt)
        else s.tick(dt)
        if (!b.pose) throw Error(suit + ' lost the guide')
        g.update(b, s.truth, dt)
        g.group.updateMatrixWorld(true)
        if (!g.group.visible) throw Error(suit + ' hidden guide')
        frames++
        for (const [i, arm] of g.arms.entries()) {
          const { glove, hand: wrist } = arm
          if (glove.wave + glove.come + glove.wait + glove.point + glove.show > 0.05) inspectArm(arm)
          const lead = glove.digits[0]
          const fingertip = local(lead.end, -0.02)
          const knuckle = local(lead.root)
          const ring = local(glove.digits[2].end, -0.02)
          const palm = local(wrist, -0.045)
          const joint = local(arm.upper)
          const forward = sample.set(-arm.side, 0, 0).transformDirection(wrist.matrixWorld)
          const facing = forward.clone().applyQuaternion(g.group.quaternion.clone().invert())
          const previous = last[i]
          if (previous) speed = Math.max(speed, previous.distanceTo(palm) * hz)
          last[i] = palm
          if (!Number.isFinite(fingertip.x + ring.y + palm.z)) throw Error('invalid joint')
          if (glove.wave > 0.9) {
            wave.push(fingertip.x)
            waveSpan = Math.max(waveSpan, fingertip.distanceTo(local(glove.digits[3].end, -0.016)))
            palmForward = Math.max(palmForward, facing.z)
          }
          if (glove.come > 0.72) angles.push(Math.abs(lead.middle.rotation.z))
          if (glove.wait > 0.92) {
            raised = Math.max(raised, fingertip.y - joint.y)
            backFacing = Math.max(backFacing, facing.z)
            pausing++
          }
          if (glove.point > 0.91 && b.turnSide !== 0) {
            if (arm.side !== -Math.sign(b.turn)) throw Error('arm and turn disagree')
            point = Math.max(point, arm.side * (fingertip.x - ring.x))
            across = Math.max(across, arm.side * fingertip.x)
            announcing++
          }
          if (glove.show > 0.9) {
            showing++
            palmUp = Math.max(palmUp, facing.y)
            indexLength = Math.max(indexLength, fingertip.distanceTo(knuckle))
          }
        }
      }
      for (let i = 0; i < 90; i++) tick()
      if (water) s.navigate(catalogue.get('6-ray'))
      else s.navigate(catalogue.get(suit === 'falcon' ? '1-s10' : '1-s11'))
      for (let i = 0; i < 90; i++) tick(true)
      const bearing = g.group.rotation.y
      for (let i = 0; i < 115; i++) {
        tick()
        if (b.role !== 'wait') throw Error('should be waiting')
        still = Math.max(still, Math.abs(wrap(bearing - g.group.rotation.y)))
        const front = sample
          .set(0, 0, 1)
          .transformDirection(g.head.matrixWorld)
          .applyQuaternion(g.group.quaternion.clone().invert())
        actual = Math.max(actual, Math.abs(Math.atan2(front.x, front.z)))
        if (g.body.standby.visible) stops++
      }
      for (let i = 0; i < 2500 && enRoute(s); i++) {
        tick(true)
        if (i < 75 && b.invite > 0.01) throw Error('immediate repeated check')
      }
      for (let i = 0; i < 108; i++) tick()
      if (!s.reached) throw Error('did not arrive')
      if (!angles.length || !wave.length) throw Error('missed a gesture')
      const range = (a) => Math.max(...a) - Math.min(...a)
      // Repeat one turn with a pedestrian approaching the signalling arm.
      // Compare the real index fingertip, with the opposite arm as control.
      const trial = new Simulator('personal').escort
      trial.pose = { x: 0, z: 0, floor: 1 }
      trial.yaw = 0
      trial.role = 'lead'
      trial.age = 5
      trial.turn = -Math.PI / 2
      trial.gesture = 1
      trial.pointAt = trial.turn
      trial.look = -1
      const eye = { x: 0, z: 2.5, floor: 1 }
      function indicate(x) {
        const guests = x === 0 ? [] : [{ pos: { x, z: 0, floor: 1 }, velocity: 0, yaw: 0 }]
        for (let j = 0; j < 36; j++) {
          trial.age += dt
          g.update(trial, eye, dt, guests)
          g.group.updateMatrixWorld(true)
        }
        if (!g.body.signal.visible || Math.abs(g.body.signal.rotation.z - trial.turn) > 0.01)
          throw Error('turn lost while yielding')
        const hand = g.arms.find((arm) => arm.side === 1).glove
        return rounded(local(hand.digits[0].end, -0.02).x)
      }
      const clearM = indicate(0.98),
        yieldM = indicate(-0.98),
        resumeM = indicate(0)
      // Exercise both hands independently through a complete lift,
      // hold and release. Test the transformed joints, not a mirrored
      // picture. The thumb is medial and the dorsum faces the follower.
      trial.role = 'wait'
      trial.turn = trial.gesture = 0
      const hands = []
      const prev = g.group.quaternion.clone(),
        current = prev.clone()
      const sampleHz = 60
      for (const side of [-1, 1]) {
        trial.handSide = side
        trial.look = -side * 1.5
        const arm = g.arms.find((a) => a.side === side)
        let minThumb = Infinity,
          minUp = Infinity,
          minBack = Infinity,
          maxRoll = 0,
          maxBend = 0,
          maxStep = 0,
          held = 0
        const advance = (strength) => {
          trial.age += 1 / sampleHz
          trial.halt = strength
          g.update(trial, eye, 1 / sampleHz)
          g.group.updateMatrixWorld(true)
        }
        for (let f = 0; f < 60; f++) advance(0)
        arm.hand.getWorldQuaternion(prev)
        for (let f = 0; f < 192; f++) {
          const t = f / sampleHz
          const u = Math.max(0, Math.min(1, t / 0.52, (2.47 - t) / 0.82))
          advance(u * u * (3 - 2 * u))
          arm.hand.getWorldQuaternion(current)
          maxStep = Math.max(maxStep, current.angleTo(prev) * degree)
          prev.copy(current)
          maxRoll = Math.max(maxRoll, Math.abs(arm.fore.rotation.y) * degree)
          maxBend = Math.max(maxBend, 2 * Math.acos(Math.min(1, Math.abs(arm.hand.quaternion.w))) * degree)
          if (Math.abs(arm.hand.rotation.y) > 1e-6) throw Error('axial twist at wrist')
          if (arm.glove.wait < 0.96) continue
          const middle = local(arm.glove.digits[1].end, -0.022)
          const thumb = local(arm.glove.thumb.end, -0.033)
          const inwards = side * (middle.x - thumb.x)
          const up = middle.sub(local(arm.hand)).normalize()
          const palm = sample
            .set(-side, 0, 0)
            .transformDirection(arm.hand.matrixWorld)
            .applyQuaternion(g.group.quaternion.clone().invert())
          minUp = Math.min(minUp, up.y)
          minThumb = Math.min(minThumb, inwards)
          minBack = Math.min(minBack, palm.z)
          held++
        }
        hands.push({
          side: side < 0 ? 'right' : 'left',
          sampleHz,
          frames: 192,
          held,
          minInwardM: rounded(minThumb),
          minUpright: rounded(minUp),
          minBack: rounded(minBack),
          foreRollDeg: rounded(maxRoll),
          wristBendDeg: rounded(maxBend),
          maxStepDeg: rounded(maxStep),
        })
      }
      rows.push({
        suit,
        hands,
        clearM,
        yieldM,
        resumeM,
        hz,
        frames,
        goal: s.reached.id,
        armClearanceM: rounded((Math.sqrt(clearance2) - 0.072) * g.group.scale.y),
        waveTravelM: rounded(range(wave)),
        fingerSpanM: rounded(waveSpan),
        palmForward: rounded(palmForward),
        beckonFlexDeg: rounded(range(angles) * degree),
        waitFrames: stops,
        torsoTurnDeg: rounded(still * degree),
        headTurnDeg: rounded(actual * degree),
        waitPalmFrames: pausing,
        waitRiseM: rounded(raised),
        backFacing: rounded(backFacing),
        pointingFrames: announcing,
        reachM: rounded(across),
        indexLeadM: rounded(point),
        openHandFrames: showing,
        palmUp: rounded(palmUp),
        indexLengthM: rounded(indexLength),
        peakPalmMps: rounded(speed),
      })
      g.dispose()
    }
    return rows
  })
  for (const r of results) {
    console.log('Gestures', JSON.stringify(r))
    for (const h of r.hands) {
      const key = r.suit + ' ' + h.side
      assert.ok(
        h.held > 48 && h.minInwardM > 0.045 && h.minUpright > 0.97 && h.minBack > 0.94,
        key + ' raised orientation',
      )
      assert.ok(h.foreRollDeg < 18 && h.wristBendDeg < 15 && h.maxStepDeg < 14, key + ' wrist motion')
    }
    assert.ok(r.clearM > 0.86 && r.yieldM < 0.5 && Math.abs(r.resumeM - r.clearM) < 0.03, r.suit + ' passers')
    assert.ok(r.armClearanceM > 0.008, r.suit + ' wing or helmet obstructs an arm signal')
    assert.ok(r.waveTravelM > 0.12 && r.fingerSpanM > 0.08 && r.palmForward > 0.8, r.suit + ' wave')
    assert.ok(r.beckonFlexDeg > 35, r.suit + ' fingers')
    assert.ok(
      r.waitFrames === 115 && r.torsoTurnDeg < 0.05 && r.headTurnDeg > 70 && r.headTurnDeg < 90,
      r.suit + ' shoulder check',
    )
    assert.ok(r.waitPalmFrames > 45 && r.waitRiseM > 0.15 && r.backFacing > 0.9, r.suit + ' wait')
    assert.ok(r.pointingFrames > 10 && r.reachM > 0.8 && r.indexLeadM > 0.07, r.suit + ' point')
    assert.ok(r.openHandFrames > 45 && r.palmUp > 0.7 && r.indexLengthM > 0.07, r.suit + ' present')
    assert.ok(r.peakPalmMps < 5, r.suit + ' abrupt wrist movement')
  }
  writeFileSync('reports/gestures.json', JSON.stringify(results, null, 2) + '\n')
}
