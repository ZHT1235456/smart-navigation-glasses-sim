import { useEffect, useRef, useState } from 'react'
import { AudioLines, LoaderCircle, Mic, RotateCcw, Square, X } from 'lucide-react'
import { Channel, invoke, isTauri } from '@tauri-apps/api/core'
import { placesFor } from '../core/mall'
import {
  beginCapture,
  emptyStatus,
  warmSpeech,
  watchModel,
  verifyRecognizer,
  type Capture,
  type Status,
} from '../speech/recognition'
import { reviewSpeech } from '../speech/lexicon'

let chosenDevice = ''
export function useSpeech(floor: number, sea: boolean, receive: (text: string) => void) {
  const [status, show] = useState<Status>()
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([])
  const active = useRef<Capture | undefined>(undefined)
  const request = useRef(0)
  const chosen = useRef(chosenDevice)
  const current = useRef(receive)
  current.current = receive
  const cancel = () => {
    ++request.current
    active.current?.cancel()
    active.current = undefined
  }
  const close = () => {
    cancel()
    show(undefined)
  }
  function begin(native = false) {
    cancel()
    window.speechSynthesis?.cancel()
    const n = request.current
    function change(values: Status) {
      if (n !== request.current) return
      if (values.phase === 'error') active.current = undefined
      show(values)
    }
    function deliver(text: string) {
      if (n !== request.current) return
      active.current = undefined
      show(undefined)
      current.current(reviewSpeech(text, sea))
    }
    if (!native) {
      const handle = beginCapture(chosen.current, change, deliver)
      if (n === request.current) active.current = handle
      return
    }
    change({ ...emptyStatus, phase: 'native', message: '正在启动系统听写' })
    active.current = {
      cancel: () => {
        void invoke('cancel_listening').catch(() => {})
      },
      finish: () => {},
    }
    const ready = new Channel<null>()
    ready.onmessage = () => change({ ...emptyStatus, phase: 'native', message: '系统麦克风正在听，请说话' })
    const names = [...new Set(placesFor(floor).map((p) => p.name))]
    void invoke<string>('listen_once', { names, ready })
      .then(deliver)
      .catch((e) => {
        change({ ...emptyStatus, phase: 'error', message: String(e) })
      })
  }
  const choose = (deviceId: string) => {
    chosenDevice = chosen.current = deviceId
    begin()
  }
  useEffect(() => {
    return () => cancel()
  }, [])
  const phase = status?.phase
  useEffect(() => {
    if (!phase) return
    let live = true
    const refresh = () =>
      void navigator.mediaDevices
        ?.enumerateDevices?.()
        .then((list) => {
          if (live)
            setDevices(
              list.filter(
                (d) =>
                  d.kind === 'audioinput' &&
                  d.deviceId &&
                  d.deviceId !== 'default' &&
                  d.deviceId !== 'communications',
              ),
            )
        })
        .catch(() => {})
    refresh()
    navigator.mediaDevices?.addEventListener?.('devicechange', refresh)
    const hidden = () => {
      if (document.hidden) close()
    }
    const blur = () => {
      if (phase === 'capturing' || phase === 'native') close()
    }
    window.addEventListener('blur', blur)
    window.addEventListener('pagehide', close)
    document.addEventListener('visibilitychange', hidden)
    return () => {
      live = false
      navigator.mediaDevices?.removeEventListener?.('devicechange', refresh)
      window.removeEventListener('blur', blur)
      window.removeEventListener('pagehide', close)
      document.removeEventListener('visibilitychange', hidden)
    }
  }, [phase])
  const finish = () => active.current?.finish()
  return {
    status,
    busy: !!phase && phase !== 'error',
    close,
    begin,
    devices,
    finish,
    choose,
    selected: chosen.current,
  }
}

export function useWarmSpeech() {
  // The desktop build includes the weights. On the web, make the large
  // request only when the visitor opts into speech.
  useEffect(() => {
    if (!isTauri()) return
    warmSpeech()
  }, [])
}

