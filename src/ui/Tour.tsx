import { useEffect, useState } from 'react'
import { ChevronRight, MapPin, Route, CircleCheck, ArrowRight, Volume2, VolumeX } from 'lucide-react'
import { catalogue as byId, level, type Destination } from '../core/mall'
import { itinerary, guideAction, guideResponse, story, here, type GuideOrder } from '../core/tour'
import type { Simulator } from '../core/simulator'
import { Modal, Switch } from './visuals'
import { SymbolOfSea } from './SeaMark'
import { galleries } from '../core/ocean'
import { inTrial, trialHint, trialMemory } from '../core/feedback'
import { guideSuits, type GuideSuit } from '../core/escort'

const armour = {
  falcon: '猎隼的短喙与赤金飞羽',
  manta: '蝠鲼的弧形翼鳍与星点背纹',
  alloy: '雪鸮的面盘与银白覆羽',
}

export function Helm({ size = 22 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M6 12 8 7 13 4H19L24 7 26 12M6 15 7 22 13 28H19L25 22 26 15" strokeWidth="2.45" />
      <path d="m2 8 14 6 14-6-5 10-9 2-9-2z" fill="currentColor" strokeWidth="1.45" />
      <path d="m12 24 4-1.5L20 24" strokeWidth="2.35" />
    </svg>
  )
}

function narrator() {
  if (typeof window === 'undefined' || !window.speechSynthesis) return
  return window.speechSynthesis.getVoices().find((v) => v.localService && /^zh(?:-|_|$)/i.test(v.lang))
}
export function useNarration(s: Simulator) {
  const visit = s.escort.active && s.settings.narration && s.settings.audio && s.reached
  useEffect(() => {
    if (!visit) return
    let spoken = false
    const timer = window.setTimeout(() => {
      const voice = narrator()
      if (!voice || s.reached !== visit || !s.escort.active) return
      const line = new SpeechSynthesisUtterance(visit.name + '。' + story(visit))
      line.voice = voice
      line.lang = voice.lang
      line.rate = 1.02
      spoken = true
      window.speechSynthesis.speak(line)
    }, 870)
    return () => {
      clearTimeout(timer)
      if (spoken) window.speechSynthesis.cancel()
    }
  }, [visit, s])
}

export function GuideMenu({ s, close }: { s: Simulator; close: () => void }) {
  const bot = s.escort
  const [available, setAvailable] = useState(() => !!narrator())
  useEffect(() => {
    const listen = () => setAvailable(!!narrator())
    window.speechSynthesis?.addEventListener('voiceschanged', listen)
    return () => window.speechSynthesis?.removeEventListener('voiceschanged', listen)
  }, [])
  const act = (order: GuideOrder) => {
    const say = guideResponse(order, s)
    if (guideAction(order, s)) {
      close()
      if (order === 'welcome' || order === 'dismiss') s.notify(say)
    }
  }
  const [suit, show] = useState(() => bot.appearance(s.pos.floor))
  const list = bot.pending ? bot.stops : itinerary(s.pos)
  const atStop = s.reached?.id === bot.current && bot.pending
  const done = atStop && !bot.following
  const pendingSight = trialMemory(s) === 'waiting'
  const next = atStop && bot.following ? byId.get(bot.following) : undefined
  const unfinished = bot.pending && !s.goal && !atStop
  const join = () => {
    if (!bot.active) act('welcome')
    else close()
  }
  const current = here(s)
  return (
    <Modal title="机器人导游" dismiss={close}>
      <div className="escort-welcome">
        <div className="armour-portrait" data-suit={suit}>
          <img
            key={suit}
            src={'/scenes/' + suit + '.webp'}
            alt={guideSuits[suit] + '铠甲'}
            title={armour[suit]}
          />
        </div>
        <div>
          <b>
            {guideSuits[suit]} · {bot.active ? '正在陪同' : '随时出发'}
          </b>
          <p>
            {bot.active && current
              ? story(current)
              : '转弯前我会伸手指路，背上的箭头也会亮起。你停下时，我会回头等你。'}
          </p>
        </div>
        <div className="suit-picker" role="group" aria-label="选择导游铠甲">
          {(Object.keys(guideSuits) as GuideSuit[]).map((id) => (
            <button
              key={id}
              type="button"
              data-suit={id}
              title={armour[id]}
              aria-pressed={id === suit}
              onClick={() => {
                if (id !== suit) {
                  bot.suit = id
                  show(id)
                  s.onChange()
                }
              }}
            >
              <i aria-hidden="true" />
              {guideSuits[id]}
            </button>
          ))}
        </div>
      </div>
      <div className="escort-heading">
        <Route size={17} /> {inTrial(s) ? '同名找回' : done ? '导览完成' : '精选路线'}
        <small>
          {bot.pending ? bot.index + 1 + ' / ' + list.length + ' 站' : list.length + ' 站 · 可随时离开'}
        </small>
      </div>
      <ol className="escort-agenda">
        {list.map((id, i) => {
          const place = byId.get(id)!
          const past = bot.index > i || (bot.index === i && atStop)
          return (
            <li className={bot.index === i ? 'current' : ''} key={id}>
              {past ? <CircleCheck size={16} /> : <em>{i + 1}</em>}
              <span>{level(place.floor)}</span>
              {s.sea && <SymbolOfSea id={place.id} size={27} />}
              {place.name}
              {s.sea && <small>{galleries.get(place.id)?.subject}</small>}
            </li>
          )
        })}
      </ol>
      <button
        className="btn primary block"
        disabled={!!next && pendingSight}
        onClick={() => {
          if (next) act('next')
          else if (!bot.pending || done) act('begin')
          else if (unfinished) act('repeat')
          else {
            s.pauseGuidance(false)
            close()
          }
        }}
      >
        {next
          ? pendingSight
            ? '正在自动识别这一站…'
            : '下一站 · ' + next.name
          : done
            ? '重新导览'
            : bot.pending
              ? s.goal && !s.guidancePaused
                ? '回到导览'
                : unfinished
                  ? '回到当前站'
                  : '继续导览'
              : '开始导览'}{' '}
        <ArrowRight size={17} />
      </button>
      <button className="btn block escort-second" onClick={() => (bot.active ? act('dismiss') : join())}>
        {bot.active ? '结束陪同，保留当前导航' : s.goal ? '只陪我去' + s.goal.name : '请导游陪我自由逛'}
      </button>
      {available ? (
        <div className="narrate">
          <Volume2 size={16} />
          本机语音讲解
          <Switch
            checked={s.settings.narration}
            change={(v) => {
              s.settings.narration = v
              if (v) s.settings.audio = true
              s.onChange()
            }}
            label="本机语音讲解"
          />
        </div>
      ) : (
        <p className="narrate">
          <VolumeX size={15} />
          未找到本机中文声音，到站时会显示文字讲解。
        </p>
      )}
      <p>
        也可以说“{s.sea ? '导游带我去看海龟' : '导游带我去有铃铛标志的店'}”。到站后按 N 继续，按 B
        再次打开导游。
      </p>
    </Modal>
  )
}

