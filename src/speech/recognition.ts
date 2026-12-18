import type { Activity, Decode, ToEngine, FromEngine } from './protocol'
import { mono16k, sampleRate, Utterance } from './onset'
import { openNative } from './desktop'

// Only share the loaded model. Every microphone grant and utterance belongs
// to one explicit press, even if a cancelled pass is still decoding.
type Progress = (fraction: number) => void
let ready: Promise<Decode> | undefined,
  percent = 0
const watchers = new Set<Progress>()
function notifyProgress(value: number) {
  percent = value
  watchers.forEach((f) => f(value))
}
function prepare() {
  if (!ready) {
    const attempt = initialise()
    ready = attempt
    notifyProgress(0)
    void attempt.catch(() => {
      if (ready === attempt) {
        ready = undefined
        notifyProgress(0)
      }
    })
  }
  return ready
}
async function initialise(): Promise<Decode> {
  const native = await openNative(notifyProgress)
  if (native) {
    notifyProgress(100)
    return native
  }
  notifyProgress(0)
  return new Promise<Decode>((resolve, reject) => {
    const worker = new Worker(new URL('./speech.worker.ts', import.meta.url), { type: 'module' })
    let key = 0,
      dead = false
    const pending = new Map<
      number,
      { done: (text: string) => void; failed: (why: Error) => void; timer: number }
    >()
    const timeout = window.setTimeout(failed, 90000)
    function failed() {
      if (dead) return
      dead = true
      worker.terminate()
      clearTimeout(timeout)
      ready = undefined
      notifyProgress(0)
      const why = new Error('无法使用本机模型')
      for (const p of pending.values()) {
        clearTimeout(p.timer)
        p.failed(why)
      }
      pending.clear()
      reject(why)
    }
    const decode: Decode = (pcm) =>
      new Promise<string>((done, fail) => {
        if (dead) return fail(new Error('本机识别模块已关闭'))
        const msg: ToEngine = { key: ++key, pcm }
        pending.set(key, { done, failed: fail, timer: window.setTimeout(failed, 45000) })
        try {
          worker.postMessage(msg, [pcm.buffer])
        } catch {
          failed()
        }
      })
    worker.onmessageerror = worker.onerror = failed
    worker.onmessage = (e: MessageEvent<FromEngine>) => {
      if (dead) return
      const m = e.data
      if (m.type === 'error') return failed()
      if (m.type === 'load') return notifyProgress(m.percent)
      if (m.type === 'ready') {
        clearTimeout(timeout)
        notifyProgress(100)
        return resolve(decode)
      }
      const p = pending.get(m.key)
      if (p) {
        clearTimeout(p.timer)
        pending.delete(m.key)
        p.done(m.text)
      }
    }
  })
}

export function warmSpeech() {
  void prepare().catch(() => {})
}
// Readiness alone must never trigger a model request or open a device.
export function watchModel(change: (progress: number | undefined) => void) {
  const update = () => change(ready ? percent : undefined)
  watchers.add(update)
  update()
  return () => {
    watchers.delete(update)
  }
}

// A known local input passes through the same decoder as a spoken request.
// No media permissions, venue substitutions, intent parsing or route changes.
export async function verifyRecognizer(signal: AbortSignal) {
  const response = await fetch('/speech/self-check.wav', { signal })
  if (!response.ok) throw new Error('示例录音未读取成功，请检查软件文件')
  const ctx = new OfflineAudioContext(1, 1, sampleRate)
  const audio = await ctx.decodeAudioData(await response.arrayBuffer())
  signal.throwIfAborted()
  if (audio.numberOfChannels !== 1 || audio.length !== 45440) throw new Error('示例录音不完整')
  const decode = await prepare()
  signal.throwIfAborted()
  const text = (await decode(audio.getChannelData(0).slice())).replace(/[，,。.!！?？\s]/gu, '')
  signal.throwIfAborted()
  return text
}

export type Stage = 'opening' | 'capturing' | 'decoding' | 'native' | 'error'
export interface Status {
  phase: Stage
  message: string
  percent: number
  meter: number
  received: boolean
  secondsLeft: number
  partial: string
  device?: string
}
export const emptyStatus: Status = {
  phase: 'opening',
  message: '正在连接麦克风',
  percent: 0,
  meter: 0,
  received: false,
  secondsLeft: 15,
  partial: '',
}
export interface Capture {
  finish: () => void
  cancel: () => void
}
const failMicrophone = (e: unknown) => {
  switch ((e as DOMException)?.name) {
    case 'SecurityError':
    case 'NotAllowedError':
      return '麦克风权限未开启。请在系统或当前网站允许麦克风后重试'
    case 'NotFoundError':
      return '找不到麦克风。请先连接输入设备'
    case 'OverconstrainedError':
      return '所选麦克风已断开。请选择其他输入设备'
    case 'AbortError':
    case 'NotReadableError':
      return '麦克风被占用或无法打开。请切换输入设备'
    default:
      return '没有收到麦克风音频。请检查输入设备或改用文字'
  }
}