export function SpeechCheck() {
  const [progress, update] = useState<number>()
  const [busy, mark] = useState(false)
  const [result, report] = useState('')
  const task = useRef<AbortController | null>(null)
  useEffect(() => {
    const release = watchModel(update)
    return () => {
      release()
      task.current?.abort()
      task.current = null
    }
  }, [])
  async function check() {
    if (task.current) return
    const entry = new AbortController()
    task.current = entry
    mark(true)
    report('')
    const timer = window.setTimeout(() => {
      if (task.current !== entry) return
      task.current = null
      entry.abort()
      report('检测超时，请检查程序文件或稍后重试')
      mark(false)
    }, 95000)
    try {
      const text = await verifyRecognizer(entry.signal)
      if (!entry.signal.aborted)
        report(text === '我现在在哪里' ? '检测通过 · 已识别“' + text + '”' : '示例识别不符，请重试或改用文字')
    } catch (e) {
      if (!entry.signal.aborted)
        report(
          e instanceof Error && e.message.startsWith('示例录音')
            ? e.message
            : '未能完成检测，请检查程序文件或稍后重试',
        )
    } finally {
      clearTimeout(timer)
      if (task.current === entry) {
        task.current = null
        mark(false)
      }
    }
  }
  const readiness =
    progress === 100
      ? '模型已就绪'
      : progress === undefined
        ? '按需加载'
        : progress >= 88
          ? '正在初始化'
          : '加载中 ' + progress + '%'
  return (
    <section className="model-check" aria-label="离线听写检测">
      <div className="check-row">
        <strong>
          <AudioLines size={17} />
          普通话听写
        </strong>
        <span>{readiness}</span>
        <button className="btn" disabled={busy} onClick={check}>
          {busy ? '检测中…' : result ? '重新检测' : '检测模型'}
        </button>
      </div>
      <p role="status">
        {busy
          ? progress === 100
            ? '正在识别内置录音…'
            : '正在准备本机识别模型…'
          : result ||
            '用内置录音检测，不开启麦克风。' +
              (!isTauri() && progress === undefined ? '首次加载约 232 MiB。' : '')}
      </p>
      {result.startsWith('检测通过') && <p>关闭指南后按 V 试说。音量条不动时请切换麦克风。</p>}
    </section>
  )
}

export function Voice({
  speech,
  close,
  keyboard,
}: {
  speech: ReturnType<typeof useSpeech>
  close: () => void
  keyboard: () => void
}) {
  const { status: s, devices, begin, finish, selected, choose } = speech
  if (!s) return null
  const recording = s.phase === 'capturing',
    error = s.phase === 'error',
    native = s.phase === 'native'
  return (
    <section className="soundcheck" aria-label="离线语音输入">
      <div className="speech-state">
        {recording ? (
          <AudioLines size={21} />
        ) : error ? (
          <Mic size={18} />
        ) : (
          <LoaderCircle size={18} className="spinner" />
        )}
        <strong role={error ? 'alert' : 'status'}>{s.message}</strong>
        <button onClick={close} aria-label="取消听写">
          <X size={18} />
        </button>
      </div>
      {recording && (
        <div
          className="input-level"
          role="meter"
          aria-label="输入音量"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(s.meter * 100)}
        >
          {Array.from({ length: 26 }, (_, i) => (
            <i key={i} className={i / 26 < s.meter ? 'lit' : ''} />
          ))}
        </div>
      )}
      {(recording || (s.phase === 'decoding' && !!s.partial)) && (
        <div className="partial" aria-live="polite">
          {s.partial
            ? s.partial + '…'
            : s.received || s.meter > 0.09
              ? '已收到声音…'
              : '请说话，停顿后会自动结束'}
        </div>
      )}
      {!error && !native && (
        <small className="model-progress">
          {s.percent === 100
            ? recording && s.secondsLeft <= 9
              ? '还可收音 ' + s.secondsLeft + ' 秒 · 说完可按 V 结束'
              : '本机识别 · 说完自动处理'
            : s.percent >= 88
              ? '正在初始化离线模型…'
              : '正在加载离线模型 ' + s.percent + '%'}
          {recording && s.percent < 100 ? ' · 现在就可以说话' : ''}
        </small>
      )}
      {native && <small>系统默认麦克风 · 停顿后自动结束</small>}
      <div className="speech-actions">
        {(recording || error) && (devices.length > 0 || !!selected) && (
          <select
            value={selected}
            aria-label="选择麦克风"
            title="切换输入设备会重新收音"
            onChange={(e) => choose(e.target.value)}
          >
            <option value="">默认麦克风</option>
            {devices.map((d, i) => (
              <option key={d.deviceId} value={d.deviceId}>
                {d.label || '麦克风 ' + (i + 1)}
              </option>
            ))}
          </select>
        )}
        {recording && (
          <button onClick={finish} aria-label="结束收音" title="结束收音并识别 · V">
            <Square size={12} fill="currentColor" />
            说完了
          </button>
        )}
        {error && (
          <button onClick={() => begin()}>
            <RotateCcw size={15} />
            重试
          </button>
        )}
        {error && isTauri() && !s.message.includes('权限') && (
          <button onClick={() => begin(true)}>用系统听写</button>
        )}
        <button onClick={keyboard}>打字</button>
      </div>
    </section>
  )
}
