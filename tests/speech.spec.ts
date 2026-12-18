import { test, expect, type Page } from '@playwright/test'
import { readFileSync, writeFileSync } from 'node:fs'
import { fixture } from '../scripts/speech-fixtures'
import { saved, snap, still, ask, prepareInputs, walk, rememberStop, faster } from './wearer'

// Browser-only stress fixture. Loop out-of-phase synthetic utterances as a
// persistent bed of voices, independent of the foreground phrase or VAD.
function conversation() {
  const { samples, power } = fixture(3)
  const length = 16000 * 12
  const others = new Float32Array(length)
  for (const [i, index] of [1, 10, 37, 44, 55, 70].entries()) {
    const voice = fixture(index).samples.subarray(6400, -14320)
    for (let j = 0; j < length; j++) others[j] += voice[(i * 7679 + j) % voice.length]
  }
  const energy = others.subarray(0, samples.length).reduce((sum, x) => sum + x * x, 0)
  const ratio = Math.sqrt(power / (energy * 10))
  return others.map((x, j) => x * ratio + (samples[j] ?? 0))
}

// Never touch a physical microphone. Only inject the browser's stream source,
// leaving the AudioWorklet, actual ONNX model, UI and routing unmodified.
test.use({ launchOptions: { args: ['--enable-unsafe-swiftshader', '--use-fake-device-for-media-stream'] } })
type Mock = typeof window & {
  sample:
    | 'denied'
    | 'busy'
    | 'silent'
    | 'deferred'
    | 'book'
    | 'cinema'
    | 'hear'
    | 'lift'
    | 'play'
    | 'crowd'
    | 'coffee'
    | 'return'
    | 'jelly'
  stoppedAt?: number
  acquisitions: number
  sources: MediaStream[]
  grant?: () => void
}
const audio = (i: number) => readFileSync('tests/fixtures/mandarin/cn' + i + '.wav').toString('base64')
async function setup(page: Page, initial: Mock['sample']) {
  await page.addInitScript(
    ({ clips, initial }) => {
      const w = window as Mock
      w.acquisitions = 0
      w.sources = []
      w.sample = initial
      const devices = navigator.mediaDevices
      devices.enumerateDevices = async () => [
        {
          deviceId: 'a1',
          groupId: 'test',
          kind: 'audioinput',
          label: '测试输入',
          toJSON() {
            return {}
          },
        },
      ]
      devices.getUserMedia = async (constraints) => {
        if (!constraints?.audio || constraints.video) throw new Error('Unexpected audio request')
        w.acquisitions++
        if (w.sample === 'denied') throw new DOMException('permission', 'NotAllowedError')
        if (w.sample === 'busy') throw new DOMException('in use', 'NotReadableError')
        if (w.sample === 'deferred') await new Promise<void>((ok) => (w.grant = ok))
        const ctx = new AudioContext({ sampleRate: 16000 })
        const dest = ctx.createMediaStreamDestination()
        w.sources.push(dest.stream)
        const src = ctx.createBufferSource()
        if (w.sample === 'crowd') {
          const data = new Float32Array(Uint8Array.from(atob(clips.crowd), (c) => c.charCodeAt(0)).buffer)
          src.buffer = ctx.createBuffer(1, data.length, 16000)
          src.buffer.copyToChannel(data, 0)
          const track = dest.stream.getAudioTracks()[0]
          const stop = track.stop.bind(track)
          track.stop = () => {
            w.stoppedAt = ctx.currentTime
            stop()
          }
        } else if (w.sample !== 'deferred' && w.sample !== 'silent') {
          const clip = clips[w.sample]
          src.buffer = await ctx.decodeAudioData(Uint8Array.from(atob(clip), (c) => c.charCodeAt(0)).buffer)
        } else src.buffer = ctx.createBuffer(1, 16000 * 4, 16000)
        src.connect(dest)
        await ctx.resume()
        src.start(ctx.currentTime + 0.2)
        src.onended = () => void ctx.close()
        return dest.stream
      }
    },
    {
      clips: {
        book: audio(0),
        coffee: audio(5),
        return: audio(1),
        jelly: audio(11),
        cinema: audio(3),
        hear: audio(31),
        lift: audio(43),
        play: audio(29),
        crowd: initial === 'crowd' ? Buffer.from(conversation().buffer).toString('base64') : '',
      },
      initial,
    },
  )
  await page.goto('/', { waitUntil: 'networkidle' })
  await expect(page.locator('.mic-dock')).toBeVisible()
  expect(await page.evaluate(() => (window as Mock).acquisitions)).toBe(0)
}
const streams = (page: Page) =>
  page.evaluate(() => (window as Mock).sources.flatMap((s) => s.getTracks().map((t) => t.readyState)))
