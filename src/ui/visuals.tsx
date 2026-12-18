import {
  ArrowUpDown,
  BookOpen,
  Camera,
  ChevronRight,
  Coffee,
  DoorOpen,
  Footprints,
  Gift,
  Fish,
  MapPin,
  MonitorSmartphone,
  Mountain,
  Shirt,
  Sparkles,
  Toilet,
  Utensils,
  X,
  Landmark,
  type LucideIcon,
} from 'lucide-react'
import type { ReactNode } from 'react'
import { drawing } from '../scene/marks'
import { livery } from '../core/signs'
import { galleries } from '../core/ocean'
import { figures } from '../scene/seaGraphics'
import { catalogue as byId, level, type Destination, type Kind } from '../core/mall'
import type { Memory } from '../core/memory'
const symbols: Record<Kind, LucideIcon> = {
  food: Utensils,
  coffee: Coffee,
  tech: MonitorSmartphone,
  gift: Gift,
  beauty: Sparkles,
  style: Shirt,
  book: BookOpen,
  sport: Mountain,
  cinema: Camera,
  gate: DoorOpen,
  lift: ArrowUpDown,
  escalator: Footprints,
  pin: MapPin,
  wc: Toilet,
  landmark: Landmark,
  exhibit: Fish,
}
export function since(time: number) {
  const mins = Math.floor((Date.now() - time) / 60000)
  if (mins <= 0) return '刚刚'
  if (mins < 60) return mins + ' 分钟前'
  if (mins < 1440) return Math.floor(mins / 60) + ' 小时前'
  const d = new Date(time)
  return d.getMonth() + 1 + ' 月 ' + d.getDate() + ' 日'
}
export function PlaceRow({ p, go, sub }: { p: Destination; go: () => void; sub: string }) {
  const Icon = symbols[p.kind]
  const store = byId.get(p.id)
  const animal = galleries.get(p.id)
  const mark = store?.room && drawing(store.name)
  const colors = mark && store ? livery(store, mark[0]) : undefined
  const image = (p as Memory).photo
  const scene = image?.startsWith('data:image/jpeg;')
  return (
    <button className="place-row" onClick={go}>
      <div
        className={'symbol ' + p.kind}
        style={
          animal
            ? { backgroundColor: '#132c41', color: animal.color }
            : colors
              ? { backgroundColor: colors.ground }
              : undefined
        }
      >
        {animal ? (
          <svg aria-hidden width={34} height={34} viewBox="0 0 100 100">
            <path
              d={figures[animal.id]}
              stroke="currentColor"
              strokeWidth={4.3}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          </svg>
        ) : mark && colors ? (
          <svg aria-hidden="true" width={33} height={33} viewBox="0 0 100 100" fill={colors.ink}>
            {mark[2] && <path d={mark[2]} />}
            <path
              d={mark[1]}
              strokeWidth={6}
              stroke={colors.ink}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
            {mark[3] && <path d={mark[3]} fill={colors.gold} />}
          </svg>
        ) : (
          <Icon size={21} />
        )}
      </div>
      <span>
        <b>{p.name}</b>
        <small>
          {level(p.floor)} · {animal ? animal.subject + ' · ' : ''}
          {sub}
        </small>
      </span>
      {image && (
        <img
          src={image}
          className={scene ? 'arrival-photo' : undefined}
          alt={scene ? level(p.floor) + ' ' + p.name + '的到访画面' : '记忆中的店招'}
        />
      )}
      <ChevronRight size={16} />
    </button>
  )
}
export function Modal({
  title,
  children,
  dismiss,
  wide = false,
}: {
  title: string
  children: ReactNode
  dismiss: () => void
  wide?: boolean
}) {
  return (
    <div
      className="scrim"
      onPointerDown={(e) => {
        if (e.currentTarget === e.target) dismiss()
      }}
    >
      <section className={'modal' + (wide ? ' wide' : '')} role="dialog" aria-modal="true" aria-label={title}>
        <header>
          <h2>{title}</h2>
          <button type="button" aria-label="关闭" title="关闭" onClick={dismiss} className="icon">
            <X size={20} />
          </button>
        </header>
        <div className="modal-body">{children}</div>
      </section>
    </div>
  )
}
export function Switch({
  checked,
  change,
  label,
}: {
  checked: boolean
  change: (b: boolean) => void
  label: string
}) {
  return (
    <button
      aria-checked={checked}
      role="switch"
      aria-label={label}
      className={'switch' + (checked ? ' on' : '')}
      onClick={() => change(!checked)}
    >
      <i />
    </button>
  )
}
export function Choice<T extends string | number>({
  items,
  value,
  choose,
}: {
  items: [T, string][]
  value: T
  choose: (v: T) => void
}) {
  return (
    <div className="choices">
      {items.map(([id, name]) => (
        <button key={id} aria-pressed={value === id} onClick={() => choose(id)}>
          {name}
        </button>
      ))}
    </div>
  )
}
