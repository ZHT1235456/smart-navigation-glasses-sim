import test from 'node:test'
import assert from 'node:assert/strict'
import { reviewSpeech, uncertainRide, chooseRide } from '../src/speech/lexicon'
import { needsTravelChoice, interpret } from '../src/core/dialogue'
import { Simulator } from '../src/core/simulator'
import { ForegroundPause, foregroundAudio } from '../src/speech/foreground'
import { mono16k, Utterance, startOffset } from '../src/speech/onset'

test('只纠正当前场馆的同音词，保留楼层、否定和无关问句', () => {
  assert.equal(reviewSpeech('带我去 雾 灵 咖 啡', false), '带我去雾铃咖啡')
  assert.equal(reviewSpeech('带我去雾灵咖啡', true), '带我去雾灵咖啡')
  assert.equal(reviewSpeech('别去二楼海乐展厅', true), '别去二楼海月展厅')
  assert.equal(reviewSpeech('别去二楼海乐展厅', false), '别去二楼海乐展厅')
  assert.equal(reviewSpeech('我想坐直梯，不能走扶梯', false), '我想坐直梯，不能走扶梯')
  assert.equal(reviewSpeech('海归喜欢咖啡吗', true), '海归喜欢咖啡吗')
})
test('易混的短指令和没听清的换层要求需要确认，选择直梯时目的地仍在', () => {
  for (const q of ['不走扶梯', '只坐直梯', '别乘电梯。']) assert.ok(needsTravelChoice(q))
  for (const q of ['不走楼梯', '别走�梯', '只乘扶提梯']) assert.ok(uncertainRide(q), q)
  const q = chooseRide('带我去五楼电影院，不走楼梯', '只乘直梯')
  const s = new Simulator()
  const t = interpret(q, { pos: s.pos, memory: s.memory, policy: 'fast', goal: s.goal, trailLength: 1 })
  assert.equal(t.location?.floor, 5)
  assert.equal(t.preference, 'lift')
  assert.equal(uncertainRide('带我去五楼电影院不走扶梯'), false)
})
test('首句讲完后模型才加载也保留最先收到的声音，完成后不再处理新输入', async () => {
  const values: string[] = []
  const result = new Promise<void>((done, fail) => {
    const capture = new Utterance(
      () => fail('unexpected partial'),
      (t) => {
        values.push(t)
        done()
      },
      () => fail('failed'),
    )
    capture.feed(new Float32Array(4000).fill(0.125))
    capture.detected()
    capture.feed(new Float32Array(20000).fill(0.25))
    capture.finish()
    capture.feed(new Float32Array(2048).fill(0.5))
    capture.connect(async (pcm) => {
      assert.equal(pcm.length, 24000)
      assert.ok(pcm.every((v, i) => v === (i < 4000 ? 0.125 : 0.25)))
      return '去二楼书店'
    })
  })
  await result
  assert.deepEqual(values, ['去二楼书店'])
})
test('临时字幕尚在识别时说完，保留结尾的否定词，只发送整句一次', async () => {
  let resume!: (s: string) => void
  const partials: string[] = [],
    calls: number[] = []
  const end = new Promise<string>((ok, fail) => {
    const take = new Utterance(
      (t) => partials.push(t),
      ok,
      () => fail('decoder failed'),
    )
    take.connect(async (pcm) => {
      calls.push(pcm.length)
      if (calls.length === 1)
        return new Promise<string>((r) => {
          resume = r
        })
      return '带我去五楼电影院不走扶梯'
    })
    take.detected()
    take.feed(new Float32Array(16000).fill(0.2))
    take.feed(new Float32Array(25000).fill(0.3))
    take.finish()
    resume('带我去五楼电影院')
  })
  assert.equal(await end, '带我去五楼电影院不走扶梯')
  assert.deepEqual(calls, [16000, 41000])
  assert.deepEqual(partials, [])
})
test('取消会话丢弃在途识别结果，音频缓存不超过 16 秒', async () => {
  const updates: string[] = []
  let frames = 0
  const take = new Utterance(
    (t) => updates.push(t),
    (t) => updates.push(t),
    () => updates.push('failure'),
  )
  take.connect(async (pcm) => {
    frames = pcm.length
    return '过期'
  })
  take.feed(new Float32Array(16000 * 20).fill(0.2))
  take.finish()
  take.cancel()
  await new Promise((ok) => setImmediate(ok))
  assert.equal(frames, 16000 * 16)
  assert.deepEqual(updates, [])
})
test('兼容 16 / 44.1 / 48 kHz，长前导静音以外的停顿和首尾音节完整保留', () => {
  for (const rate of [16000, 44100, 48000]) {
    for (const silence of [0, 100, 550, 700, 3000]) {
      const at = (rate * silence) / 1000
      const audio = new Float32Array(at + rate * 2)
      audio.fill(0.25, at, at + rate * 0.5)
      audio.fill(-0.5, at + rate * 1.25)
      const pcm = mono16k(audio, rate)
      const lead = silence > 1000 ? 8800 : silence * 16
      const selected = pcm.slice(startOffset(pcm))
      assert.equal(selected.length, lead + 32000)
      assert.ok(
        selected.every(
          (v, i) =>
            Math.abs(v - (i < lead ? 0 : i < lead + 8000 ? 0.25 : i < lead + 20000 ? 0 : -0.5)) < 0.00001,
        ),
      )
    }
  }
})
test('场馆内只在有上下文时更正相似发音', () => {
  assert.equal(reviewSpeech('我想看轻沙', true), '我想看鲸鲨')
  assert.equal(reviewSpeech('沿着轻沙走', true), '沿着轻沙走')
  assert.equal(reviewSpeech('零杠的商标', false), '铃铛的商标')
  assert.equal(reviewSpeech('灵港的夜色', false), '灵港的夜色')
  assert.equal(reviewSpeech('我想换成银影颜色', false), '我想换成银影颜色')
})