test('首次开口时保留语音，离线模型给出可改的预览，确认后才生成路线', async ({ page }) => {
  test.setTimeout(190000)
  const external: string[] = [],
    weights: string[] = [],
    errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('request', (r) => {
    const u = new URL(r.url())
    if (u.protocol.startsWith('http') && u.hostname !== '127.0.0.1') external.push(u.hostname)
    if (u.pathname.startsWith('/speech/') && u.pathname.endsWith('.onnx')) weights.push(u.pathname)
  })
  await setup(page, 'book')
  const initial = await saved(page)
  const input = page.getByLabel('用自然语言导航')
  const preview = page.locator('.assistant-caption')
  const route = page.locator('.route-summary')
  expect(weights).toHaveLength(0)
  await page.keyboard.press('v')
  const meter = page.getByRole('meter', { name: '输入音量' })
  await expect(meter).toBeVisible()
  // A short spoken word can finish between two of Playwright's slow
  // polling intervals during first shader compilation. Observe each frame.
  await page.waitForFunction(
    () => Number(document.querySelector('[role=meter]')?.getAttribute('aria-valuenow')) > 0,
    null,
    { timeout: 15000 },
  )
  await snap(page, 'voice-live')
  await expect(input).toHaveValue('去二楼书店', { timeout: 80000 })
  await expect(input).toBeFocused()
  await expect(preview).toContainText('2F 折鲸书局')
  await expect(route).toHaveCount(0)
  expect(await streams(page)).toEqual(['ended'])
  await snap(page, 'voice-review')
  await input.press('Enter')
  await expect(route).toContainText('折鲸书局')
  await still(page, 740)
  const now = await saved(page)
  expect([now.truth, now.yaw, now.walked]).toEqual([initial.truth, initial.yaw, initial.walked])
  await page.getByLabel('结束导航').click()
  await page.evaluate(() => {
    ;(window as Mock).sample = 'cinema'
  })
  await page.getByLabel('中文语音输入').click()
  await expect(input).toHaveValue('带我去五楼电影院不走扶梯', { timeout: 48000 })
  await expect(preview).toContainText('直梯')
  await expect(preview).toContainText('5F')
  await expect(route).toHaveCount(0)
  expect(await streams(page)).toEqual(['ended', 'ended'])
  await snap(page, 'voice-lift')
  await input.fill('去雾铃咖啡')
  await expect(preview).toContainText('雾铃咖啡')
  await input.press('Enter')
  await expect(route).toContainText('雾铃咖啡')
  expect(weights.filter((s) => s === '/speech/model.int8.onnx')).toHaveLength(1)
  expect(weights).toContain('/speech/silero_v5.onnx')
  expect(weights.every((s) => ['/speech/model.int8.onnx', '/speech/silero_v5.onnx'].includes(s))).toBeTruthy()
  expect(external).toEqual([])
  expect(errors).toEqual([])
})
test('权限失败、无声和稍后授权，取消后即时释放音轨且不产生迟到的指令', async ({ page }) => {
  test.setTimeout(148000)
  await setup(page, 'denied')
  await page.keyboard.press('v')
  const state = page.locator('.soundcheck')
  const retry = state.getByRole('button', { name: '重试' })
  await expect(state.getByRole('alert')).toContainText('权限')
  await expect(page.getByRole('meter')).toHaveCount(0)
  await snap(page, 'voice-denied')
  await page.evaluate(() => {
    ;(window as Mock).sample = 'busy'
  })
  await retry.click()
  await expect(state.getByRole('alert')).toContainText('占用')
  await page.evaluate(() => {
    ;(window as Mock).sample = 'silent'
  })
  await retry.click()
  await expect(page.getByRole('meter')).toBeVisible()
  await page.waitForTimeout(620)
  await page.keyboard.press('v')
  await expect(state.getByRole('alert')).toContainText('没有检测到声音')
  expect(await streams(page)).toEqual(['ended'])
  await page.evaluate(() => {
    ;(window as Mock).sample = 'deferred'
  })
  await retry.click()
  await expect(state).toContainText('请允许访问麦克风')
  await page.keyboard.press('Escape')
  await expect(state).toHaveCount(0)
  await page.evaluate(() => (window as Mock).grant!())
  await expect.poll(() => streams(page)).toEqual(['ended', 'ended'])
  await page.evaluate(() => {
    ;(window as Mock).sample = 'book'
  })
  await page.keyboard.press('v')
  await expect(page.getByRole('meter')).toBeVisible()
  await state.getByRole('button', { name: '打字' }).click()
  expect(await streams(page)).toEqual(['ended', 'ended', 'ended'])
  await page.waitForTimeout(2650)
  const input = page.getByLabel('用自然语言导航')
  await expect(input).toBeFocused()
  await expect(input).toHaveValue('')
  expect((await saved(page)).goal).toBeFalsy()
  await input.fill('去二楼书店')
  await input.press('Enter')
  await expect(page.locator('.route-summary')).toContainText('折鲸书局')
})

