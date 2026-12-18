import { useLayoutEffect, useRef } from 'react'
import { inscription } from '../scene/ink'
import { waveLogo, figures } from '../scene/seaGraphics'
import { galleries, seaName } from '../core/ocean'
export function SymbolOfSea({ id = '', size = 32 }: { id?: string; size?: number }) {
  return (
    <svg className="tide-mark" aria-hidden width={size} height={size} viewBox="0 0 100 100" fill="none">
      <path
        d={figures[id] ?? waveLogo}
        stroke={galleries.get(id)?.color ?? 'currentColor'}
        strokeWidth={5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
export function Wordmark() {
  const ref = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    const c = ref.current?.getContext('2d')
    if (!c) return
    c.clearRect(0, 0, 468, 96)
    inscription(c, seaName, 'brush', 234, 48, 466, 78, '#f4fcff', 0.08, 0.012)
  }, [])
  return (
    <b className="aquatic-title">
      <canvas ref={ref} width={468} height={96} aria-hidden />
      {seaName}
    </b>
  )
}
export function Soundwave() {
  return (
    <svg className="hydrophone" aria-hidden width={22} height={22} viewBox="0 0 22 22" fill="none">
      {[4, 11, 17, 9, 14, 6].map((h, i) => (
        <path
          key={i}
          d={'M' + (2 + i * 3.6) + ' ' + (11 - h / 2) + 'v' + h}
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      ))}
    </svg>
  )
}
