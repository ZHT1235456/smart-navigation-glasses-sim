// Input driver for recording only. The application never imports this module.
// The scene receives ordinary mouse drags, movement keys and deliberate floor
// choices. No scene, memory, target or position is injected into the page.
import assert from 'node:assert/strict'
import { closestPortal, catalogue, heading, dist, wrap, level } from '../src/core/mall.ts'
import { plan, SPEED } from '../src/core/route.ts'
import { sightline } from '../src/scene/arrival.ts'
import { signHeight, signLocation } from '../src/vision/observe.ts'
export function filmInput({ page, shot, skip, width, height, fps }) {
  const press = (key) => page.keyboard.press(key)
  const saved = () =>
    page.evaluate(() => {
      window.dispatchEvent(new Event('blur'))
      const name = 'indoor-memory-navigation.eyewalk.v2.'
      return JSON.parse(sessionStorage.getItem(name + (sessionStorage.getItem(name + 'mode') || 'demo')))
    })
  const flat = 0.002
  let pitch = flat
  // Mouse deltas have the same scale as a visitor dragging on the canvas.
  // Use absolute targets for the drag to avoid cumulative pixel rounding.
  async function aim(yaw, tilt = flat, clip = false, label = '转头') {
    const s = await saved()
    const dx = Math.round(wrap(yaw - s.yaw) / 0.0035),
      dy = Math.round((pitch - tilt) / 0.0032)
    const length = Math.hypot(dx, dy)
    if (!length) return
    const x = Math.round(width / 2 - dx / 2),
      y = Math.round(height * 0.42 - dy / 2)
    await page.mouse.move(x, y)
    await page.mouse.down()
    try {
      if (clip && length >= 35) {
        await shot(label, 0.32 + length / 594, async (i, n) => {
          const t = (i + 1) / n,
            f = t * t * (3 - 2 * t)
          await page.mouse.move(x + Math.round(f * dx), y + Math.round(f * dy))
        })
      } else {
        await page.mouse.move(x + dx, y + dy)
        await skip(53)
      }
    } finally {
      await page.mouse.up()
    }
    pitch -= dy * 0.0032
    assert.ok(Math.abs(wrap((await saved()).yaw - yaw)) < 0.008, 'mouse drag missed the canvas')
  }
  async function forward(ms, record, label) {
    if (ms <= 0) return
    // Show normal walking speed in real time. Only long passages between
    // shots use Shift and an uncaptured clock. Key-up always ends the step.
    if (!record) await page.keyboard.down('Shift')
    await page.keyboard.down('w')
    try {
      if (record) await shot(label, ms / 1000)
      else await skip(ms)
    } finally {
      await page.keyboard.up('w')
      if (!record) await page.keyboard.up('Shift')
    }
  }
  async function travel({ lead = 0, end = 0, station = '', ride = '', look = true, manualTurn = true } = {}) {
    await skip(112)
    const start = await saved()
    const target = start.goal
    assert.ok(target, 'Choose a destination before walking')
    const place = catalogue.get(target.id)
    const path = plan(start.truth, target, start.settings.policy)
    let metres = 0
    for (let i = 1; i < path.length; i++) {
      if (path[i - 1].floor === path[i].floor) metres += dist(path[i - 1], path[i])
    }
    const walkSpeed = SPEED * 1.18
    const moveSpeed = SPEED * 2.31
    lead *= walkSpeed
    end *= walkSpeed
    let left = metres
    let showedRide = false
    for (let i = 1; i < path.length; i++) {
      let s = await saved()
      const next = path[i]
      if (s.truth.floor !== next.floor) {
        await skip(320)
        const portal = closestPortal(next)
        if (portal.kind === 'escalator') {
          const west = portal.key === 'escalatorWest'
          const lane = next.floor > s.truth.floor ? -1.155 : 1.155
          const edge = { x: next.x + (west ? lane : 0), z: next.z + (west ? 0 : lane) }
          await aim(heading(s.truth, edge))
          await forward((dist(s.truth, edge) * 1000) / moveSpeed, false)
          await aim(west ? Math.PI : -Math.PI / 2)
          await forward(1200 / moveSpeed, false)
        } else {
          await aim(-portal.face)
          if (station && !showedRide) await shot('抵达换层点', 1.3)
          await page
            .getByRole('button', { name: next.floor > s.truth.floor ? '呼叫上行直梯' : '呼叫下行直梯' })
            .click()
          for (let n = 0; n < 60 && !(await page.getByText('门已开 · 请走进直梯').count()); n++)
            await skip(160)
          await forward(3850 / moveSpeed, false)
          if (station && !showedRide) await shot(station, 1.96)
          await press(String(next.floor >= 6 ? next.floor - 5 : next.floor))
        }
        await skip(300)
        const status = page.locator('.ride-status')
        assert.ok(await status.count(), 'Missing transfer')
        if (ride && !showedRide) {
          assert.ok((await status.innerText()).includes(ride), 'wrong transfer')
          await shot(ride + '换层', 2.98)
        }
        for (let n = 0; n < 160 && (await status.count()); n++) await skip(290)
        assert.equal((await saved()).truth.floor, next.floor)
        if (ride && !showedRide) await shot('到达 ' + level(next.floor), 1.4)
        if (portal.kind === 'lift') {
          for (let n = 0; n < 40 && !(await page.getByText('已到站 · 请走出直梯').count()); n++)
            await skip(160)
          await aim(Math.PI - portal.face)
          await forward(3560 / moveSpeed, false)
        }
        showedRide = true
        continue
      }
      const length = dist(next, s.truth)
      if (length < 0.04) continue
      let d = length
      const showTurn = lead > 0.3 || left <= end + 0.11
      await aim(heading(s.truth, next), flat, showTurn, '看向通道')
      const first = Math.min(lead, d)
      const last = Math.min(d - first, Math.max(0, end - (left - d)))
      if (first > 0.22)
        await forward((Math.floor((first * fps) / walkSpeed) * 1000) / fps, true, '步行前往' + target.name)
      lead = Math.max(0, lead - length)
      s = await saved()
      d = dist(next, s.truth)
      if (d - last > 0.018) await forward(Math.round(((d - last) * 1000) / moveSpeed), false, '')
      if (last > 0.18) {
        const r = await saved()
        const n = Math.floor((dist(next, r.truth) * fps) / walkSpeed)
        if (n > 0) await forward((n * 1000) / fps, true, '走近' + target.name)
      }
      for (let n = 0; n < 9; n++) {
        const r = await saved()
        const error = dist(next, r.truth)
        if (error < 0.032) break
        await aim(heading(r.truth, next), flat)
        await forward(Math.round((error * 1000) / moveSpeed), false, '')
      }
      const actual = (await saved()).truth
      assert.ok(dist(actual, next) < 0.1, 'Walk blocked ' + JSON.stringify([actual, next]))
      left -= length
    }
    await skip(140)
    const state = await saved()
    assert.equal(state.goal, null, 'No arrival at ' + target.name)
    if (look && place) {
      let sight = sightline(place, state.yaw)
      if (!sight && place.room) {
        const sign = signLocation(place)
        sight = {
          yaw: heading(state.truth, sign),
          pitch: Math.atan2(signHeight(place) - 1.61, dist(state.truth, sign)),
        }
      }
      if (sight) await aim(sight.yaw, sight.pitch, manualTurn, '看向' + target.name)
    }
    return target
  }
  async function remembered(id) {
    for (let n = 0; n < 52; n++) {
      if ((await saved()).memory.some((m) => m.id === id)) return
      await skip(155)
    }
    throw Error('Missing physical visit ' + id)
  }
  return {
    travel,
    saved,
    remembered,
    aim,
    resetTilt: (tilt) => {
      pitch = tilt
    },
  }
}
