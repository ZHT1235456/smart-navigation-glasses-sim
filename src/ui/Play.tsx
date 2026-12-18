import { useEffect, useState, useRef, type PointerEvent } from 'react'
import {
  ArrowRight,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  X,
  Gamepad2,
  Star,
  Sparkles,
  Route,
  MessageCircle,
  Trophy,
  ChevronRight,
  BookOpen,
  Medal,
  Check,
  RotateCcw,
  Lightbulb,
  MapPin,
  type LucideIcon,
} from 'lucide-react'
import { drawMascot } from '../scene/mascot'
import { arcades, dolls, type Machine, type ArcadeRound, type GameType } from '../core/arcade'
import { stats, plan } from '../core/route'
import { accept, clues, cluePlace, currentClue, stamps } from '../core/passport'
import { level, type Destination } from '../core/mall'
import type { Simulator } from '../core/simulator'

function Mascot({ id }: { id: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current?.getContext('2d')
    if (!c) return
    c.clearRect(0, 0, 176, 166)
    c.save()
    c.translate(88, 88)
    drawMascot(c, id)
    c.restore()
  }, [id])
  return <canvas aria-hidden="true" ref={ref} width={176} height={166} />
}
function Constellation() {
  const stars = [
    [22, 61],
    [78, 30],
    [127, 75],
    [178, 58],
    [217, 12],
  ]
  return (
    <svg className="constellation" viewBox="-3 -9 245 107" role="img" aria-label="五枚印记组成的星图">
      <polyline
        stroke="#ffd698"
        strokeWidth="1.7"
        strokeDasharray="5 4"
        fill="none"
        points={stars.map(([x, y]) => x + ',' + y).join(' ')}
      />
      {stars.map(([x, y], i) => (
        <g key={i} transform={'translate(' + x + ' ' + y + ')'}>
          <circle r={15} fill="#ffda8e" fillOpacity=".15" />
          <path d="M0-13Q2-2 11 0Q2 2 0 13Q-2 2-11 0Q-2-2 0-13" fill="#ffde96" />
        </g>
      ))}
    </svg>
  )
}
const colors = ['#ba5979', '#c97125', '#825844', '#456d99', '#bc7c11', '#bb5353']
type Go = (d: Destination) => void
const dirs: Record<string, string> = {
  w: 'up',
  a: 'left',
  s: 'down',
  d: 'right',
  arrowup: 'up',
  arrowdown: 'down',
  arrowleft: 'left',
  arrowright: 'right',
  shift: 'slow',
}
function nudge(g: ArcadeRound, key: string) {
  const dx = +(key === 'right') - +(key === 'left'),
    dy = +(key === 'down') - +(key === 'up')
  if (g.machine.kind === 'match' && (dx || dy)) g.moveCursor(dx, dy)
  else g.setAim(g.target.x + dx * 0.035, g.target.z + dy * 0.035)
}

function Pad({
  game: g,
  icon: Icon,
  dir,
  name,
}: {
  game: ArcadeRound
  icon: LucideIcon
  dir: string
  name: string
}) {
  const push = (e: PointerEvent<HTMLButtonElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    nudge(g, dir)
    g.held.add(dir)
  }
  const release = () => g.held.delete(dir)
  return (
    <button
      type="button"
      title={name}
      aria-label={name}
      onPointerDown={push}
      onPointerUp={release}
      onLostPointerCapture={release}
      onPointerCancel={release}
      onClick={(e) => {
        if (e.detail === 0) nudge(g, dir)
      }}
    >
      <Icon size={18} />
    </button>
  )
}

