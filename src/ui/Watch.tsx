import { useState } from 'react'
import { Aperture, Camera, Check, Crosshair, MapPin, RefreshCcw, X, BookOpen } from 'lucide-react'
import type { Simulator } from '../core/simulator'
import { type Destination, level } from '../core/mall'
import { exhibits, type Gallery } from '../core/ocean'
import { inRange } from '../core/observation'
import { figures, plaqueCode } from '../scene/seaGraphics'
import { Modal } from './visuals'
import './watch.css'
function Icon({ p }: { p: Gallery }) {
  return (
    <svg className="marine-icon" aria-hidden width={46} height={46} viewBox="0 0 100 100">
      <path
        d={figures[p.id]}
        stroke={p.color}
        strokeWidth={4.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  )
}

export function Finder({
  sim,
  close,
  open,
  album,
  capture,
}: {
  sim: Simulator
  close: () => void
  open: () => void
  album: () => void
  capture: () => void
}) {
  const f = sim.lens!
  const p = f.place
  const retry = (f.retry ?? 0) > sim.time
  if (f.shot)
    return (
      <div className="scrim print-scrim">
        <section role="dialog" aria-modal="true" aria-label="观测成功" className="marine-print">
          <div className="print-top">
            <Check size={19} />
            已收入观测手册{' '}
            <span>
              {sim.sightings.length} / {exhibits.length}
            </span>
            <button aria-label="关闭" className="icon" onClick={close}>
              <X size={19} />
            </button>
          </div>
          <img alt={'镜头里的' + p.subject} src={f.shot.image} />
          <h2>
            {p.subject}
            <span>
              {plaqueCode(p)} · {p.name}
            </span>
          </h2>
          <p>{p.note}</p>
          <footer>
            <button onClick={open}>
              <RefreshCcw size={15} />
              重拍
            </button>
            <button onClick={album}>
              <BookOpen size={16} />
              手册
            </button>
            <button onClick={close}>继续游览</button>
          </footer>
        </section>
      </div>
    )
  return (
    <div className="underwater-camera" aria-label="水下观测">
      <div className="camera-bounds" />
      <div className="camera-place">
        <Icon p={p} />
        <span>
          <small>
            {level(p.floor)} · {p.name}
          </small>
          <b>寻找{p.subject}</b>
        </span>
      </div>
      <button className="end-observation" onClick={close} aria-label="结束取景">
        <X size={18} />
        退出取景
      </button>
      <div className={'aim-ring' + (f.ready ? ' focused' : '')} data-locked={f.ready}>
        <Crosshair size={22} />
        <span aria-live="polite">{retry ? (f.miss ?? '还差一点，再试一次') : f.hint}</span>
      </div>
      <div className="optic-power" role="group" aria-label="变焦">
        {[1, 2, 3, 4].map((m) => (
          <button
            key={m}
            aria-pressed={f.zoom === m}
            title="变焦 · Z"
            onClick={() => {
              f.zoom = m
            }}
          >
            {m}×
          </button>
        ))}
      </div>
      <div className="camera-ctl">
        <button onClick={capture} aria-label="拍摄">
          <Camera size={26} />
        </button>
        <span>
          {sim.sightings.some((v) => v.id === p.id) ? '重拍将替换原图 · ' : ''}拖动或按方向键瞄准 · Z 变焦 ·
          空格拍摄
        </span>
      </div>
    </div>
  )
}

export function FieldBook({
  sim,
  go,
  close,
  open,
}: {
  sim: Simulator
  go: (d: Destination) => void
  close: () => void
  open: () => void
}) {
  const [selected, select] = useState<Gallery>()
  const image = sim.sightings.find((v) => v.id === selected?.id)?.image
  const near = inRange(sim)
  return (
    <Modal title="观测手册" dismiss={close} wide>
      <div className="observations">
        <div className="collection-text">
          <strong>
            <Aperture size={18} />
            {sim.sightings.length === exhibits.length ? '全馆观测完成' : '海洋生物'}　{sim.sightings.length} /{' '}
            {exhibits.length}
          </strong>
          <small>到展点按 F 取景，眼镜会自动记住到过的地方。</small>
        </div>
        {selected ? (
          <article className="subject-detail">
            {image ? (
              <img alt={selected.subject + '的观测照片'} src={image} />
            ) : (
              <div>
                <Icon p={selected} />
              </div>
            )}
            <h3>
              {selected.subject}{' '}
              <small>
                {level(selected.floor)} · {selected.name}
              </small>
            </h3>
            <p>{selected.note}</p>
            <footer>
              <button className="btn" onClick={() => select(undefined)}>
                返回手册
              </button>
              {selected === near ? (
                <button className="btn primary" onClick={open}>
                  <Camera size={17} />
                  开始取景
                </button>
              ) : (
                <button className="btn primary" onClick={() => go(selected)}>
                  <MapPin size={16} />
                  带我去这里
                </button>
              )}
            </footer>
          </article>
        ) : (
          [6, 7].map((floor) => (
            <section key={floor}>
              <h3>
                {level(floor)} · {floor === 6 ? '远洋与浅滩' : '幻彩与森林'}
              </h3>
              <div className="observation-cards">
                {exhibits
                  .filter((e) => e.floor === floor)
                  .map((p) => {
                    const shot = sim.sightings.find((i) => i.id === p.id)
                    return (
                      <button
                        key={p.id}
                        onClick={() => select(p)}
                        aria-label={(shot ? '已拍到' : '寻找') + p.subject}
                      >
                        <div>
                          {shot ? (
                            <>
                              <img src={shot.image} alt={p.subject} />
                              <Check size={16} />
                            </>
                          ) : (
                            <Icon p={p} />
                          )}
                          <span>{plaqueCode(p)}</span>
                        </div>
                        <b>{p.subject}</b>
                        <small>{p.name}</small>
                      </button>
                    )
                  })}
              </div>
            </section>
          ))
        )}
      </div>
    </Modal>
  )
}
