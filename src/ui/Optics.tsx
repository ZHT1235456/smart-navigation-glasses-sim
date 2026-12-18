import { useEffect, useRef } from 'react'
import {
  Aperture,
  CircleHelp,
  ClipboardList,
  Compass,
  Eye,
  EyeOff,
  Gamepad2,
  History,
  MapPinned,
  Route,
  Settings,
  X,
  LocateFixed,
  Volume2,
  VolumeX,
  Keyboard,
  ArrowUp,
  ArrowUpDown,
  Pause,
} from 'lucide-react'
import { level, dist, nearest, type Pose } from '../core/mall'
import { instruction } from '../core/route'
import type { Simulator } from '../core/simulator'
import type { Sheet } from './Dialogs'
import { Helm, TourStop } from './Tour'
import { SymbolOfSea } from './SeaMark'

// Each eye sees the outside edge of its own lens. The binocular overlap
// stays clear. Bevels, inserts and reflected light stay outside that area.
const edge =
  'M800 63 C707 65 730 35 608 25 C464 9 212 6 107 36 Q35 53 27 133 C12 270 26 597 68 762 C106 930 176 965 336 975 C463 984 601 970 669 937 C740 903 734 867 800 865 C866 867 860 903 931 937 C999 970 1137 984 1264 975 C1424 965 1494 930 1532 762 C1574 597 1588 270 1573 133 Q1565 53 1493 36 C1388 6 1136 9 992 25 C870 35 893 65 800 63 Z'
const outer = 'M-80 -80H1680V1080H-80Z ' + edge
export function Optics() {
  return (
    <div className="optics" role="img" aria-label="智能眼镜镜片">
      <svg viewBox="0 0 1600 1000" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="titanium" x1="0" x2=".05" y1="0" y2="1">
            <stop stopColor="#17151a" />
            <stop offset=".053" stopColor="#474042" />
            <stop offset=".115" stopColor="#17171e" />
            <stop offset=".29" stopColor="#696164" />
            <stop offset=".53" stopColor="#302e32" />
            <stop offset=".78" stopColor="#756963" />
            <stop offset=".94" stopColor="#443b39" />
            <stop offset="1" stopColor="#18191f" />
          </linearGradient>
          <linearGradient id="coating" x2="1" y2=".015">
            <stop stopColor="#c4f7ff" />
            <stop offset=".12" stopColor="#e8dafc" stopOpacity=".35" />
            <stop offset=".32" stopColor="#ffeecb" stopOpacity=".68" />
            <stop offset=".47" stopColor="#fdfdff" stopOpacity=".22" />
            <stop offset=".52" stopColor="#b2e8ff" stopOpacity=".8" />
            <stop offset=".74" stopColor="#f1d3fa" stopOpacity=".44" />
            <stop offset=".9" stopColor="#fffcef" stopOpacity=".9" />
            <stop offset="1" stopColor="#9edfff" />
          </linearGradient>
          <linearGradient id="gleam" x1="0" y1="0" x2=".68" y2=".7">
            <stop stopColor="#dfedff" stopOpacity=".63" />
            <stop offset=".32" stopColor="#fafcff" stopOpacity=".12" />
            <stop offset=".68" stopColor="#d6e8ff" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="hinge" x1="0" x2=".96" y1="0" y2=".16">
            <stop stopColor="#0a0d12" />
            <stop offset=".62" stopColor="#272730" />
            <stop offset=".9" stopColor="#655c59" />
            <stop offset=".94" stopColor="#afa29a" />
            <stop offset="1" stopColor="#2e2f35" />
          </linearGradient>
          <path id="lens-edge" d={edge} />
          <clipPath id="lens-window">
            <use href="#lens-edge" />
          </clipPath>
          <g id="specular">
            <path
              d="M42 137Q50 67 120 50C233 26 352 27 494 32Q323 44 208 101Q79 166 57 471Q37 268 42 137Z"
              fill="url(#gleam)"
              opacity=".55"
            />
            <path
              d="M43 260Q28 112 78 77Q107 48 242 38Q109 52 80 84Q47 115 43 260Z"
              fill="#f2fcff"
              fillOpacity=".45"
            />
            <path d="M83 750Q125 989 407 955Q138 972 108 696Z" fill="#b8edff" fillOpacity=".13" />
            <path
              d="M664 933C730 899 718 848 776 842Q806 841 818 862Q774 873 744 896Z"
              fill="url(#gleam)"
              opacity=".33"
            />
          </g>
          <g id="lens-side">
            <path d="M-18 101 L15 103Q32 108 33 129L30 205Q29 226 12 234L-20 248Z" fill="url(#hinge)" />
            <path
              d="M-8 112L17 114Q26 115 26 134"
              stroke="#e7dbc1"
              strokeOpacity=".63"
              fill="none"
              strokeWidth="2"
            />
            <path d="M-5 128L15 129" stroke="#0c0c12" strokeWidth="5" strokeLinecap="round" />
            <path
              d="M705 932Q724 893 756 873Q777 862 782 876Q787 895 751 925Q709 956 705 932"
              stroke="url(#coating)"
              strokeWidth="3"
              fill="#332e2e"
              fillOpacity=".36"
            />
          </g>
        </defs>
        <g className="lens-shade">
          <path d={outer} fill="#100e18" fillRule="evenodd" opacity=".48" />
          <use href="#lens-edge" stroke="#171421" strokeWidth="45" fill="none" opacity=".21" />
        </g>
        <g clipPath="url(#lens-window)">
          <use href="#specular" />
          <use href="#specular" transform="translate(1600 0) scale(-1 1)" />
          <use href="#lens-edge" fill="none" stroke="url(#coating)" strokeWidth="46" opacity=".09" />
          <use href="#lens-edge" fill="none" stroke="url(#coating)" strokeWidth="17" opacity=".44" />
        </g>
        <g className="lens-rim">
          <use href="#lens-edge" stroke="url(#titanium)" strokeWidth="23" fill="none" opacity=".79" />
          <use href="#lens-edge" stroke="url(#coating)" strokeWidth="9" fill="none" opacity=".7" />
          <use href="#lens-edge" stroke="#121116" strokeWidth="5" fill="none" opacity=".88" />
          <path
            d="M663 27 C731 43 750 46 800 46 S869 43 937 27 Q897 46 870 59 Q800 91 730 59Z"
            fill="url(#titanium)"
            opacity=".93"
          />
          <path d="M715 44 Q800 75 885 44" stroke="url(#coating)" strokeWidth="2.2" fill="none" />
          <use href="#lens-side" />
          <use href="#lens-side" transform="translate(1600 0) scale(-1 1)" />
        </g>
      </svg>
    </div>
  )
}

