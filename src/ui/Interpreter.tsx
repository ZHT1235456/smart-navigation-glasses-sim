import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { beginCapture, type Capture } from '../speech/recognition'
import { infer } from './inference'
import { translatePrompt, translation } from '../core/translation'

export default function Interpreter({ exit }: { exit: () => void }) {
  const [line, setLine] = useState(''),
    [answer, setAnswer] = useState(''),
    [status, message] = useState(''),
    [paused, pause] = useState(false)
  const capture = useRef<Capture | null>(null),
    task = useRef<AbortController | null>(null),
    epoch = useRef(0)
  const [keyboard, typeMode] = useState(false)
  const speaking = useRef(false)
  function stop() {
    if (speaking.current) window.speechSynthesis?.cancel()
    speaking.current = false
    epoch.current++
    capture.current?.cancel()
    capture.current = null
    task.current?.abort()
    task.current = null
  }
  function rest(reason: string) {
    stop()
    pause(true)
    message(reason)
  }
  async function translate(text: string, continuous: boolean) {
    stop()
    const id = epoch.current
    const job = new AbortController()
    task.current = job
    setLine(text)
    setAnswer('')
    message('正在翻译…')
    try {
      const output = await infer(translatePrompt(text), job.signal)
      if (epoch.current !== id) return
      setAnswer(translation(output, text))
      if (continuous) listen()
      else rest('已暂停')
    } catch {
      if (id === epoch.current) rest('翻译失败，请检查 local-ai 或换个短句')
    }
  }
  function play() {
    const resume = !paused
    stop()
    const id = epoch.current
    const synth = window.speechSynthesis
    const lang = /[\u4e00-\u9fff]/.test(answer) ? 'zh' : 'en'
    const voice = synth?.getVoices().find((v) => v.localService && v.lang.toLowerCase().startsWith(lang))
    if (!voice) return rest('未安装对应的本机语音，请使用字幕')
    const u = new SpeechSynthesisUtterance(answer)
    u.voice = voice
    u.lang = voice.lang
    u.onend = () => {
      if (id === epoch.current) {
        speaking.current = false
        if (resume) listen()
        else rest('已暂停')
      }
    }
    u.onerror = () => {
      if (id === epoch.current) rest('朗读失败，请使用字幕')
    }
    message('正在朗读，收音已暂停')
    speaking.current = true
    synth.speak(u)
  }
  function listen() {
    typeMode(false)
    stop()
    pause(false)
    const id = epoch.current
    capture.current = beginCapture(
      '',
      (s) => {
        if (id !== epoch.current) return
        if (s.phase === 'error') rest(s.message)
        else message(s.partial || s.message)
      },
      (text) => {
        if (id === epoch.current) void translate(text, true)
      },
    )
  }
  useEffect(() => {
    listen()
    const blur = () => rest('已暂停')
    window.addEventListener('blur', blur)
    return () => {
      window.removeEventListener('blur', blur)
      stop()
    }
  }, [])
  return (
    <div className="lens-ask">
      <section className="assistant-caption interpreter">
        <button className="caption-close" aria-label="退出翻译" onClick={exit}>
          <X size={15} />
        </button>
        <small>中 ⇄ EN　{status}</small>
        {line && <div>{line}</div>}
        <p aria-live="polite">{answer || (!line ? '请轮流说普通话或英语 · L 退出' : '')}</p>
        <button onClick={() => (paused ? listen() : rest('已暂停'))}>{paused ? '继续收音' : '暂停'}</button>
        {answer && <button onClick={play}>朗读</button>}
        <button
          onClick={() => {
            rest('已暂停')
            typeMode(!keyboard)
          }}
        >
          文字
        </button>
        {keyboard && (
          <input
            autoFocus
            aria-label="输入待翻译的句子"
            maxLength={180}
            placeholder="输入短句，回车翻译"
            onFocus={() => rest('文字翻译')}
            onKeyDown={(e) => {
              e.stopPropagation()
              if (e.key === 'Escape') exit()
              if (e.key === 'Enter' && !e.nativeEvent.isComposing && e.currentTarget.value.trim()) {
                void translate(e.currentTarget.value.trim(), false)
                e.currentTarget.value = ''
              }
            }}
          />
        )}
      </section>
    </div>
  )
}
