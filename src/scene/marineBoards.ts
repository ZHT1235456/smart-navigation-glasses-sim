import { Build, paint } from './build'
import { boardEntries, type Board } from './wayfinding'
import { level } from '../core/mall'
import { galleries } from '../core/ocean'
import { inscription } from './ink'
import { emblem, figures, plaqueCode } from './seaGraphics'
import { Random } from '../core/localization'

const pi = Math.PI
export function marineBoards(floor: number): Board[] {
  const sign = (
    bay: Board['bay'],
    x: number,
    z: number,
    yaw: number,
    front: Board['front'],
    back: Board['back'],
  ): Board => ({ bay, x, z, floor, yaw, front, back })
  return floor === 6
    ? [
        sign('north', 10, -16.4, 0, ['shoal', 'ray'], ['wc', 'tunnel']),
        sign('east', 12.98, 5.58, -pi / 2, ['tunnel', 'lift'], ['ocean', 'gate']),
        sign('west', -14.46, 3.94, pi / 2, ['moon', 'coral'], ['ocean', 'gate']),
        sign('middle', -18.6, -16.54, pi, ['wc', 'shoal'], ['coral', 'moon']),
      ]
    : [
        sign('east', 11.83, 5.4, pi / 2, ['moon', 'forest'], ['swirl', 'lift']),
        sign('middle', 7.8, -4.28, 0, ['forest', 'turtle'], ['moon', 'lift']),
        sign('west', -11.39, -9.78, 0, ['stars', 'forest'], ['turtle', 'moon']),
        sign('south', 5.19, 10.18, pi / 2, ['reef', 'wc'], ['swirl', 'lift']),
      ]
}
const icons: Record<string, string> = {
  lift: 'M12 88V32H88V88ZM50 33V86M23 17L33 7L43 17M56 7L66 17L76 7',
  wc: 'M50 12V89M14 73L24 41H31L38 73ZM21 73V88M32 73V88M62 62V42Q62 37 67 37H81Q87 37 87 42V62M68 52V88M80 52V88M18 22a8 8 0 1 0 16 0a8 8 0 1 0-16 0M66 20a8 8 0 1 0 16 0a8 8 0 1 0-16 0',
  gate: 'M49 87H16V15H66V32M40 57H91M73 40L91 57L73 74',
}
function directions(board: Board, front: boolean) {
  const entries = boardEntries(board, front)
  return paint(1280, 234, (c) => {
    const grad = c.createLinearGradient(0, 0, 1280, 213)
    grad.addColorStop(0, '#133752')
    grad.addColorStop(0.55, '#04182f')
    grad.addColorStop(1, '#102c48')
    c.fillStyle = grad
    c.fillRect(0, 0, 1280, 234)
    c.fillStyle = '#80d6ee65'
    c.fillRect(639, 34, 2, 166)
    for (const [i, { place, meters, turn }] of entries.entries()) {
      const p = galleries.get(place.id)
      const x = i * 640
      const hue = p?.color ?? '#ffd296'
      c.save()
      c.translate(x + 84, 117)
      c.rotate((turn * pi) / 4)
      c.lineJoin = 'round'
      c.lineCap = 'round'
      c.lineWidth = 15
      c.strokeStyle = hue
      c.stroke(new Path2D('M-42 -10L0 -52L42 -10M0 -52V52'))
      c.restore()
      emblem(c, figures[place.id] || icons[place.kind], x + 212, 114, 122, hue, 4.9)
      inscription(c, place.name, 'song', x + 445, 80, 312, 62, '#f1faff', 0.045, 0.017)
      c.font = '600 39px "Segoe UI",sans-serif'
      c.fillStyle = hue
      c.textAlign = 'left'
      c.fillText(p ? plaqueCode(p) : level(place.floor), x + 302, 175)
      c.textAlign = 'right'
      c.fillText(meters + ' m', x + 588, 175)
    }
  })
}
export const boardSpan = 4.54
export function seaSigns(b: Build, floor: number, height: number) {
  for (const board of marineBoards(floor)) {
    b.at(board.x, board.z, board.yaw, () => {
      const y = 3.255
      b.round(0, y, 0, boardSpan, 0.879, 0.136, '#0a1729')
      b.box(0, y - 0.437, 0, boardSpan - 0.12, 0.025, 0.097, '#7ad9f7', 'glow')
      for (const s of [-1, 1]) {
        const x = s * 1.395
        const base = y + 0.434
        b.box(x, base + 0.037, 0, 0.117, 0.13, 0.106, '#9e7a54', 'metal')
        b.tube(x, (base + height) * 0.5, 0, 0.014, height - base, '#385576', 'metal')
        b.box(s * (boardSpan / 2 - 0.014), y, 0, 0.037, 0.833, 0.147, '#987d59', 'metal')
        b.panel(0, y, 0.074 * s, boardSpan - 0.076, 0.812, directions(board, s > 0), s > 0 ? 0 : pi)
      }
    })
  }
}

