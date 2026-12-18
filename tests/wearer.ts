import { expect, type Page } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { closestPortal, catalogue, heading, dist, type Pose, type Destination } from '../src/core/mall'
import { plan, SPEED, type Policy } from '../src/core/route'
import { sightline } from '../src/scene/arrival'
import { signLocation, signHeight } from '../src/vision/observe'
import type { Memory } from '../src/core/memory'

export type Saved = {
  truth: Pose
  pos: Pose
  yaw: number
  walked: number
  time: number
  goal?: Destination
  memory: Memory[]
  escort: { active: boolean; stops: string[]; index: number; suit?: string }
  settings: { policy: Policy }
}
type InputWindow = Window & { testStride?: number; testPitch?: number }
export const key = 'indoor-memory-navigation.eyewalk.v2.'
// Tests run against the real distribution. Only the input device and frame
// timestamps are synthetic. No JS bundle patches, scene handles or writes
// to the wearer's position, memory, goal or route.
export async function prepareInputs(page: Page) {
  await page.addInitScript(() => {
    const w = window as InputWindow,
      frame = w.requestAnimationFrame.bind(w)
    let prev = 0,
      simTime = 0
    w.requestAnimationFrame = (cb) =>
      frame((t) => {
        if (t !== prev) {
          simTime += prev && w.testStride ? w.testStride : t - prev
          prev = t
        }
        cb(simTime)
      })
    const capture = HTMLCanvasElement.prototype.setPointerCapture
    HTMLCanvasElement.prototype.setPointerCapture = function (id) {
      if (id !== 92001 && id !== 92002) capture.call(this, id)
    }
  })
}
export async function saved(page: Page): Promise<Saved> {
  return page.evaluate((prefix) => {
    window.dispatchEvent(new Event('blur'))
    const mode = sessionStorage.getItem(prefix + 'mode') || 'demo'
    return JSON.parse(sessionStorage.getItem(prefix + mode) ?? 'null')
  }, key)
}
export async function enter(page: Page) {
  await page.keyboard.press('Enter')
  const field = page.getByLabel('用自然语言导航')
  await expect(field).toBeVisible()
  return field
}
export async function ask(page: Page, q: string) {
  const input = page.getByLabel('用自然语言导航')
  if (!(await input.isVisible())) await enter(page)
  await input.fill(q)
  await input.press('Enter')
}
export async function openMenu(page: Page, name: string) {
  await page.getByRole('button', { name: '眼镜菜单', exact: true }).click()
  await page.getByRole('dialog', { name: '眼镜菜单' }).getByRole('button', { name, exact: true }).click()
}
export async function snap(page: Page, name: string) {
  mkdirSync('test-results/frames', { recursive: true })
  await page.screenshot({ path: 'test-results/frames/' + name + '.png' })
}
export async function still(page: Page, ms: number) {
  const old = await saved(page)
  await page.waitForTimeout(ms)
  const now = await saved(page)
  expect([now.truth, now.walked, now.yaw]).toEqual([old.truth, old.walked, old.yaw])
}

