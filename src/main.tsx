import { useLayoutEffect, useReducer, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Check, LayoutGrid } from 'lucide-react'
import { level, levelsOf, type Destination } from './core/mall'
import type { Policy } from './core/route'
import { interpret, type Turn } from './core/dialogue'
import type { Mode } from './core/simulator'
import { persist, restore, restart, lastMall } from './core/storage'
import { ArcadeRound, nearMachine, type Machine, type PlayCue } from './core/arcade'
import { finish, addPrize, accept } from './core/passport'
import type { Line } from './core/npc'
import type { Neighbour } from './scene/crowd'
import { Journal, Controls } from './ui/Play'
import { Talk } from './ui/Talk'
import Stage from './ui/Stage'
import Dialogs, { type Sheet } from './ui/Dialogs'
import Ask from './ui/Ask'
import WindowActions from './ui/WindowActions'
import './styles.css'
import './ui/play.css'
import { useNarration } from './ui/Tour'
import { guideAction, guideResponse } from './core/tour'
import './ui/tour.css'
import { SymbolOfSea } from './ui/SeaMark'
import './ui/venue.css'
import { openLens, inRange } from './core/observation'
import { Finder, FieldBook } from './ui/Watch'
import './ui/aquatic.css'
import { useWarmSpeech } from './ui/Voice'
import { Optics, Guide, Hints, Location, OpticalMenu } from './ui/Optics'
import './ui/optics.css'