test('倒装的换层要求有两处相符的信息时可以直接预览', () => {
  assert.equal(uncertainRide('扶梯不能坐，我要直梯'), false)
  assert.equal(uncertainRide('直梯不能坐，我要扶梯'), false)
  assert.equal(uncertainRide('直梯不能坐，我要楼梯'), true)
})

test('临时字幕只显示前后两次都听到的开头，正式草稿始终取自整句', async () => {
  const captions: string[] = []
  const phrases = ['带我去你一一 a', '带我去五楼电影', '带我去五楼电影院不走扶梯']
  const result = await new Promise<string>((ok, fail) => {
    const take = new Utterance(
      (t) => captions.push(t),
      ok,
      () => fail('unexpected failure'),
    )
    take.connect(async () => phrases.shift() ?? '')
    take.detected()
    take.feed(new Float32Array(16000).fill(0.05))
    setImmediate(() => {
      take.feed(new Float32Array(13000).fill(0.05))
      setImmediate(() => take.finish())
    })
  })
  assert.deepEqual(captions, ['带我去'])
  assert.equal(result, '带我去五楼电影院不走扶梯')
})

function room(i: number) {
  return [0.008, 0.009, 0.011, 0.013, 0.014][i % 5]
}
function frame(level: number) {
  // A fixed recording offset should not affect the comparison.
  return Float32Array.from({ length: 512 }, (_, j) => 0.02 + (j % 2 ? -level : level))
}
test('连续人声里短暂停顿后补充的轻声限制词仍留在同一句', () => {
  const gate = new ForegroundPause()
  for (let i = 0; i < 90; i++) {
    const db = i >= 15 && i < 48 ? 0.1 : i >= 74 ? 0.055 : room(i)
    assert.equal(gate.add(frame(db)), false)
  }
  const tail = Array.from({ length: 50 }, (_, i) => gate.add(frame(room(i))))
  assert.ok(tail.findIndex(Boolean) >= 39)
})
test('单次碰响、恒定底噪和说完后的静音均留给原有的语音检测', () => {
  for (const kind of ['click', 'steady', 'silent', 'far']) {
    const gate = new ForegroundPause()
    for (let i = 0; i < 125; i++) {
      const ambient = kind === 'steady' ? 0.01 : kind === 'silent' && i >= 60 ? 0 : room(i)
      const active = i >= 20 && i < (kind === 'click' ? 21 : 60)
      assert.equal(gate.add(frame(active ? (kind === 'far' ? 0.025 : 0.1) : ambient)), false, kind)
    }
  }
})
test('持续背景人声只裁掉两端，模型迟到也保留中间停顿和句尾，忽略收音完成后的声音', async () => {
  const audio = new Float32Array(320 * 210).fill(0.01)
  audio.fill(0.1, 320 * 40, 320 * 82)
  audio.fill(-0.026, 320 * 119, 320 * 133)
  const selected = audio.slice(320 * (40 - 17), 320 * (133 + 21))
  assert.deepEqual(foregroundAudio(audio), selected)
  const result = await new Promise<string>((ok, fail) => {
    const take = new Utterance(
      () => fail('unexpected partial'),
      ok,
      () => fail('decoder error'),
    )
    take.feed(audio)
    take.detected()
    take.feed(new Float32Array(320 * 6).fill(0.25))
    take.finish(audio.length)
    take.feed(new Float32Array(320 * 6).fill(0.4))
    take.connect(async (pcm) => {
      assert.deepEqual(pcm, selected)
      return '别走扶梯'
    })
  })
  assert.equal(result, '别走扶梯')
})