export function Controls({
  sim,
  game: g,
  leave,
  again,
  journal,
}: {
  sim: Simulator
  game: ArcadeRound
  leave: () => void
  again: (m: Machine) => void
  journal: () => void
}) {
  const claw = g.machine.kind === 'claw'
  useEffect(() => {
    const press = (ev: KeyboardEvent) => {
      if (ev.altKey || ev.metaKey || ev.ctrlKey) return
      const k = ev.key.toLowerCase()
      if (dirs[k]) {
        ev.preventDefault()
        if (!ev.repeat) nudge(g, dirs[k])
        g.held.add(dirs[k])
      }
      if (k === ' ' || k === 'enter') {
        ev.preventDefault()
        if (!ev.repeat && !g.done) g.act()
      }
    }
    const release = (e: KeyboardEvent) => g.held.delete(dirs[e.key.toLowerCase()])
    const clear = () => g.held.clear()
    window.addEventListener('keydown', press, true)
    window.addEventListener('keyup', release)
    window.addEventListener('blur', clear)
    return () => {
      clear()
      window.removeEventListener('keydown', press, true)
      window.removeEventListener('keyup', release)
      window.removeEventListener('blur', clear)
    }
  }, [g])
  const status =
    g.phase === 'aim'
      ? g.aligned >= 0
        ? '已对准 · ' + dolls[g.toys[g.aligned].kind]
        : '移动光圈对准玩偶'
      : g.phase === 'lower'
        ? '正在下爪'
        : g.phase === 'grip'
          ? '正在合拢'
          : g.caught >= 0
            ? g.phase === 'reset'
              ? '收集成功 · ' + dolls[g.toys[g.caught].kind]
              : '抓住了！'
            : '差一点，再试试'
  const best = claw ? sim.book.bestClaw : sim.book.bestPairs
  const reward = g.earned === undefined ? null : clues[g.earned]
  const complete = sim.book.chapter === clues.length
  return (
    <div className="play-hud" aria-label={g.machine.door.name}>
      <div className="play-stats glass">
        <span>
          <Gamepad2 size={19} />
          {claw ? '星团抓娃娃' : '记忆翻牌'}
        </span>
        <strong>{claw ? g.hits + ' 只' : g.hits + ' / 6 对'}</strong>
        <small>
          {claw ? '剩余 ' + (5 - g.moves) + ' 爪' : g.moves + ' 步 · ' + Math.floor(g.clock) + ' 秒'}
        </small>
      </div>
      <button className="leave-game glass" onClick={leave}>
        <X size={16} />
        离开机台<kbd>Esc</kbd>
      </button>
      {reward && !g.done && (
        <div className="found-quest" role="status">
          <Sparkles size={17} />
          找到「{reward.mark}」印记 · 已保存
        </div>
      )}
      {!g.done ? (
        <div className="play-bar glass">
          <div className="pad">
            <Pad game={g} name="左移" dir="left" icon={ArrowLeft} />
            <Pad game={g} name="向后排" dir="up" icon={ArrowUp} />
            <Pad game={g} name="向前排" dir="down" icon={ArrowDown} />
            <Pad game={g} name="右移" dir="right" icon={ArrowRight} />
          </div>
          <div className="play-tip">
            <strong>
              {claw
                ? status
                : g.mismatch
                  ? '看看是不是一对'
                  : g.faceUp.length
                    ? '再翻一张相同的牌'
                    : '翻开两张相同的牌'}
            </strong>
            <small>{claw ? 'WASD 或拖动瞄准 · 按住 Shift 微调' : '点牌翻面 · 也可以用方向键选择'}</small>
          </div>
          <button
            className="play-primary"
            onClick={() => g.act()}
            disabled={g.phase !== 'aim' || g.mismatch > 0}
          >
            {claw ? '下爪' : '翻牌'}
            <kbd>空格</kbd>
          </button>
        </div>
      ) : (
        <div className="round-result glass" role="dialog" aria-label="本局成绩">
          <Trophy size={42} />
          <small>{g.score === best && g.score > 0 ? '个人最佳' : '本局成绩'}</small>
          <h2>{claw ? (g.hits ? '抓到 ' + g.hits + ' 只玩偶' : '再来一局试试') : '六对都找到了！'}</h2>
          <p>
            {g.score} 分　·　最高连中 {g.bestCombo} 次　·　用时 {Math.ceil(g.clock)} 秒
          </p>
          {claw && g.hits > 0 && (
            <div className="plush-row">
              {g.prize.map((id, i) => (
                <span key={i} style={{ color: colors[id] }}>
                  <Mascot id={id} />
                  {dolls[id]}
                </span>
              ))}
            </div>
          )}
          {reward && (
            <button className="quest-reward" onClick={journal}>
              {complete ? <Constellation /> : <Sparkles size={20} />}
              <span>
                <strong>
                  {complete ? '点亮星图 · 获得「拾星人」徽章' : '找到「' + reward.mark + '」印记'}
                </strong>
                <small>{complete ? '打开游乐手册' : '下一条线索 · ' + currentClue(sim).title}</small>
              </span>
              <ChevronRight size={18} />
            </button>
          )}
          <div className="buttons">
            <button onClick={leave}>回到商场</button>
            <button className="play-primary" onClick={() => again(g.machine)}>
              <RotateCcw size={15} />
              再来一局
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
function CabinetIcon({ type }: { type: GameType }) {
  const grab = type === 'claw'
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 126 110"
      className="cabinet-icon"
      fill="none"
      strokeWidth="2.7"
      strokeLinecap="round"
    >
      <circle cx="67" cy="59" r="45" fill={grab ? '#ffc9af' : '#cbd8fb'} />
      {grab ? (
        <g stroke="#95433a">
          <path d="M67 0v25M52 54c-18-16-5-27 9-31M80 54c18-16 5-27-9-31" />
          <rect x="58" y="14" width="18" height="16" rx="7" fill="#f49752" />
          <ellipse cx="54" cy="51" rx="7" ry="18" transform="rotate(-16 54 51)" fill="#ffeedf" />
          <ellipse cx="80" cy="51" rx="7" ry="18" transform="rotate(16 80 51)" fill="#ffeedf" />
          <ellipse cx="67" cy="74" rx="30" ry="23" fill="#fff4e1" />
          <path d="M55 71v2m24-2v2M64 78q3 5 6 0" />
          <path d="M46 78h4m34 0h4" stroke="#e39596" strokeWidth="4" />
        </g>
      ) : (
        <g stroke="#3f557d">
          <rect x="26" y="22" width="53" height="67" rx="9" fill="#6f8abe" transform="rotate(-16 52 55)" />
          <rect x="56" y="26" width="53" height="67" rx="9" fill="#fff6de" transform="rotate(11 82 59)" />
          <path d="m85 42 4 12 13 5-12 7-4 13-9-12-12-2 10-10z" fill="#f6bc5d" />
        </g>
      )}
      <path d="M16 24v14m-7-7h14m77 51v15m-8-7h16" stroke="#fff9ee" strokeWidth="4" />
    </svg>
  )
}

function Challenge({
  type,
  s,
  go,
  play,
  near,
}: {
  type: GameType
  s: Simulator
  go: Go
  play: (m: Machine) => void
  near?: Machine
}) {
  const options = arcades
    .flat()
    .filter((m) => m.kind === type)
    .map((m) => ({ m, cost: stats(plan(s.pos, m.door, s.settings.policy)) }))
    .sort((a, b) => a.cost.seconds - b.cost.seconds)
  const { m, cost } = options[0]
  const local = near?.kind === type
  const claw = type === 'claw'
  return (
    <button className={'activity-card ' + type} onClick={() => (local ? play(near) : go(m.door))}>
      <CabinetIcon type={type} />
      <span className="card-info">
        <strong>{m.door.name}</strong>
        <small>{claw ? '五次机会，收集毛绒伙伴' : '十二张牌，记住六对图案'}</small>
        <b>
          {local ? '开始游戏' : level(m.door.floor) + ' · ' + Math.ceil(cost.meters) + ' m　带我去'}
          <ChevronRight size={15} />
        </b>
      </span>
    </button>
  )
}

export function Journal({
  sim: s,
  close,
  go,
  near,
  play,
}: {
  sim: Simulator
  close: () => void
  go: Go
  near?: Machine
  play: (m: Machine) => void
}) {
  const [tab, setTab] = useState<'遊' | '藏'>('遊')
  const [hint, reveal] = useState(false)
  const b = s.book
  const chapter = currentClue(s)
  const medals = stamps(b)
  const completed = b.chapter === clues.length
  return (
    <div
      className="play-overlay"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <section className="journal glass" role="dialog" aria-label="游乐手册">
        <div className="journal-heading">
          <h2>
            <Gamepad2 size={24} />
            游乐手册
          </h2>
          <div className="play-tabs">
            <button aria-pressed={tab === '遊'} onClick={() => setTab('遊')}>
              去玩
            </button>
            <button aria-pressed={tab === '藏'} onClick={() => setTab('藏')}>
              收藏
            </button>
          </div>
          <button className="icon" aria-label="关闭游乐手册" onClick={close}>
            <X size={19} />
          </button>
        </div>
        {tab === '遊' ? (
          <>
            <div className="activities">
              <Challenge {...{ s, play, go, near }} type="claw" />
              <Challenge {...{ s, play, go, near }} type="match" />
            </div>
            <article className="quest">
              {completed ? (
                <Constellation />
              ) : (
                <div className="quest-stars">
                  {clues.map((c, i) => (
                    <span
                      key={c.id}
                      className={i < b.chapter ? 'lit' : i === b.chapter ? 'next' : ''}
                      title={i < b.chapter ? c.title : undefined}
                    >
                      {i < b.chapter ? <Check size={15} /> : <Star size={13} />}
                    </span>
                  ))}
                </div>
              )}
              <small>
                <Sparkles size={14} /> 寻宝故事　·　遗失的星图
              </small>
              <h3>{completed ? '星图已经点亮' : chapter ? chapter.title : '五枚印记，藏在两层商场里'}</h3>
              <p>
                {completed
                  ? '你帮小伙伴找回了星光。收藏里多了一枚「拾星人」徽章。'
                  : chapter
                    ? hint
                      ? chapter.hint
                      : chapter.riddle
                    : '从一张藏在树荫下的纸条出发。问路人、玩机台，跟着眼镜记住的地点，找回散落的五枚印记。'}
              </p>
              <div className="buttons">
                {completed ? (
                  <button className="play-primary" onClick={() => setTab('藏')}>
                    <Medal size={16} />
                    查看徽章
                  </button>
                ) : !chapter ? (
                  <button className="play-primary" onClick={() => accept(s)}>
                    <BookOpen size={16} />
                    开始寻宝
                  </button>
                ) : (
                  <>
                    <button className="play-primary" onClick={() => go(cluePlace(s)!)}>
                      <Route size={16} />
                      前往线索地点
                    </button>
                    <button onClick={() => reveal(!hint)}>
                      <Lightbulb size={16} />
                      {hint ? '再看谜面' : '给点提示'}
                    </button>
                  </>
                )}
              </div>
            </article>
            <p className="journal-hint">
              <MessageCircle size={16} />
              {s.settings.crowd
                ? '靠近并面向路人，按 C 聊天。到机台前按 F 开玩。'
                : '在设置里打开商场客流，就可以和路人聊天。'}
            </p>
          </>
        ) : (
          <>
            <h3>
              毛绒伙伴　<small>{b.collection.filter(Boolean).length} / 6</small>
            </h3>
            <div className="plush-row collection">
              {b.collection.map((n, id) => {
                return (
                  <span key={id} style={{ color: n ? colors[id] : '#948980' }} className={!n ? 'locked' : ''}>
                    <Mascot id={id} />
                    {dolls[id]}
                    <small>{n ? '× ' + n : '未收集'}</small>
                  </span>
                )
              })}
            </div>
            <h3>
              探索徽章　<small>{medals.filter((t) => t.earned).length} / 6</small>
            </h3>
            <div className="stamps">
              {medals.map((t) => (
                <div key={t.name} className={t.earned ? 'earned' : ''}>
                  <Medal size={24} />
                  <span>
                    <b>{t.name}</b>
                    <small>{t.detail}</small>
                  </span>
                </div>
              ))}
            </div>
            <p className="journal-hint">
              <Trophy size={16} />
              抓娃娃最高 {b.bestClaw} 分　·　翻牌最高 {b.bestPairs} 分　·　已结识 {b.contacts.length} 人
            </p>
          </>
        )}
      </section>
    </div>
  )
}

export function QuestBadge({ sim, open }: { sim: Simulator; open: () => void }) {
  const chapter = currentClue(sim)
  return chapter ? (
    <button className="quest-badge glass" onClick={open} title={chapter.riddle}>
      <MapPin size={15} />
      {chapter.title}　{sim.book.chapter + 1} / {clues.length}
    </button>
  ) : null
}