test('试音、取消预览、倒装的直梯要求和路人听写彼此独立', async ({ page }) => {
  test.setTimeout(210000)
  await prepareInputs(page)
  await setup(page, 'hear')
  const input = page.getByLabel('用自然语言导航')
  const preview = page.locator('.assistant-caption')
  await page.keyboard.press('v')
  await expect(input).toHaveValue('你听得到吗', { timeout: 68000 })
  await input.press('Enter')
  await expect(preview).toContainText('收到这句话')
  await expect(page.locator('.route-summary')).toHaveCount(0)
  await page.evaluate(() => {
    ;(window as Mock).sample = 'lift'
  })
  await page.keyboard.press('v')
  await expect(input).toHaveValue('扶梯不能坐我要直梯', { timeout: 32000 })
  await expect(preview).toContainText('只乘直梯')
  await input.press('Escape')
  await page.keyboard.press('Enter')
  await expect(input).toHaveValue('')
  await input.press('Escape')
  expect((await saved(page)).settings.policy).toBe('fast')
  await ask(page, '找个地方坐一坐')
  expect((await walk(page)).name).toContain('花园长椅')
  await still(page, 950)
  const visitor = page.locator('.interact-person')
  for (let i = 0; i < 24 && !(await visitor.count()); i++) {
    await page.keyboard.down('e')
    await page.waitForTimeout(196)
    await page.keyboard.up('e')
    await page.waitForTimeout(170)
  }
  await page.keyboard.press('c')
  const chat = page.locator('.talk-box')
  await expect(chat).toBeVisible()
  await page.evaluate(() => {
    ;(window as Mock).sample = 'play'
  })
  await page.keyboard.press('v')
  await expect(chat.getByRole('meter')).toBeVisible()
  const field = chat.getByLabel('发给路人')
  await expect(field).toHaveValue('我想抓娃娃', { timeout: 36000 })
  await expect(field).toBeFocused()
  await expect(input).toHaveCount(0)
  await expect(chat.locator('.route-chip')).toHaveCount(0)
  expect(await streams(page)).toEqual(['ended', 'ended', 'ended'])
  await snap(page, 'visitor-speech')
  await field.press('Enter')
  await expect(chat.locator('.route-chip')).toContainText('星团抓娃娃机', { timeout: 38000 })
  await expect(page.locator('.route-summary')).toHaveCount(0)
})

test('模型文件不完整时明确报错并释放麦克风，重试可以恢复', async ({ page }) => {
  test.setTimeout(155000)
  await setup(page, 'book')
  const badFile = '**/speech/model.int8.onnx'
  await page.route(
    badFile,
    (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/octet-stream',
        body: Buffer.alloc(4),
      }),
    { times: 1 },
  )
  await page.keyboard.press('v')
  const panel = page.locator('.soundcheck')
  await expect(panel.getByRole('alert')).toContainText('离线模型加载失败', { timeout: 35000 })
  expect(await streams(page)).toEqual(['ended'])
  await expect(panel.getByRole('meter')).toHaveCount(0)
  await expect(panel.getByRole('button', { name: '打字' })).toBeVisible()
  await panel.getByRole('button', { name: '重试' }).click()
  const input = page.getByLabel('用自然语言导航')
  await expect(input).toHaveValue('去二楼书店', { timeout: 80000 })
  expect(await streams(page)).toEqual(['ended', 'ended'])
  await expect(page.locator('.route-summary')).toHaveCount(0)
  await input.press('Escape')
  await expect(input).toHaveCount(0)
})

test('连续人声下不需要等到静音，收音后仍保留楼层、目的地和末尾的否定要求', async ({ page }) => {
  test.setTimeout(112000)
  await setup(page, 'crowd')
  await page.keyboard.press('v')
  await expect(page.getByLabel('用自然语言导航')).toHaveValue('带我去五楼电影院不走扶梯', { timeout: 80000 })
  const stop = await page.evaluate(() => (window as Mock).stoppedAt)
  expect(stop).toBeGreaterThan(3.3)
  expect(stop).toBeLessThan(9)
  const preview = page.locator('.assistant-caption')
  await expect(preview).toContainText('5F')
  await expect(preview).toContainText('只乘直梯')
  await expect(page.locator('.route-summary')).toHaveCount(0)
  expect(await streams(page)).toEqual(['ended'])
})