export async function face(page: Page, id: string) {
  const s = await saved(page)
  const p = catalogue.get(id)
  if (!p) return
  let look = sightline(p, s.yaw)
  if (!look && p.room) {
    const sign = signLocation(p)
    look = { yaw: heading(s.truth, sign), pitch: Math.atan2(signHeight(p) - 1.61, dist(s.truth, sign)) }
  }
  if (!look) return
  await page.evaluate(
    ({ yaw, pitch, start }) => {
      const canvas = document.querySelector('.stage canvas')!
      const pointer = (type: string, x: number, y: number) =>
        canvas.dispatchEvent(
          new PointerEvent(type, {
            pointerType: 'mouse',
            pointerId: 92001,
            bubbles: true,
            buttons: type === 'pointerup' ? 0 : 1,
            button: 0,
            clientX: x,
            clientY: y,
          }),
        )
      const w = window as InputWindow
      const dx = Math.atan2(Math.sin(yaw - start), Math.cos(yaw - start)) / 0.0035
      const dy = ((w.testPitch ?? 0.002) - pitch) / 0.0032
      pointer('pointerdown', 360, 270)
      pointer('pointermove', 360 + dx, 270 + dy)
      pointer('pointerup', 360 + dx, 270 + dy)
      w.testPitch = pitch
    },
    { ...look, start: s.yaw },
  )
}
// Drive the real WASD/turn handlers. Use the saved coordinates only to
// measure displacement and turn the test mouse toward a chosen waypoint.
export async function legs(page: Page, path: Pose[]) {
  if (!path.length) return
  await page.evaluate(
    async ({ points, prefix, speed }) => {
      const w = window as InputWindow
      const canvas = document.querySelector('.stage canvas')!
      const key = (type: string, key: string, code: string) =>
        document.body.dispatchEvent(new KeyboardEvent(type, { key, code, bubbles: true, cancelable: true }))
      const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
      const data = () => {
        window.dispatchEvent(new Event('blur'))
        const mode = sessionStorage.getItem(prefix + 'mode') || 'demo'
        return JSON.parse(sessionStorage.getItem(prefix + mode)!) as Saved
      }
      const aim = (dx: number, dy: number) => {
        const pointer = (type: string, x: number, y: number) =>
          canvas.dispatchEvent(
            new PointerEvent(type, {
              pointerId: 92001,
              pointerType: 'mouse',
              bubbles: true,
              buttons: type === 'pointerup' ? 0 : 1,
              button: 0,
              clientX: x,
              clientY: y,
            }),
          )
        pointer('pointerdown', 500, 390)
        pointer('pointermove', 500 + dx, 390 + dy)
        pointer('pointerup', 500 + dx, 390 + dy)
      }
      await frame()
      let latest = data(),
        stalled = 0
      try {
        for (const p of points) {
          for (let n = 0; ; n++) {
            const at = latest.truth
            if (at.floor !== p.floor) throw Error('Expected floor ' + p.floor)
            const d = Math.hypot(p.x - at.x, p.z - at.z)
            if (d < 0.024) break
            if (n >= 250 || stalled > 12)
              throw Error('No progress ' + JSON.stringify([at, p, document.body.innerText.slice(0, 100)]))
            const delta = Math.atan2(p.x - at.x, at.z - p.z) - latest.yaw
            aim(
              Math.atan2(Math.sin(delta), Math.cos(delta)) / 0.0035,
              ((w.testPitch ?? 0.002) - 0.002) / 0.0032,
            )
            w.testPitch = 0.002
            w.testStride = Math.min(178, (1000 * d) / (2.31 * speed))
            key('keydown', 'Shift', 'ShiftLeft')
            key('keydown', 'w', 'KeyW')
            await frame()
            key('keyup', 'w', 'KeyW')
            key('keyup', 'Shift', 'ShiftLeft')
            latest = data()
            stalled = Math.hypot(at.x - latest.truth.x, at.z - latest.truth.z) < 0.001 ? stalled + 1 : 0
          }
        }
        w.testStride = 60
        await frame()
      } finally {
        key('keyup', 'w', 'KeyW')
        key('keyup', 'Shift', 'ShiftLeft')
        w.testStride = undefined
      }
    },
    { points: path, prefix: key, speed: SPEED },
  )
}
export async function walk(
  page: Page,
  opts: {
    id?: string
    ride?: (floor: number) => Promise<void>
    look?: boolean
    beforeRide?: (floor: number) => Promise<void>
  } = {},
) {
  const start = await saved(page)
  const target = opts.id ? catalogue.get(opts.id) : start.goal
  if (!target) throw Error('Choose a destination before supplying movement input')
  const path = plan(start.truth, target, start.settings.policy)
  expect(path.length).toBeGreaterThan(0)
  let segment: Pose[] = []
  for (let i = 1; i < path.length; i++) {
    const p = path[i]
    if (p.floor === path[i - 1].floor) {
      segment.push(p)
      continue
    }
    await legs(page, segment)
    segment = []
    const portal = closestPortal(p)
    if (portal.kind === 'escalator') {
      await expect(page.getByRole('button', { name: /搭乘/ })).toHaveCount(0)
      await opts.beforeRide?.(p.floor)
      const floor = path[i - 1].floor,
        west = portal.key === 'escalatorWest'
      const lane = p.floor > floor ? -1.155 : 1.155
      const edge = { x: p.x + (west ? lane : 0), z: p.z + (west ? 0 : lane), floor }
      await legs(page, [edge, { ...edge, x: edge.x - (west ? 0 : 0.96), z: edge.z + (west ? 0.96 : 0) }])
      await expect(page.getByRole('dialog')).toHaveCount(0)
    } else {
      const from = path[i - 1]
      const call = page.getByRole('button', { name: p.floor > from.floor ? '呼叫上行直梯' : '呼叫下行直梯' })
      await expect(call).toBeVisible()
      await opts.beforeRide?.(p.floor)
      if (p.floor === 2 && from.floor === 1) {
        // Approach facing the actual up arrow outside the car.
        await legs(page, [
          { floor: from.floor, x: p.x + Math.sin(portal.face) * 0.55, z: p.z + Math.cos(portal.face) * 0.55 },
          from,
        ])
        await snap(page, 'lift-hall')
        const hall = (await page.locator('.stage canvas').boundingBox())!
        const scale = hall.height / (2 * Math.tan((33 * Math.PI) / 180) * 1.8)
        await page.mouse.click(
          hall.x + hall.width / 2 + 1.51 * scale,
          hall.y + hall.height / 2 + 0.06 * scale,
        )
      } else await call.click()
      // A car called by another passenger may already be at this floor.
      await expect(page.locator('.lift-action')).toContainText(/请稍候|正在开门|请走进直梯/)
      await expect(page.locator('.lift-action')).toContainText('请走进直梯', { timeout: 35000 })
      await legs(page, [
        { floor: from.floor, x: p.x - Math.sin(portal.face), z: p.z - Math.cos(portal.face) },
      ])
      await snap(page, p.floor >= 6 ? 'sea-lift-open' : 'lift-open')
      await page.keyboard.down('w')
      try {
        await page.evaluate(async () => {
          const w = window as InputWindow
          w.testStride = 130
          for (let i = 0; i < 16; i++)
            await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
          w.testStride = undefined
        })
        await expect(page.locator('.lift-action')).toContainText('轿厢内')
      } finally {
        await page.keyboard.up('w')
      }
      await snap(page, p.floor >= 6 ? 'sea-lift-panel' : 'lift-panel')
      // Click the printed number in the 3D cabin, using the same camera projection as the scene.
      const box = (await page.locator('.stage canvas').boundingBox())!
      const focal =
        box.height / (2 * Math.max(Math.tan((33 * Math.PI) / 180), (0.86 * box.height) / box.width))
      const index = p.floor >= 6 ? p.floor - 6 : p.floor
      const scale = focal / (5.035 - 3.56)
      await page.mouse.click(
        box.x + box.width / 2 + (index % 2 ? 0.193 : -0.193) * scale,
        box.y + box.height / 2 + (1.61 - (p.floor >= 6 ? 1.49 : 1.15 + Math.floor(index / 2) * 0.34)) * scale,
      )
    }
    await expect(page.locator('.ride-status')).toBeVisible()
    await opts.ride?.(p.floor)
    await expect(page.locator('.ride-status')).toHaveCount(0, { timeout: 50000 })
    expect((await saved(page)).truth.floor).toBe(p.floor)
    if (portal.kind === 'lift') {
      await expect(page.locator('.lift-action')).toContainText('请走出直梯')
      await page.keyboard.down('s')
      try {
        await expect(page.getByText('已到站 · 请走出直梯')).toHaveCount(0)
      } finally {
        await page.keyboard.up('s')
      }
      await legs(page, [p])
    }
  }
  await legs(page, segment)
  expect(dist((await saved(page)).truth, target)).toBeLessThan(0.13)
  if (opts.look !== false) await face(page, target.id)
  await expect(page.locator('.route-summary')).toHaveCount(0)
  return target
}
export async function rememberStop(page: Page, id: string) {
  await expect
    .poll(async () => (await saved(page)).memory.some((m) => m.id === id), { timeout: 18500 })
    .toBe(true)
}
export async function faster(page: Page) {
  await page.keyboard.press('Escape')
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: '8×' }).click()
  await dialog.getByRole('button', { name: '继续仿真' }).click()
}