// Three angled facets of a wall form one continuous frieze. All drawings
// use the same arc length, so the fish and contours cross the mitres.
export function oceanFrieze(offset: number, span: number) {
  return paint(Math.round(span * 132), 568, (c) => {
    c.scale(c.canvas.width / span, 142)
    c.translate(-offset, 0)
    const g = c.createLinearGradient(2, 5, 8, 0)
    g.addColorStop(0, '#0a2544')
    g.addColorStop(0.54, '#124d72')
    g.addColorStop(1, '#277b93')
    c.fillStyle = g
    c.fillRect(-2, -1, 27, 8)
    const r = new Random(80201)
    for (let j = 0; j < 49; j++) {
      c.beginPath()
      c.moveTo(-1, 1.49 + j * 0.069)
      c.bezierCurveTo(4, 6.44 - j * 0.115, 9, 0.14 + j * 0.095, 13, 2.6 + j * 0.078)
      c.bezierCurveTo(17, 4.6 - j * 0.088, 21, 1.7 + j * 0.064, 24, 2.6 - j * 0.018)
      c.strokeStyle = j % 9 ? '#9ae4ef4b' : '#ffd6a9ac'
      c.lineWidth = j % 9 ? 0.008 : 0.017
      c.stroke()
    }
    c.strokeStyle = '#b7e7ff8e'
    for (let j = 0; j < 370; j++) {
      c.fillStyle = j % 6 === 0 ? '#fcda97' : '#d3f2ff9e'
      c.beginPath()
      c.arc(r.next() * 23, r.next() * 4, 0.004 + 0.013 * r.next(), 0, 2 * pi)
      c.fill()
    }
    for (const [x, y, scale, a] of [
      [6.68, 1.67, 1.22, 0.22],
      [10.12, 2.29, 0.64, -0.25],
      [3.2, 1.13, 0.54, -0.36],
      [16.2, 1.6, 0.83, 0.04],
    ]) {
      c.save()
      c.translate(x, y)
      c.rotate(a)
      c.scale(scale, scale)
      const ray = new Path2D(
        'M-.46 -.49 C-.91 -.35 -1.83 -.76 -2.63 -.83 C-2.35 -.55 -1.51 .29 -.52 .55 L0 .86 L.6 .44 C1.63 .26 2.02 -.44 2.44 -.89 C1.71 -.68 1.11 -.55 .62 -.54 Q.41 -.57 .39 -.85 L.28 -.65 Q0 -.81 -.27 -.62 L-.47 -.86 Z',
      )
      c.fillStyle = '#082945'
      c.fill(ray)
      c.strokeStyle = '#c0f3ff'
      c.lineJoin = 'round'
      c.lineWidth = 0.019
      c.stroke(ray)
      c.stroke(new Path2D('M0 .8Q.11 1.37 .35 1.57T.46 2.37'))
      for (let j = 0; j < 93; j++) {
        const u = (r.next() - 0.5) * 3.1
        c.fillStyle = '#c8e8dfae'
        c.beginPath()
        c.arc(
          u,
          r.next() * (0.78 - 0.32 * Math.abs(u)) - 0.34 - 0.035 * Math.abs(u),
          r.next() * 0.018 + 0.004,
          0,
          2 * pi,
        )
        c.fill()
      }
      c.restore()
    }
    for (let i = 0; i < 76; i++) {
      const x = r.next() * 22,
        y = 1.88 + Math.sin(x * 0.66 + 0.35) * 1.09 + 0.62 * (r.next() - 0.5)
      c.save()
      c.translate(x, y)
      c.rotate(0.53 * Math.cos(x * 0.66 + 0.35))
      const s = 0.037 + 0.062 * r.next()
      c.scale(s, s)
      c.fillStyle = i % 4 ? '#97e5f0b9' : '#ffe0b6'
      c.fill(new Path2D('M-1 0Q0 -1 1 0L1.46 -.45L1.46 .45L1 0Q0 1 -1 0Z'))
      c.restore()
    }
  })
}