test('语音找店、到访后跨层说回刚才那家、切到水族馆再开口，确认前保持原地', async ({ page }) => {
  test.setTimeout(320000)
  await prepareInputs(page)
  await setup(page, 'coffee')
  await faster(page)
  const input = page.getByLabel('用自然语言导航')
  const route = page.locator('.route-summary')
  const speak = async (sample: Mock['sample'], text: string, name: string) => {
    await page.evaluate((s) => {
      ;(window as Mock).sample = s
    }, sample)
    const before = await saved(page)
    await page.keyboard.press('v')
    await expect(input).toHaveValue(text, { timeout: 65000 })
    await expect(page.locator('.assistant-caption')).toContainText(name)
    await expect(route).toHaveCount(0)
    await input.press('Enter')
    await expect(route).toContainText(name)
    await still(page, 360)
    const after = await saved(page)
    expect([after.truth, after.yaw, after.walked]).toEqual([before.truth, before.yaw, before.walked])
    expect((await streams(page)).every((x) => x === 'ended')).toBeTruthy()
  }
  await speak('coffee', '去雾铃咖啡', '雾铃咖啡')
  await walk(page)
  await rememberStop(page, '1-s3')
  await speak('book', '去二楼书店', '折鲸书局')
  await walk(page)
  await rememberStop(page, '2-s6')
  await speak('return', '带我回刚才那家咖啡店', '雾铃咖啡')
  expect((await saved(page)).goal?.id).toBe('1-s3')
  await walk(page)
  await expect.poll(async () => (await saved(page)).memory.find((m) => m.id === '1-s3')?.visits).toBe(2)
  await page.keyboard.press('m')
  await page.getByRole('dialog').getByRole('button', { name: '进入澜汀水族馆' }).click()
  await expect(page.getByLabel('第一人称水族馆')).toBeVisible()
  await still(page, 670)
  await speak('jelly', '去看蓝色水母', '海月展厅')
  expect((await saved(page)).memory.some((m) => m.id === '1-s3')).toBe(false)
  expect(await streams(page)).toEqual(['ended', 'ended', 'ended', 'ended'])
})

// Exercise the browser's actual microphone pipeline, including device
// processing, in a separate browser. Refuse to press V unless its launch
// flags and device list both confirm synthetic media.
test('虚拟麦克风通过设备处理后，背景谈话尚未结束就完成听写', async ({ playwright, baseURL }, info) => {
  if (!baseURL || new URL(baseURL).hostname !== '127.0.0.1') throw Error('Local preview required')
  const file = info.outputPath('simulated-crowd.wav')
  const data = conversation()
  const source = readFileSync('tests/fixtures/mandarin/cn3.wav')
  const start = source.indexOf('data') + 8
  const bytes = Buffer.alloc(start + data.length * 2)
  source.copy(bytes, 0, 0, start)
  bytes.writeUInt32LE(bytes.length - 8, 4)
  bytes.writeUInt32LE(data.length * 2, start - 4)
  for (let i = 0; i < data.length; i++) bytes.writeInt16LE(Math.round(data[i] * 32767), start + i * 2)
  writeFileSync(file, bytes)
  const flags = [
    '--use-fake-device-for-media-stream',
    '--use-fake-ui-for-media-stream',
    '--use-file-for-fake-audio-capture=' + file + '%noloop',
  ]
  const browser = await playwright.chromium.launch({
    channel: info.project.use.channel,
    headless: true,
    args: ['--enable-automation', '--enable-unsafe-swiftshader', ...flags],
  })
  try {
    const page = await browser.newPage()
    const cdp = await page.context().newCDPSession(page)
    const { arguments: args } = await cdp.send('Browser.getBrowserCommandLine')
    expect(args).toEqual(expect.arrayContaining(flags))
    await page.goto(baseURL, { waitUntil: 'networkidle' })
    const virtual = await page.evaluate(async () => {
      const list = await navigator.mediaDevices.enumerateDevices()
      const audio = list.filter((d) => d.kind === 'audioinput')
      return audio.length > 0 && audio.every((d) => /fake|simulated-crowd/i.test(d.label))
    })
    expect(virtual).toBe(true)
    await expect(page.locator('.mic-dock')).toBeVisible()
    await page.keyboard.press('v')
    await expect(page.getByRole('meter')).toBeVisible()
    // Detection should end well before the 12 s of background speech does.
    await expect(page.getByRole('meter')).toHaveCount(0, { timeout: 9500 })
    await expect(page.getByLabel('用自然语言导航')).toHaveValue('带我去五楼电影院不走扶梯', {
      timeout: 65000,
    })
    await expect(page.locator('.assistant-caption')).toContainText('只乘直梯')
    await expect(page.locator('.route-summary')).toHaveCount(0)
  } finally {
    await browser.close()
  }
})