let audio: AudioContext | undefined
function activateAudio() {
  try {
    audio ??= new AudioContext()
    if (audio.state === 'suspended') void audio.resume()
  } catch {
    /* Local sound is optional. */
  }
}
function tone(success: boolean, cue?: PlayCue) {
  if (!audio || audio.state !== 'running') return
  const ctx = audio
  const notes = {
    start: [392, 493, 587],
    drop: [524, 392, 294],
    catch: [784, 988],
    miss: [262, 220],
    match: [659, 784, 988],
    win: [523, 659, 784, 1047],
    move: [330],
    flip: [587],
  }
  for (const [i, hz] of (cue ? notes[cue] : success ? [620, 930] : [640]).entries()) {
    const osc = ctx.createOscillator(),
      gain = ctx.createGain()
    const t = ctx.currentTime + i * 0.1
    osc.type = 'sine'
    osc.frequency.value = hz
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(cue === 'move' ? 0.017 : 0.06, t + 0.023)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.325)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(t)
    osc.stop(t + 0.35)
  }
}
function App() {
  const [sim, setSim] = useState(() => restore())
  useNarration(sim)
  useWarmSpeech()
  const [, update] = useReducer((n) => n + 1, 0)
  const [sheet, change] = useState<Sheet | null>(null)
  const [book, showBook] = useState(false)
  const [menu, setMenu] = useState(false)
  const [intro, introduce] = useState(true)
  useLayoutEffect(() => {
    const end = () => introduce(false)
    const timer = window.setTimeout(end, 7200)
    // Let keydown and button clicks finish before retiring the first-run hint.
    window.addEventListener('keyup', end, { once: true })
    window.addEventListener('click', end, { once: true })
    return () => {
      clearTimeout(timer)
      window.removeEventListener('keyup', end)
      window.removeEventListener('click', end)
    }
  }, [])
  const [quiet, setQuiet] = useState(false)
  const openText = () => {
    setMenu(false)
    focus(true)
  }
  const select = (target: Sheet | null) => {
    setMenu(false)
    change(target)
  }
  const switchQuiet = () => {
    setMenu(false)
    tell('')
    setQuiet((x) => !x)
  }
  const toggleAudio = () => {
    sim.settings.audio = !sim.settings.audio
    if (sim.settings.audio) {
      activateAudio()
      tone(true)
    }
    sim.onChange()
  }
  const [guest, meet] = useState<Neighbour | undefined>()
  const history = useRef(new Map<number, Line[]>())
  const play = (m: Machine) => {
    if (sim.transfer || sim.seated || nearMachine(sim.truth) !== m) return
    showBook(false)
    tell('')
    const g = new ArcadeRound(m, (++sim.book.rounds * 276337 + m.center.floor) >>> 0)
    g.onCue = (cue) => {
      // Keep the button state in the same React event as the accepted
      // action. The regular animation HUD updates at a lower rate.
      if (cue === 'drop' || cue === 'flip') update()
      if (sim.settings.audio) tone(false, cue)
    }
    g.onPrize = (id) => addPrize(sim, g, id)
    g.onFinish = () => finish(sim, g)
    sim.round = g
    g.onCue('start')
    sim.onChange()
  }
  const closeLens = () => {
    sim.lens = undefined
    update()
  }
  const find = () => {
    if (!openLens(sim)) return
    showBook(false)
    tell('')
    update()
  }
  const capture = () => {
    if (!sim.lens || sim.lens.shot) return
    sim.lens.request = true
  }
  const leave = () => {
    sim.round = undefined
    tell('')
    sim.onChange()
  }
  const [typing, focus] = useState(false),
    [message, tell] = useState('')
  const timer = useRef(0)
  const toast = (msg: string, kind?: 'passive') => {
    if (quiet && kind === 'passive') return
    tell(msg)
    clearTimeout(timer.current)
    if (sim.settings.audio) tone(msg.includes('记住'))
    timer.current = window.setTimeout(() => tell(''), 2900)
  }
  const go = (p: Destination, policy?: Policy) => {
    if (sim.transfer) {
      toast('请先完成换层')
      return
    }
    if (policy) sim.settings.policy = policy
    showBook(false)
    meet(undefined)
    if (sim.navigate(p)) change(null)
  }
  const switchVenue = () => {
    if (sim.transfer) return
    if (!persist(sim) && !window.confirm('无法暂存当前进度，仍然切换场馆？')) return
    const next = restore(sim.sea ? lastMall() : 'aquarium')
    // Keep the scene-specific route and simulation settings. Audio choices follow the wearer.
    next.settings.audio = sim.settings.audio
    next.settings.narration = sim.settings.narration
    history.current.clear()
    meet(undefined)
    showBook(false)
    focus(false)
    tell('')
    change(null)
    setSim(next)
    persist(next)
  }
  const start = (mode: Mode) => {
    persist(sim)
    const prev = mode === sim.mode ? sim : restore(mode)
    const next = restart(prev)
    history.current.clear()
    next.settings = { ...sim.settings }
    if (next.sea && next.settings.policy === 'escalator') next.settings.policy = 'fast'
    setSim(next)
    persist(next)
    tell('')
    change(null)
    focus(false)
  }
  const backtrack = () => {
    if (sim.backtrack()) {
      change(null)
      return true
    }
    toast('暂无可返回的行走轨迹')
    return false
  }
  function parseRequest(query: string, last?: Turn): Turn {
    const t = interpret(query, {
      last,
      pos: sim.pos,
      memory: sim.memory,
      goal: sim.goal,
      policy: sim.settings.policy,
      seated: sim.seated,
      chapter: sim.sea ? undefined : sim.book.chapter,
      onTour: sim.escort.pending,
      seatId: sim.availableSeat?.id,
      trailLength: sim.trail.length,
      remaining: sim.remaining,
    })
    if (sim.transfer && (t.guide || ['go', 'back', 'alias', 'policy'].includes(t.action ?? '')))
      return { say: '正在换层，请先到达出口。' }
    if (t.guide && t.guide !== 'join') t.say = guideResponse(t.guide, sim)
    return t
  }
  function ask(query: string, last?: Turn): Turn {
    const t = parseRequest(query, last)
    if (t.guide && !t.options?.length) {
      guideAction(t.guide, sim)
      if (t.guide === 'join') t.say = '我来带路。' + t.say
    }
    if (t.startQuest) accept(sim)
    if (t.action === 'go' && t.location) go(t.location, t.preference)
    if (t.action === 'sit' || t.action === 'stand') sim.rest(t.action === 'sit')
    if (t.action === 'back') {
      if (t.preference) sim.settings.policy = t.preference
      if (!backtrack()) return { say: '还没有行走轨迹。' }
    }
    if (t.action === 'stop') sim.cancel()
    if (t.action === 'pause') sim.pauseGuidance(true)
    if (t.action === 'resume') sim.pauseGuidance(false)
    if (t.action === 'policy' && t.preference) sim.setPolicy(t.preference)
    if (t.action === 'alias' && t.title && t.location) sim.addAlias(t.location.id, t.title)
    if (t.action === 'scan' && sim.reading)
      return { say: '刚刚识别到' + sim.reading.place.name + '。', location: sim.reading.place }
    update()
    return t
  }
  useLayoutEffect(() => {
    sim.onChange = () => {
      persist(sim)
      update()
    }
    sim.notify = toast
    sim.onFloor = update
  }, [sim, quiet])
  useLayoutEffect(() => {
    const activate = () => {
      if (sim.settings.audio) activateAudio()
    }
    const handle = (e: KeyboardEvent) => {
      if (e.isComposing || e.defaultPrevented || e.repeat) return
      if (menu && e.key === 'Escape') {
        e.preventDefault()
        setMenu(false)
        return
      }
      if (sim.lens) {
        if (e.key === 'Escape' || e.code === 'KeyF') {
          e.preventDefault()
          closeLens()
        } else if (!sim.lens.shot && e.code === 'KeyZ') {
          e.preventDefault()
          sim.lens.zoom = 1 + (sim.lens.zoom % 4)
          update()
        } else if (e.code === 'KeyJ') {
          closeLens()
          showBook(true)
        } else if (e.code === 'Space' || e.code === 'Enter') {
          if (e.code === 'Enter' && (e.target as Element).closest('button')) return
          e.preventDefault()
          if (sim.lens.shot) closeLens()
          else capture()
        }
        return
      }
      if (sim.round || guest || book) {
        if (e.key === 'Escape') {
          e.preventDefault()
          if (sim.round) leave()
          else if (guest) meet(undefined)
          else showBook(false)
        } else if (book && e.code === 'KeyJ') showBook(false)
        return
      }
      if (e.key === 'Escape') {
        if (typing) {
          focus(false)
          return
        }
        if (!document.pointerLockElement) change(sheet ? null : 'settings')
        return
      }
      if (
        e.code === 'KeyM' &&
        !sim.transfer &&
        !typing &&
        (!sheet || sheet === 'venues') &&
        !e.ctrlKey &&
        !e.altKey &&
        !e.metaKey &&
        !(e.target as Element).closest('input,textarea')
      ) {
        e.preventDefault()
        select(sheet ? null : 'venues')
        return
      }
      if (typing) return
      if (
        menu &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        ['KeyM', 'KeyB', 'KeyP', 'KeyH', 'KeyJ', 'KeyR', 'KeyT', 'KeyI'].includes(e.code)
      )
        setMenu(false)
      if (e.key === 'Tab' && !menu && (!sheet || sheet === 'memory')) {
        e.preventDefault()
        focus(false)
        change(sheet ? null : 'memory')
        return
      }
      if (
        typing ||
        sheet ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        (e.target as Element).closest('input,textarea')
      )
        return
      if (e.code === 'KeyI') switchQuiet()
      if (!sim.transfer && e.code === 'KeyB') change('guide')
      if (!sim.transfer && e.code === 'KeyN' && sim.escort.pending) {
        const message = guideResponse('next', sim)
        if (!guideAction('next', sim)) toast(message)
      }
      if (e.code === 'KeyP' && !sim.transfer) change('feedback')
      if (e.code === 'KeyH') change('help')
      if (e.code === 'KeyJ' && !sim.transfer) showBook(true)
      if (e.code === 'KeyR') backtrack()
      if (e.code === 'KeyT') change('destinations')
    }
    window.addEventListener('keydown', handle)
    window.addEventListener('keydown', activate)
    window.addEventListener('pointerdown', activate)
    return () => {
      window.removeEventListener('keydown', handle)
      window.removeEventListener('keydown', activate)
      window.removeEventListener('pointerdown', activate)
    }
  })
  const portal = sim.landing
  const lift = sim.lift?.port.key === portal?.key ? sim.lift : undefined
  const available = sim.availableSeat
  const exhibit = inRange(sim)
  const machine = !sim.moving && !sim.transfer && !sim.seated ? nearMachine(sim.truth) : undefined
  const transferNear = portal && !available && (!sim.moving || portal.kind === 'escalator' || !!lift)
  const busy = !!sheet || menu || book
  const clear = !busy && !typing && !quiet && !sim.transfer
  return (
    <main
      className={'wearable' + (sim.sea ? ' aquatic' : '') + (quiet ? ' quiet' : '')}
      onClickCapture={(event) => {
        if (event.detail)
          (event.target as Element)
            .closest<HTMLButtonElement>('button.window-action, button.optical-action, button.menu-trigger')
            ?.blur()
      }}
    >
      <Stage
        key={sim.mode}
        {...{ sim, update, meet, play, find }}
        quiet={quiet}
        onShutter={(ok) => {
          if (sim.settings.audio) tone(ok, ok ? 'catch' : 'miss')
        }}
        talking={guest}
        blocked={busy || typing || !!guest || !!sim.round || !!sim.lens?.shot}
        paused={busy || !!sim.lens?.shot}
      />
      <Optics />
      {!guest && !sim.round && !sim.lens && (
        <div className="optic-hud" aria-label="眼镜抬头显示">
          {!sheet && !book && !sim.transfer && !typing && (
            <button
              className="menu-trigger"
              aria-label="眼镜菜单"
              aria-expanded={menu}
              title="眼镜菜单"
              onClick={() => setMenu(!menu)}
            >
              <LayoutGrid size={19} />
            </button>
          )}
          {clear && <Location sim={sim} open={() => change('lab')} />}
          {clear && <Guide sim={sim} change={change} ask={openText} />}
          {message && !typing && !busy && (
            <div key={message} role="status" className="optical-toast">
              <Check size={16} />
              {message}
            </div>
          )}
          {clear && transferNear && portal.kind === 'escalator' && (
            <span className="optical-action" style={{ pointerEvents: 'none' }}>
              {sim.truth.floor === 5
                ? '左侧下行'
                : sim.truth.floor === 0
                  ? '右侧上行'
                  : '左侧下行 · 右侧上行'}
              　走入即可搭乘
            </span>
          )}
          {clear && transferNear && portal.kind === 'lift' && !exhibit && !machine && (
            <div className="optical-action lift-action" data-inside={!!lift?.crossing}>
              {!lift || lift.closing ? (
                <>
                  <span>{portal.name}</span>
                  {levelsOf(sim.truth.floor).includes(sim.truth.floor + 1) && (
                    <button aria-label="呼叫上行直梯" onClick={() => sim.callLift(1)}>
                      ▲ 上行
                    </button>
                  )}
                  {levelsOf(sim.truth.floor).includes(sim.truth.floor - 1) && (
                    <button aria-label="呼叫下行直梯" onClick={() => sim.callLift(-1)}>
                      ▼ 下行
                    </button>
                  )}
                </>
              ) : (
                <span role="status">
                  {lift.wait > 0
                    ? (lift.direction > 0 ? '上行' : '下行') + '已呼叫 · 请稍候'
                    : !lift.ready
                      ? '正在开门'
                      : lift.arrived
                        ? '已到站 · 请走出直梯'
                        : lift.inside
                          ? '点击轿厢内的楼层按钮' +
                            (sim.suggestedFloor != null && !sim.guidancePaused
                              ? ' · ' + level(sim.suggestedFloor)
                              : '')
                          : '门已开 · 请走进直梯'}
                </span>
              )}
            </div>
          )}
          {clear && exhibit && (
            <button className="optical-action" onClick={find}>
              <SymbolOfSea id={exhibit.id} size={23} /> 取景 · {exhibit.subject} <kbd>F</kbd>
            </button>
          )}
          {clear && machine && (
            <button className="optical-action" onClick={() => play(machine)}>
              <kbd>F</kbd> 玩{machine.door.name}
            </button>
          )}
          {clear && available && !machine && !exhibit && (
            <button className="optical-action" onClick={() => sim.rest()}>
              <kbd>F</kbd> {sim.seated ? '起身' : '坐下休息'} · {available.name}
            </button>
          )}
          {intro &&
            !sim.goal &&
            !sim.reached &&
            !busy &&
            !typing &&
            !quiet &&
            !sim.transfer &&
            !exhibit &&
            !machine &&
            !available &&
            !transferNear && <Hints help={() => change('help')} />}
          <Ask
            key={sim.mode}
            sim={sim}
            ask={ask}
            quiet={quiet}
            blocked={busy || !!sim.transfer}
            typing={typing}
            focus={focus}
          />
        </div>
      )}
      {menu && (
        <OpticalMenu
          {...{ sim, quiet, switchQuiet }}
          change={select}
          close={() => setMenu(false)}
          showBook={() => {
            setMenu(false)
            showBook(true)
          }}
          audio={toggleAudio}
          ask={openText}
        />
      )}
      {sim.lens && (
        <Finder
          sim={sim}
          close={closeLens}
          album={() => {
            closeLens()
            showBook(true)
          }}
          open={find}
          capture={capture}
        />
      )}
      {book &&
        (sim.sea ? (
          <FieldBook sim={sim} go={go} open={find} close={() => showBook(false)} />
        ) : (
          <Journal {...{ sim, play, go }} near={machine} close={() => showBook(false)} />
        ))}
      {sim.round && (
        <Controls
          sim={sim}
          game={sim.round}
          leave={leave}
          again={play}
          journal={() => {
            leave()
            showBook(true)
          }}
        />
      )}
      {guest && (
        <Talk sim={sim} person={guest} history={history.current} close={() => meet(undefined)} go={go} />
      )}
      {sheet && <Dialogs {...{ sim, sheet, change, update, start, go, backtrack, switchVenue }} />}
      <WindowActions sim={sim} />
    </main>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
