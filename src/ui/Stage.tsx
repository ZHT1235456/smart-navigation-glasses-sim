import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from 'react'
import { ArrowUp } from 'lucide-react'
import { landmarkVisit, landmarkThumbnail } from '../scene/arrival'
import { SceneView } from '../scene/view'
import { closestPortal, wrap, allFloors as floors, level } from '../core/mall'
import { nearMachine, type Machine } from '../core/arcade'
import { discover } from '../core/passport'
import { collect, inRange } from '../core/observation'
import type { Neighbour } from '../scene/crowd'
import { identity } from '../core/npc'
import { centered, consistent } from '../vision/observe'
import { ViewFinder, inFrame } from '../vision/views'
import type { Reading } from '../core/memory'
import { persist } from '../core/storage'
import type { Simulator } from '../core/simulator'

interface Props {
  sim: Simulator
  blocked: boolean
  paused: boolean
  update: () => void
  quiet: boolean
  meet: (visitor: Neighbour) => void
  play: (machine: Machine) => void
  find: () => void
  onShutter: (ok: boolean) => void
  talking?: Neighbour
}
const AXES = ['w', 'a', 's', 'd', 'q', 'e', 'shift', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright']
interface Stick {
  id: number
  x: number
  y: number
  right: number
  forward: number
}
function direction(k: Set<string>, yaw: number, stick: Stick | null) {
  const forward =
    Number(k.has('w') || k.has('arrowup')) - Number(k.has('s') || k.has('arrowdown')) + (stick?.forward ?? 0)
  const right = Number(k.has('d')) - Number(k.has('a')) + (stick?.right ?? 0)
  return {
    x: Math.cos(yaw) * right + Math.sin(yaw) * forward,
    z: Math.sin(yaw) * right - Math.cos(yaw) * forward,
  }
}
export default function Stage(props: Props) {
  const { sim, blocked } = props
  const host = useRef<HTMLDivElement>(null),
    canvas = useRef<HTMLCanvasElement>(null),
    pad = useRef<HTMLDivElement>(null)
  const view = useRef<SceneView | null>(null),
    keys = useRef(new Set<string>())
  const [fallback, fail] = useState(false)
  const [visitor, near] = useState<Neighbour | undefined>()
  const live = useRef(props),
    drag = useRef<{ id: number; x: number; y: number } | null>(null),
    stick = useRef<Stick | null>(null)
  function release() {
    keys.current.clear()
    stick.current = drag.current = null
    if (pad.current) pad.current.hidden = true
  }
  useLayoutEffect(() => {
    live.current = props
  })
  useLayoutEffect(() => {
    if (blocked) {
      release()
      if (document.pointerLockElement) document.exitPointerLock()
    }
  }, [blocked])
  useEffect(() => {
    try {
      view.current = new SceneView(canvas.current!, host.current!)
      if (sim.sea) view.current.vertical = 0.074
    } catch (error) {
      console.error(error)
      fail(true)
    }
    const v = view.current
    let frame = 0,
      now = performance.now(),
      ui = now,
      saved = now,
      scanned = 0,
      busy = false,
      reported = false
    let reflect: boolean | undefined,
      history = ''
    let attempted: ReturnType<typeof landmarkVisit>
    let active = true
    const finder = new ViewFinder()
    finder.warm()
    const see = (next: number, drawn: boolean) => {
      if (
        !v ||
        sim.lift?.crossing ||
        sim.transfer ||
        sim.seat ||
        sim.round ||
        sim.lens ||
        live.current.talking
      ) {
        finder.reset()
        if (sim.reading?.source === 'view') sim.reading = undefined
        return
      }
      if (busy) return
      const pitch = v.vertical - 0.067
      const current = sim.reading
      if (
        current &&
        !(current.source === 'view'
          ? inFrame(current.place, sim.pos, sim.yaw, pitch)
          : centered(current.place, sim.pos, sim.yaw))
      )
        sim.reading = undefined
      if (next - scanned < 465) return
      const pose = [
        sim.truth.floor,
        sim.truth.x.toFixed(2),
        sim.truth.z.toFixed(2),
        sim.yaw.toFixed(2),
        v.vertical.toFixed(2),
      ].join(',')
      if (history === pose && sim.reading && sim.reading.source !== 'view' && next - scanned < 2400) {
        if (sim.reading) sim.reading.time = sim.time
        return
      }
      scanned = next
      history = pose
      // Read actual rendered pixels before the WebGL drawing buffer is cleared.
      // A view can identify a stop, but has no metric offset for the tracker.
      let scene: Reading | undefined
      if (drawn && !sim.moving && !drag.current && !live.current.blocked) {
        try {
          const hit = finder.observe(
            v.renderer.domElement,
            v.verticalFov,
            sim.pos,
            sim.yaw,
            pitch,
            next / 1000,
          )
          if (hit) {
            const needsPhoto = !sim.memory.find((m) => m.id === hit.place.id)?.photo
            scene = {
              ...hit,
              time: sim.time,
              source: 'view',
              image: needsPhoto ? landmarkThumbnail(v.renderer.domElement) : undefined,
            }
          }
        } catch {
          finder.reset()
        }
      } else finder.reset()
      const fallback = () => {
        if (
          !active ||
          sim.lift?.crossing ||
          sim.transfer ||
          sim.lens ||
          sim.round ||
          sim.seat ||
          live.current.talking
        )
          return
        sim.reading = undefined
        if (!scene || !inFrame(scene.place, sim.pos, sim.yaw, v.vertical - 0.067)) return
        if (sim.observe(scene)) live.current.update()
      }
      if (!floors[sim.pos.floor].some((p) => centered(p, sim.pos, sim.yaw))) {
        fallback()
        return
      }
      busy = true
      v.scan()
        .then((r) => {
          if (
            !active ||
            sim.lift?.crossing ||
            sim.transfer ||
            sim.lens ||
            sim.round ||
            sim.seat ||
            live.current.talking
          )
            return
          if (!r.fix || !r.place || sim.pos.floor !== r.place.floor) return fallback()
          const anchor = r.place
          if (!consistent(sim.tracker, sim.yaw, anchor, r.fix)) return fallback()
          if (
            !sim.observe(
              { score: r.score, place: anchor, image: sim.sea ? undefined : r.image, time: sim.time },
              r.fix,
            )
          )
            return fallback()
          live.current.update()
        })
        .catch(() => {
          fallback()
          if (active && !reported && !scene) {
            reported = true
            sim.notify('视觉识别暂不可用，保留停留记忆')
          }
        })
        .finally(() => {
          busy = false
        })
    }
    const frameTick = (next: number) => {
      const state = live.current,
        k = keys.current
      const dt = Math.min(0.18, Math.max(0, (next - now) / 1000))
      now = next
      const awake = !state.paused && !document.hidden
      if (awake) {
        if (v) sim.escort.fitToView(v.halfView)
        const angle =
          Number(k.has('e') || k.has('arrowright') || (sim.lens && k.has('d'))) -
          Number(k.has('q') || k.has('arrowleft') || (sim.lens && k.has('a')))
        if (angle && !state.blocked && (!sim.transfer || sim.lift?.crossing)) {
          sim.yaw = wrap(sim.yaw + angle * dt * (sim.lens ? 0.825 / sim.lens.zoom : 1.923))
        }
        if (!state.blocked && sim.lens && v) {
          const tilt = Number(k.has('s') || k.has('arrowdown')) - Number(k.has('w') || k.has('arrowup'))
          if (tilt) v.rotate(sim, 0, tilt * dt * 242)
        }
        const dir =
          sim.lens || state.blocked || sim.transfer ? undefined : direction(k, sim.yaw, stick.current)
        const pace = k.has('shift') ? 2.31 : 1.18
        // Clock scaling affects the environment and waits, never the wearer's stride.
        const duration =
          dt * (sim.round || sim.lens || state.talking || dir?.x || dir?.z ? 1 : sim.settings.speed)
        sim.round?.tick(dt)
        const n = Math.max(1, Math.ceil(duration / 0.05))
        for (let i = 0; i < n; i++) sim.tick(duration / n, dir, dt / n, pace)
        if (dir && sim.transfer) release()
        if (!sim.sea) discover(sim)
      }
      if (v) {
        if (reflect !== sim.settings.reflection) {
          reflect = sim.settings.reflection
          v.reflect(reflect)
        }
        v.talkTo(state.talking?.index ?? -1)
        const drawn = v.render(
          sim,
          state.quiet || state.talking || sim.lens || sim.guidancePaused ? [] : sim.route,
        )
        if (sim.lens && awake && !state.blocked) {
          const lens = sim.lens
          let photo: string | undefined
          try {
            photo = v.frameSubject(sim)
          } catch {
            lens.ready = false
            lens.hint = '暂时无法保存画面'
          }
          if (lens.request) {
            lens.request = false
            const success = !!photo && collect(sim, photo)
            if (!success) {
              lens.miss = lens.ready ? '无法保存画面，请重试' : lens.hint
              lens.retry = sim.time + 0.95
            }
            state.onShutter(success)
            state.update()
          }
        }
        if (drawn && awake && !state.blocked && !state.talking && !drag.current) {
          const visit = landmarkVisit(sim, v.vertical - 0.067)
          if (visit && visit !== attempted) {
            attempted = visit
            try {
              const photo = landmarkThumbnail(v.renderer.domElement)
              if (photo) visit.photo = photo
            } catch {
              // A lost canvas or an unavailable image encoder must not interrupt navigation.
            }
          }
        }
        if (awake) see(next, drawn)
        else finder.reset()
      }
      if (
        next - ui >
        (sim.round || sim.lens
          ? 56
          : sim.moving || k.size || sim.detector.elapsed || stick.current
            ? 95
            : 197)
      ) {
        ui = next
        const guest =
          !state.blocked && !state.quiet && !sim.moving && !sim.lift?.crossing && !sim.lens
            ? v?.neighbour(sim)
            : undefined
        near((old) => (old?.seed === guest?.seed ? old : guest))
        state.update()
      }
      if (next - saved > 4000) {
        saved = next
        if (!persist(sim) && !reported) {
          reported = true
          sim.notify('本机存储不可用，记录只保留至关闭')
        }
      }
      frame = requestAnimationFrame(frameTick)
    }
    frame = requestAnimationFrame(frameTick)
    const down = (ev: KeyboardEvent) => {
      const state = live.current,
        k = ev.key.toLowerCase()
      if (
        state.blocked ||
        ev.isComposing ||
        ev.ctrlKey ||
        ev.altKey ||
        ev.metaKey ||
        (ev.target as Element).closest('input,textarea,[contenteditable]')
      )
        return
      if (AXES.includes(k)) {
        ev.preventDefault()
        if (
          !ev.repeat &&
          (!sim.transfer || (sim.lift?.crossing && ['q', 'e', 'arrowleft', 'arrowright'].includes(k)))
        )
          keys.current.add(k)
      }
      if (sim.lens) return
      if (!ev.repeat && k === 'c' && !sim.lift?.crossing && !sim.transfer && !sim.moving) {
        const person = v?.neighbour(sim)
        if (person) state.meet(person)
        else sim.notify(sim.settings.crowd ? '靠近一位路人，面向对方按 C' : '请先在设置中开启客流')
        return
      }
      if (!ev.repeat && k === 'f' && !sim.moving && !sim.transfer && !sim.seated) {
        if (inRange(sim)) {
          ev.preventDefault()
          state.find()
          return
        }
        const machine = nearMachine(sim.truth)
        if (machine) {
          ev.preventDefault()
          state.play(machine)
          return
        }
      }
      if (!ev.repeat && k === 'f' && sim.availableSeat) {
        ev.preventDefault()
        sim.rest()
        return
      }
      if (!ev.repeat && sim.lift?.inside && /^[0-5]$/.test(k) && !sim.transfer) {
        if (sim.pressFloor(Number(k) + (sim.sea ? 5 : 0))) release()
      }
    }
    const up = (ev: KeyboardEvent) => keys.current.delete(ev.key.toLowerCase())
    const blur = () => {
      release()
      persist(sim)
    }
    const lockMove = (ev: MouseEvent) => {
      if (!v || live.current.blocked || (sim.transfer && !sim.lift?.crossing) || !document.pointerLockElement)
        return
      v.rotate(sim, ev.movementX, ev.movementY)
    }
    const loss = (e: Event) => {
      e.preventDefault()
      fail(true)
    }
    const restore = () => {
      if (v) {
        v.refresh()
        v.renderer.shadowMap.needsUpdate = true
        fail(false)
      }
    }
    const el = canvas.current!
    el.addEventListener('webglcontextlost', loss)
    el.addEventListener('webglcontextrestored', restore)
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', blur)
    window.addEventListener('pagehide', blur)
    document.addEventListener('visibilitychange', blur)
    window.addEventListener('mousemove', lockMove)
    return () => {
      active = false
      cancelAnimationFrame(frame)
      v?.destroy()
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', blur)
      window.removeEventListener('pagehide', blur)
      document.removeEventListener('visibilitychange', blur)
      release()
      window.removeEventListener('mousemove', lockMove)
      el.removeEventListener('webglcontextlost', loss)
      el.removeEventListener('webglcontextrestored', restore)
    }
  }, [sim])
  function move(e: PointerEvent<HTMLCanvasElement>) {
    if (sim.round && e.buttons === 1) view.current?.pickGame(e.clientX, e.clientY, false)
    if (blocked) return
    const s = stick.current
    if (s && s.id === e.pointerId) {
      const x = e.clientX - s.x,
        y = e.clientY - s.y
      const length = Math.hypot(x, y)
      const scale = Math.max(0, Math.min(1, (length - 7) / 35)) / Math.max(1, length)
      s.right = x * scale
      s.forward = -y * scale
      pad.current!.style.setProperty('--stick-x', s.right * 34 + 'px')
      pad.current!.style.setProperty('--stick-y', -s.forward * 34 + 'px')
      return
    }
    const d = drag.current
    if (
      !d ||
      d.id !== e.pointerId ||
      !view.current ||
      document.pointerLockElement ||
      (sim.transfer && !sim.lift?.crossing)
    )
      return
    const dx = e.clientX - d.x,
      dy = e.clientY - d.y
    if (dx === 0 && dy === 0) return
    view.current.rotate(sim, dx, dy)
    d.x = e.clientX
    d.y = e.clientY
  }
  function releasePointer(e: PointerEvent<HTMLCanvasElement>) {
    if (drag.current?.id === e.pointerId) drag.current = null
    if (stick.current?.id === e.pointerId) {
      stick.current = null
      pad.current!.hidden = true
    }
  }
  return (
    <div className="stage" ref={host}>
      <canvas
        ref={canvas}
        aria-label={sim.sea ? '第一人称水族馆' : '第一人称商场'}
        onPointerDown={(e) => {
          if (sim.round) view.current?.pickGame(e.clientX, e.clientY, true)
          if (blocked) return
          if (sim.lens && document.pointerLockElement) {
            sim.lens.request = true
            return
          }
          if ((sim.transfer && !sim.lift?.crossing) || (e.pointerType === 'mouse' && e.button !== 0)) return
          if (sim.landing?.kind === 'lift' && view.current?.pressLift(sim, e.clientX, e.clientY)) {
            release()
            return
          }
          const id = e.pointerId,
            x = e.clientX,
            y = e.clientY
          if (!sim.lens && e.pointerType === 'touch' && x < window.innerWidth * 0.46) {
            if (stick.current) return
            stick.current = { id, x, y, right: 0, forward: 0 }
            const el = pad.current!
            el.style.cssText = 'left:' + x + 'px;top:' + y + 'px'
            el.hidden = false
          } else {
            if (drag.current) return
            drag.current = { id, x, y }
          }
          e.currentTarget.setPointerCapture(e.pointerId)
        }}
        onPointerMove={move}
        onWheel={(e) => {
          if (!sim.lens || sim.lens.shot || !e.deltaY) return
          sim.lens.zoom = Math.min(4, Math.max(1, sim.lens.zoom - Math.sign(e.deltaY)))
          props.update()
        }}
        onPointerCancel={releasePointer}
        onLostPointerCapture={releasePointer}
        onPointerUp={releasePointer}
        onContextMenu={(e) => e.preventDefault()}
        onDoubleClick={(e) => {
          if (
            !matchMedia('(pointer:coarse)').matches &&
            e.button === 0 &&
            !blocked &&
            canvas.current?.requestPointerLock
          ) {
            const result = canvas.current.requestPointerLock()
            result?.catch(() => sim.notify('当前环境可按住鼠标拖动视角'))
          }
        }}
      />
      <div className="stick" ref={pad} hidden>
        <i />
      </div>
      {fallback && (
        <div className="render-failure">三维画面暂不可用。请检查 WebGL 2 支持后重新打开应用。</div>
      )}
      {visitor &&
        !props.quiet &&
        !sim.lens &&
        !sim.moving &&
        !blocked &&
        !sim.transfer &&
        sim.settings.crowd && (
          <button
            className="interact-person optical-action"
            onClick={() => {
              const p = view.current?.neighbour(sim)
              if (p) props.meet(p)
              else sim.notify('对方走远了，向前走两步再试试')
            }}
          >
            <kbd>C</kbd> 和{identity(visitor).name}聊天
          </button>
        )}
      {sim.transfer && (
        <div className="ride-screen">
          <div className="ride-status glass">
            <ArrowUp
              size={24}
              style={{ transform: sim.transfer.to.floor > sim.pos.floor ? '' : 'rotate(180deg)' }}
            />
            <small>{closestPortal(sim.transfer.to).name} · 换层中</small>
            <b>
              {level(sim.pos.floor)} → {level(sim.transfer.to.floor)}
            </b>
            <progress max={sim.transfer.total} value={sim.transfer.total - sim.transfer.left} />
            <span>{Math.ceil(sim.transfer.left)} 秒</span>
          </div>
        </div>
      )}
    </div>
  )
}
