import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { ArrowUp, Mic, MoveUpRight, X } from 'lucide-react'
import { level } from '../core/mall'
import { needsTravelChoice, type Turn } from '../core/dialogue'
import { policies, policyNames } from '../core/route'
import type { Simulator } from '../core/simulator'
import { useSpeech, Voice } from './Voice'
import { chooseRide, uncertainRide } from '../speech/lexicon'
interface Props {
  sim: Simulator
  ask: (q: string, last?: Turn) => Turn
  preview: (q: string, last?: Turn) => Turn
  blocked: boolean
  quiet: boolean
  typing: boolean
  focus: (b: boolean) => void
}
function describeRequest(t: Turn) {
  if (t.action === 'policy' && t.preference) return '换层方式 · ' + policyNames[t.preference]
  if (t.action === 'go' && t.location)
    return (
      (t.guide === 'join' ? '导游陪同前往 ' : t.startQuest ? '开始寻宝，前往 ' : '前往 ') +
      level(t.location.floor) +
      ' ' +
      t.location.name +
      ' · ' +
      policyNames[t.preference ?? 'fast']
    )
  if (t.action === 'sit') return '在旁边的空位坐下'
  if (t.action === 'stand') return '从座位起身'
  if (t.action === 'stop') return '结束当前导航'
  if (t.action === 'back') return '沿来时路线返回起点'
  if (t.action === 'resume') return '继续当前导航'
  if (t.action === 'pause') return '暂停路线提示'
  if (t.action === 'where') return t.location ? '查询 ' + t.location.name + ' 的信息' : '查询当前位置'
  if (t.action === 'list') return '查询已去过的地点'
  if (t.options?.length) return '匹配到 ' + t.options.length + ' 个地点，确认后选择'
  if (t.action === 'alias') return '将这里命名为「' + t.title + '」'
  return t.say
}