function zone(pose: Pose) {
  const { floor, x, z } = pose
  const place = nearest(pose)
  if (place && dist(pose, place) < 3.2) return place.name
  if (floor === 6) {
    if (x > 7 && x < 13 && z < 1 && z > -13) return '玻璃隧道'
    if (z < -13) return '银潮长廊'
    if (x < -15) return '蓝光展区'
    return x > 13 ? '浅滩长廊' : '海洋大厅'
  }
  if (floor === 7) {
    if (x < -12) return z < -9 ? '星灯展区' : '海龟湾'
    if (z < -7) return '藻林长廊'
    return x > 10 ? '银鳞展区' : '幻彩大厅'
  }
  if (z > 20) return '南侧连廊'
  if (z < -20) return '北侧长廊'
  if (x < -28) return '西翼'
  if (x > 31) return '东翼'
  if (x < -7) return z < -8 ? '西庭北廊' : z > 8 ? '西庭南廊' : '西庭'
  if (x > 7) return z < -7 ? '东庭北廊' : z > 9 ? '东庭南廊' : '东庭'
  return '中央通道'
}

type Select = (s: Sheet | null) => void
export function Guide({ sim: s, change, ask }: { sim: Simulator; change: Select; ask: () => void }) {
  if (s.transfer || s.lift?.crossing) return null
  if (s.escort.active && s.reached && (s.escort.pending || s.secondsAtStop < 8))
    return (
      <TourStop
        feedback={() => change('feedback')}
        s={s}
        place={s.reached}
        ask={ask}
        menu={() => change('guide')}
        choose={() => change('destinations')}
      />
    )
  if (!s.goal) return null
  const nav = instruction(s.route, s.yaw),
    r = s.remaining,
    paused = s.guidancePaused
  return (
    <div className="projection">
      <button
        className="route-summary"
        onClick={() => change('details')}
        aria-label="路线详情"
        title={nav.detail}
      >
        <span className="nav-vector">
          {paused ? (
            <Pause size={19} />
          ) : s.suggestedFloor != null ? (
            <ArrowUpDown size={22} />
          ) : (
            <ArrowUp size={28} strokeWidth={2.5} style={{ transform: 'rotate(' + nav.angle + 'rad)' }} />
          )}
        </span>
        <span className="route-info">
          <b>{paused ? '引导已暂停' : nav.title}</b>
          <span>
            {s.goal.name} <em>· {Math.ceil(r.meters)} m</em>
          </span>
        </span>
      </button>
      <button
        title="结束导航"
        aria-label="结束导航"
        onClick={() => s.cancel()}
        className="dismiss-projection"
      >
        <X size={16} />
      </button>
    </div>
  )
}
export function Location({ sim, open }: { sim: Simulator; open: () => void }) {
  return (
    <button className="lens-location" onClick={open} title="定位实验" aria-label="定位实验">
      {sim.sea ? <SymbolOfSea size={21} /> : <LocateFixed size={16} />}
      <b>{level(sim.pos.floor)}</b>
      <i />
      {zone(sim.pos)}
    </button>
  )
}
export function Hints({ help }: { help: () => void }) {
  return (
    <button className="lens-intro" onClick={help} aria-label="操作指南">
      {matchMedia('(pointer:coarse)').matches
        ? '左侧滑动行走　右侧拖动环顾'
        : 'WASD 行走　拖动环顾　V 说话　回车打字'}
    </button>
  )
}
interface MenuProps {
  sim: Simulator
  change: Select
  close: () => void
  showBook: () => void
  audio: () => void
  quiet: boolean
  switchQuiet: () => void
  ask: () => void
}
export function OpticalMenu({ sim, change, showBook, close, audio, quiet, switchQuiet, ask }: MenuProps) {
  const menu = useRef<HTMLDivElement>(null)
  useEffect(() => {
    menu.current?.focus()
  }, [])
  const at = (n: Sheet) => () => change(n)
  const entries = [
    { label: '目的地', title: '选择目的地', icon: <Compass />, key: 'T', go: at('destinations') },
    { label: '地点记忆', icon: <History />, key: 'Tab', go: at('memory') },
    { label: '机器人导游', icon: <Helm />, key: 'B', go: at('guide') },
    { label: '切换场馆', icon: <MapPinned />, key: 'M', go: at('venues') },
    {
      label: sim.sea ? '观测手册' : '游乐手册',
      icon: sim.sea ? <Aperture /> : <Gamepad2 />,
      key: 'J',
      go: showBook,
    },
    { label: '文字问路', icon: <Keyboard />, key: '↵', go: ask },
    { label: '定位实验', icon: <LocateFixed />, key: '', go: at('lab') },
    { label: '体验反馈', icon: <ClipboardList />, key: 'P', go: at('feedback') },
    { label: '仿真设置', icon: <Settings />, key: 'Esc', go: at('settings') },
    { label: quiet ? '显示提示' : '隐藏提示', icon: quiet ? <Eye /> : <EyeOff />, key: 'I', go: switchQuiet },
    {
      label: sim.settings.audio ? '关闭提示音' : '打开提示音',
      icon: sim.settings.audio ? <Volume2 /> : <VolumeX />,
      key: '',
      go: audio,
    },
    { label: '操作指南', icon: <CircleHelp />, key: 'H', go: at('help') },
  ]
  return (
    <div
      className="lens-menu-back"
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div
        role="dialog"
        ref={menu}
        aria-label="眼镜菜单"
        aria-modal="true"
        className="lens-menu"
        tabIndex={-1}
      >
        <div className="lens-caption">
          <b>{sim.sea ? '澜汀水族馆' : '云屿环廊'}</b>
          <span>
            {level(sim.pos.floor)}　{zone(sim.pos)}
          </span>
          <button onClick={close} aria-label="关闭菜单">
            <X size={20} />
          </button>
        </div>
        {sim.goal && (
          <button onClick={at('details')} className="menu-trip">
            <Route size={16} />
            {sim.goal.name} · 路线详情
          </button>
        )}
        <div className="lens-items">
          {entries.map(({ label, title, icon, key, go }) => (
            <button aria-label={title ?? label} key={label} onClick={go}>
              {icon}
              <span>{label}</span>
              {key && <small>{key}</small>}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