export function beginCapture(
  deviceId: string,
  onStatus: (state: Status) => void,
  onText: (text: string) => void,
): Capture {
  let mic: MediaStream | undefined, audio: AudioContext | undefined, detector: Worker | undefined
  let source: MediaStreamAudioSourceNode | undefined
  let processor: AudioWorkletNode | ScriptProcessorNode | undefined
  let stopped = false,
    finishing = false,
    flushed = false,
    detectorReady = false,
    heard = false
  let state = { ...emptyStatus, percent }
  let wait = 0,
    cap = 0,
    drain = 0,
    guard = 0,
    meterAt = 0,
    rate = 0,
    maxRms = 0,
    foregroundEnd = 0,
    voiceSamples = 0,
    quietSamples = 0
  const say = (values: Partial<Status>) => {
    if (stopped) return
    state = { ...state, ...values }
    onStatus(state)
  }
  const progress: Progress = (value) => say({ percent: value })
  watchers.add(progress)
  const take = new Utterance(
    (text) => {
      if (!finishing) say({ partial: text })
    },
    (text) => {
      if (stopped) return
      if (!text || maxRms < 0.0003) return fail(noInput())
      cancel()
      onText(text)
    },
    () => fail('本机识别模块暂不可用。请重试或改用文字'),
  )
  function stopDetector() {
    detector?.terminate()
    detector = undefined
    detectorReady = false
  }
  function startDetector() {
    try {
      detector = new Worker(new URL('./detector.worker.ts', import.meta.url), { type: 'module' })
      detector.onmessage = (e: MessageEvent<Activity>) => {
        if (stopped || finishing) return
        if (e.data === 'failed') return stopDetector()
        if (e.data === 'ready') detectorReady = true
        if (e.data === 'speech' || e.data === 'end') {
          heard = true
          take.detected()
        }
        if (typeof e.data === 'object') {
          foregroundEnd = e.data.foregroundEnd
          finish()
        } else if (e.data === 'end') finish()
      }
      detector.onmessageerror = detector.onerror = stopDetector
    } catch {
      stopDetector()
    }
  }
  function disconnect() {
    clearTimeout(cap)
    clearTimeout(guard)
    clearTimeout(drain)
    stopDetector()
    if (processor) {
      if ('port' in processor) processor.port.close()
      else processor.onaudioprocess = null
    }
    processor?.disconnect()
    source?.disconnect()
    processor = source = undefined
    mic?.getTracks().forEach((t) => {
      t.onended = null
      t.stop()
    })
    mic = undefined
    if (audio && audio.state !== 'closed') void audio.close().catch(() => {})
    audio = undefined
  }
  function cancel() {
    if (stopped) return
    stopped = true
    clearTimeout(wait)
    watchers.delete(progress)
    disconnect()
    take.cancel()
  }
  function fail(message: string) {
    if (stopped) return
    say({ phase: 'error', message, meter: 0, partial: '' })
    cancel()
  }
  function noInput() {
    return maxRms < 0.0003
      ? '没有检测到声音。请检查静音开关或更换麦克风'
      : '没有听清人声。请靠近麦克风，再说一次'
  }
  function flush() {
    if (stopped || flushed) return
    flushed = true
    disconnect()
    if (!take.length || maxRms < 0.0003) return fail(noInput())
    clearTimeout(wait)
    wait = window.setTimeout(() => fail('识别时间过长。请重试或改用文字'), 60000)
    take.finish(foregroundEnd)
  }
  function finish() {
    if (stopped || finishing || !processor || state.phase !== 'capturing') return
    finishing = true
    say({ phase: 'decoding', message: '收音已结束，正在识别', meter: 0 })
    if ('port' in processor) {
      drain = window.setTimeout(flush, 200)
      processor.port.postMessage('flush')
    } else flush()
  }
  function capture(data: Float32Array | null) {
    if (stopped || flushed) return
    if (!data) return flush()
    const block = mono16k(data, rate)
    let power = 0
    for (const value of block) power += value * value
    const rms = Math.sqrt(power / Math.max(1, block.length))
    maxRms = Math.max(rms, maxRms)
    if (rms >= 0.003) voiceSamples += block.length
    quietSamples = rms < Math.min(0.0015, maxRms * 0.032) ? quietSamples + block.length : 0
    const now = performance.now()
    if (!finishing && now - meterAt >= 50) {
      meterAt = now
      const meter = Math.min(1, Math.max(0, (20 * Math.log10(Math.max(rms, 1e-6)) + 65) / 50))
      say({
        received: heard || voiceSamples >= sampleRate * 0.09,
        secondsLeft: Math.max(1, Math.ceil(15 - (take.length + block.length) / sampleRate)),
        meter: Math.max(meter, state.meter * 0.63),
      })
    }
    take.feed(block)
    if (finishing) return
    detector?.postMessage(block)
    // No recognition worker is allowed to keep the microphone live. If
    // detector startup fails, a near-silence timer and manual stop still work.
    const fallback = !detector || (!detectorReady && take.length > 3 * sampleRate)
    if (fallback && voiceSamples >= sampleRate * 0.16) take.detected()
    if (take.length >= sampleRate * 8 && ((!heard && detectorReady) || maxRms < 0.0003))
      return fail(noInput())
    if (
      take.length >= sampleRate * 15 ||
      ((heard || fallback) && voiceSamples >= sampleRate * 0.2 && quietSamples >= sampleRate * 1.2)
    )
      finish()
  }
  function monitor() {
    if (stopped || finishing) return
    const last = take.length
    guard = window.setTimeout(() => {
      if (take.length === last) fail('收音中断。请检查麦克风或切换输入设备')
      else monitor()
    }, 3500)
  }
  async function connect() {
    if (!navigator.mediaDevices?.getUserMedia || !window.AudioContext)
      return fail('当前环境无法访问麦克风。请在桌面版、本机或安全连接中使用')
    try {
      try {
        audio = new AudioContext({ sampleRate: 16000 })
      } catch {
        audio = new AudioContext()
      }
      void audio.resume().catch(() => {})
      // Install the capture node before asking for a device. Once an input
      // starts delivering samples, never await a file download or worker boot
      // between the permission grant and connecting the graph.
      try {
        await audio.audioWorklet.addModule('/speech/capture.js')
        if (stopped) return
        const node = new AudioWorkletNode(audio, 'mic-frames', {
          numberOfInputs: 1,
          numberOfOutputs: 1,
          outputChannelCount: [1],
        })
        node.port.onmessage = (e) => capture(e.data)
        node.onprocessorerror = () => fail('收音组件出错。请重试')
        processor = node
      } catch {
        if (stopped) return
        const node = audio.createScriptProcessor(1024, 1, 1)
        node.onaudioprocess = (e) => capture(e.inputBuffer.getChannelData(0).slice())
        processor = node
      }
      say({ message: '请允许访问麦克风' })
      const local = await navigator.mediaDevices.getUserMedia({
        video: false,
        audio: {
          deviceId: deviceId ? { exact: deviceId } : undefined,
          channelCount: { ideal: 1 },
          echoCancellation: true,
          // Preserve the level difference between a nearby voice and a
          // conversation in the room. Call processing can amplify remote
          // voices during pauses and obscure the end of a command.
          noiseSuppression: false,
          autoGainControl: false,
        },
      })
      if (stopped) {
        local.getTracks().forEach((t) => t.stop())
        return
      }
      mic = local
      const track = local.getAudioTracks()[0]
      track.onended = () => {
        if (!finishing) fail('麦克风已断开。请选择其他输入设备')
      }
      source = audio.createMediaStreamSource(local)
      rate = audio.sampleRate
      source.connect(processor)
      processor.connect(audio.destination)
      if (audio.state === 'suspended') await audio.resume()
      if (stopped) return
      clearTimeout(wait)
      cap = window.setTimeout(finish, 16000)
      say({ phase: 'capturing', message: '正在听', device: track.getSettings().deviceId })
      monitor()
      startDetector()
      void prepare()
        .then((decode) => take.connect(decode))
        .catch(() => fail('离线模型加载失败。请检查软件文件是否完整，再重试'))
    } catch (e) {
      fail(failMicrophone(e))
    }
  }
  say({ message: '正在连接麦克风' })
  wait = window.setTimeout(() => fail('等待麦克风授权超时。请允许访问后重试'), 22000)
  void connect()
  return { cancel, finish }
}