export default function Ask({ sim, ask, preview, blocked, quiet, typing, focus }: Props) {
  const [draft, write] = useState('')
  const [last, reply] = useState<Turn>()
  const [visible, reveal] = useState(false)
  const [spoken, review] = useState<false | 'heard' | 'edited'>(false)
  const area = useRef<HTMLDivElement>(null),
    input = useRef<HTMLInputElement>(null)
  const speech = useSpeech(sim.pos.floor, sim.sea, (text) => {
    review('heard')
    write(text)
    focus(true)
  })
  const ambiguous = spoken === 'heard' && (needsTravelChoice(draft) || uncertainRide(draft))
  const pending = typing && spoken && draft.trim() && !speech.status ? preview(draft, last) : undefined
  const options = visible ? last?.options : undefined
  const close = () => {
    speech.close()
    if (spoken) {
      review(false)
      write('')
    }
    reveal(false)
    input.current?.blur()
    focus(false)
  }
  function text() {
    speech.close()
    if (!options) reveal(false)
    focus(true)
    input.current?.focus()
  }
  function dictate() {
    if (speech.busy) {
      speech.finish()
      return
    }
    focus(true)
    reveal(false)
    speech.begin()
  }
  useLayoutEffect(() => {
    if (typing && !speech.status && !blocked) input.current?.focus()
  }, [typing, speech.status, blocked])
  useEffect(() => {
    // Hide an earlier answer immediately. An explicit new request can still
    // open its own preview or reply while hints are suppressed.
    if (quiet) reveal(false)
  }, [quiet])
  useEffect(() => {
    if (blocked) close()
  }, [blocked])
  useEffect(() => {
    if (!sim.memory.length) {
      reply(undefined)
      reveal(false)
    }
  }, [sim.memory])
  useEffect(() => {
    if (!visible || !last || options?.length || typing) return
    const t = window.setTimeout(() => reveal(false), last.action === 'go' ? 2600 : 6200)
    return () => clearTimeout(t)
  }, [visible, last, options, typing])
  useLayoutEffect(() => {
    const check = (e: Event) => {
      if ((typing || visible) && !area.current?.contains(e.target as Node)) close()
    }
    const hotkey = (e: globalThis.KeyboardEvent) => {
      if (blocked || e.defaultPrevented || e.isComposing || e.ctrlKey || e.altKey || e.metaKey || e.repeat)
        return
      if (e.key === 'Escape' && (typing || visible)) {
        e.preventDefault()
        close()
        return
      }
      if ((e.target as Element).closest('input,textarea,select,[contenteditable]')) return
      if (e.key === 'Enter' || e.key === '/') {
        if (e.key === 'Enter' && (e.target as Element).closest('button:focus-visible')) return
        e.preventDefault()
        if (!speech.busy) text()
      } else if (e.code === 'KeyV') {
        e.preventDefault()
        dictate()
      }
    }
    document.addEventListener('pointerdown', check)
    document.addEventListener('keydown', hotkey)
    return () => {
      document.removeEventListener('pointerdown', check)
      document.removeEventListener('keydown', hotkey)
    }
  })
  const send = (raw: string) => {
    const q = raw.trim()
    if (!q || speech.busy || ambiguous) return
    const t = ask(q, last)
    review(false)
    write('')
    reply(t)
    reveal(true)
    if (t.options?.length) {
      focus(true)
      input.current?.focus()
    } else {
      input.current?.blur()
      focus(false)
    }
  }
  const key = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing) return
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      close()
    } else if (e.key === 'Enter') {
      e.preventDefault()
      send(draft)
    }
  }
  if (blocked) return null
  return (
    <div ref={area} className="lens-ask">
      {!typing && (
        <button
          className="mic-dock"
          onClick={dictate}
          aria-label="中文语音输入"
          title="语音问路 · V　打字 · Enter"
        >
          <Mic size={22} />
        </button>
      )}
      {speech.status ? (
        <Voice speech={speech} close={close} keyboard={text} />
      ) : (
        <>
          {((visible && last) || pending) && (
            <div className={'assistant-caption' + (typing ? ' editing' : '')}>
              {!typing && (
                <button className="caption-close" onClick={close} aria-label="收起助手">
                  <X size={15} />
                </button>
              )}
              {pending ? (
                <>
                  <small>{ambiguous ? '请核对换层要求' : '听写预览 · 核对后按回车确认'}</small>
                  <p aria-live="polite">
                    {ambiguous ? '请先选择换层方式，或修改听写文字。' : describeRequest(pending)}
                  </p>
                  {(ambiguous ||
                    pending.action === 'policy' ||
                    (!pending.guide && !pending.action && !pending.options && draft.length <= 5)) && (
                    <div className="review-policies" aria-label="修改换层方式">
                      {policies
                        .filter((p) => !sim.sea || p !== 'escalator')
                        .map((p) => (
                          <button
                            key={p}
                            aria-pressed={!ambiguous && pending.preference === p}
                            onClick={() => {
                              review('edited')
                              write(ambiguous ? chooseRide(draft, policyNames[p]) : policyNames[p])
                              input.current?.focus()
                            }}
                          >
                            {policyNames[p]}
                          </button>
                        ))}
                    </div>
                  )}
                </>
              ) : (
                last && (
                  <>
                    <p aria-live="polite">{last.say}</p>
                    {!!options?.length && (
                      <div className="options">
                        {options.map((p, i) => (
                          <button key={p.id} onClick={() => send('第' + (i + 1) + '个')}>
                            <em>{i + 1}</em>
                            <span>{p.name}</span>
                            {level(p.floor)}
                            <MoveUpRight size={14} />
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                )
              )}
            </div>
          )}
          {typing && (
            <div className="ask-box">
              <button
                onClick={dictate}
                aria-label={spoken ? '重新听写' : '中文语音输入'}
                title={spoken ? '重新听写' : '中文语音输入'}
              >
                <Mic size={19} />
              </button>
              <input
                ref={input}
                value={draft}
                autoComplete="off"
                maxLength={120}
                aria-label="用自然语言导航"
                placeholder={sim.sea ? '想去看什么？比如“带我去看海龟”' : '想去哪里？比如“去二楼书店”'}
                onKeyDown={key}
                onChange={(e) => {
                  if (spoken) review(e.target.value ? 'edited' : false)
                  write(e.target.value)
                }}
              />
              <button
                className="ask-send"
                disabled={!draft.trim() || ambiguous}
                aria-label="发送指令"
                onClick={() => send(draft)}
              >
                <ArrowUp size={19} />
              </button>
              <button onClick={close} aria-label="收起输入">
                <X size={17} />
              </button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