export function TourStop({
  s,
  place,
  choose,
  ask,
  menu,
  feedback,
}: {
  s: Simulator
  place: Destination
  choose: () => void
  ask: () => void
  feedback: () => void
  menu: () => void
}) {
  const bot = s.escort
  const next = bot.following ? byId.get(bot.following) : undefined
  const trial = inTrial(s)
  const state = trialMemory(s)
  const waiting = state === 'waiting'
  const scored = s.journey.snapshot(s).task === 4
  return (
    <div className="tour-subtitle">
      <button className="escort-label" onClick={menu}>
        {s.sea ? <SymbolOfSea id={place.id} size={29} /> : <Helm size={20} />}
        <b>{place.name}</b>
        <small>{bot.pending ? bot.index + 1 + ' / ' + bot.stops.length : '到达'}</small>
        <ChevronRight size={15} />
      </button>
      {s.sea && bot.pending && (
        <div className="tour-progress" aria-hidden>
          {bot.stops.map((id, i) => (
            <i key={id} className={i <= bot.index ? 'passed' : ''} />
          ))}
        </div>
      )}
      <p>
        {waiting
          ? '停留片刻，眼镜会自动记住这一站。'
          : state === 'missed'
            ? next
              ? '还没认清这一站。可以转头再看看，或按 N 继续。'
              : '还没认清这一站。可以转头再看看，或直接试着找回第一站。'
            : trial && !next
              ? '试着用自己的话找回第一站，比如“' + trialHint(s) + '”。'
              : story(place)}
      </p>
      {scored ? (
        <button className="escort-next" onClick={feedback}>
          <kbd>P</kbd>记录找回体验
          <ChevronRight size={15} />
        </button>
      ) : trial && !next ? (
        <button className="escort-next" onClick={ask}>
          <kbd>Enter</kbd>找回第一站
          <ArrowRight size={14} />
        </button>
      ) : next ? (
        <button className="escort-next" disabled={waiting} onClick={() => guideAction('next', s)}>
          <kbd>N</kbd> 下一站 ·{' '}
          {s.sea && next.name === place.name ? (galleries.get(next.id)?.subject ?? next.name) : next.name}
          {s.sea && next.floor !== place.floor && ' · ' + level(next.floor)}
          <ArrowRight size={14} />
        </button>
      ) : (
        <button className="escort-next" onClick={choose}>
          <MapPin size={15} />
          {bot.pending ? '导览完成 · 自由探索' : '选择下一站'}
          <ChevronRight size={14} />
        </button>
      )}
    </div>
  )
}
