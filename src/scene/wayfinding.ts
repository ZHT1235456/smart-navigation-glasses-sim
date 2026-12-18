import { Build, paint } from './build'
import { catalogue as byId, level, THEMES, type Place, type Pose } from '../core/mall'
import { plan, stats } from '../core/route'

// x increases eastwards and z southwards. Each face is read from the
// positive local z side, just like a storefront. An arrow points down
// the first walkable leg from under the board, never through an atrium.
type Pair = readonly [string, string]
export interface Board extends Pose {
  bay: 'middle' | 'south' | 'east' | 'west' | 'north'
  yaw: number
  front: Pair
  back: Pair
}

export function boards(floor: number): Board[] {
  // Move the middle crossing between displays on each floor. The lift
  // banks, north arcade and south vestibule share structural coordinates.
  return [
    {
      bay: 'middle',
      floor,
      x: floor === 4 ? 0.56 : 0.18,
      z: [-3.88, -2.3, -4, -7.6, 4.15, -3.56][floor],
      yaw: 0,
      front: [floor === 4 ? 'west' : 'escalatorWest', 'wc'],
      back: [floor === 0 ? 'west' : floor === 3 ? 'escalator' : 'east', 'gate'],
    },
    {
      bay: 'south',
      floor,
      x: 0.71,
      z: 20.54,
      yaw: 0,
      front: ['lift', 'liftEast'],
      back: ['gate', 'sofaGate'],
    },
    {
      bay: 'east',
      floor,
      x: 35.8,
      z: 1.5,
      yaw: Math.PI / 2,
      front: ['liftEast', 'escalator'],
      back: ['sofaEast', 's7'],
    },
    {
      bay: 'west',
      floor,
      x: -29.42,
      z: -15.72,
      yaw: -Math.PI / 2,
      front: ['escalatorWest', 'sofaWest'],
      back: ['lift', 's0'],
    },
    {
      bay: 'north',
      floor,
      x: 0.03,
      z: -21.75,
      yaw: 0,
      front: ['s2', 'wc'],
      back: ['escalator', 'escalatorWest'],
    },
  ]
}
type Entry = { place: Place; meters: number; turn: number }
export function boardEntries(board: Board, front: boolean): Entry[] {
  const yaw = board.yaw + (front ? 0 : Math.PI)
  const c = Math.cos(yaw),
    s = Math.sin(yaw)
  return (front ? board.front : board.back)
    .map((key) => {
      const place = byId.get(board.floor + '-' + key)!
      const path = plan(board, place)
      if (path.length < 2) throw new Error('Unreachable sign destination ' + place.id)
      const dx = path[1].x - board.x,
        dz = path[1].z - board.z
      const angle = Math.atan2(c * dx - s * dz, -s * dx - c * dz)
      return { place, meters: Math.round(stats(path).meters), turn: Math.round(angle / (Math.PI / 4)) }
    })
    .sort((a, b) => a.turn - b.turn)
}
const sky = ['#93613f', '#9b5127', '#974c57', '#386487', '#965032', '#674d73']
const chalk = '#fff8e6'
const gold = '#f3cf97'

function symbol(c: CanvasRenderingContext2D, p: Place) {
  // A common 48-unit drawing grid keeps the line weight consistent.
  const path = (d: string) => c.stroke(new Path2D(d))
  c.strokeStyle = gold
  c.fillStyle = gold
  c.lineWidth = 3.5
  c.lineJoin = 'round'
  c.lineCap = 'round'
  if (p.kind === 'wc') {
    for (const x of [12, 36]) {
      c.beginPath()
      c.arc(x, 6, 4.8, 0, 2 * Math.PI)
      c.fill()
    }
    path(
      'M24 2V46M4 27V17Q4 14 8 14H16Q20 14 20 17V27 M9 20V44M15 20V44 M28 31L34 14H38L44 31ZM33 31V44M39 31V44',
    )
  } else if (p.kind === 'lift') {
    c.strokeRect(6, 18, 36, 27)
    path('M24 18V45M10 8L16 2L22 8M16 2V12M26 6L32 12L38 6M32 12V2')
  } else if (p.kind === 'escalator') {
    path('M3 33H11L31 12H45V21H36L16 42H3Z M15 28V14')
    c.beginPath()
    c.arc(15, 7, 4.2, 0, 2 * Math.PI)
    c.fill()
  } else if (p.kind === 'gate' && p.floor === 0) {
    path('M16 36L9 45 M32 36L39 45 M11 20H37 M18 7H30')
    c.beginPath()
    c.roundRect(7, 2, 34, 34, 7)
    c.stroke()
    for (const x of [15, 33]) {
      c.beginPath()
      c.arc(x, 28, 3, 0, 2 * Math.PI)
      c.fill()
    }
  } else if (p.kind === 'gate') {
    path('M22 5H6V43H22 M16 24H44 M34 14L44 24L34 34')
  } else if (p.id.includes('sofa')) {
    path('M8 22V14Q8 7 15 7H33Q40 7 40 14V22 M2 23Q7 19 12 23V30H36V23Q41 19 46 23V38H2Z M8 38V43M40 38V43')
  } else if (p.kind === 'landmark') {
    path(
      'M4 38H44 M24 38V21 M23 21C5 23 6 9 6 5C19 5 25 10 23 21Z M25 29C24 18 37 15 43 15C43 28 35 31 25 29Z',
    )
  } else if (p.kind === 'cinema') {
    path('M5 17H43V43H5Z M5 17L3 8L41 1L43 10Z M13 6L20 14M26 4L33 12M20 24V36L31 30Z')
  } else {
    path('M7 14H41L44 43H4L7 14Z M16 19V9C16 -1 32 -1 32 9V19')
  }
}

function lettering(floor: number, directions: Entry[]) {
  return paint(1344, 216, (c) => {
    const field = c.createLinearGradient(0, 0, 0, 216)
    field.addColorStop(0, '#413932')
    field.addColorStop(0.6, '#312d29')
    field.addColorStop(1, '#282521')
    c.fillStyle = field
    c.fillRect(0, 0, 1344, 216)
    c.fillStyle = sky[floor]
    c.fillRect(0, 0, 210, 216)
    c.fillStyle = chalk
    c.textBaseline = 'middle'
    c.textAlign = 'center'
    c.font = '600 116px "Segoe UI",Arial,sans-serif'
    c.fillText(level(floor), 105, 73, 183)
    c.font = 'bold 36px "Microsoft YaHei UI",sans-serif'
    c.fillText(THEMES[floor], 105, 169, 183)
    c.fillStyle = '#e8c995'
    c.fillRect(208, 0, 5, 216)
    c.fillStyle = '#a0886a'
    c.fillRect(777, 30, 2, 156)
    for (const [i, { place, turn, meters }] of directions.entries()) {
      const start = 214 + i * 566
      c.save()
      c.translate(start + 92, 108)
      c.rotate((turn * Math.PI) / 4)
      c.lineJoin = 'round'
      c.lineCap = 'round'
      c.lineWidth = 16
      c.strokeStyle = chalk
      c.stroke(new Path2D('M0 52V-52 M-45 -8L0 -53L45 -8'))
      c.restore()
      c.fillStyle = chalk
      c.textAlign = 'left'
      c.font = 'bold 77px "Microsoft YaHei UI",sans-serif'
      c.fillText(place.name, start + 177, 74, 372)
      c.save()
      c.translate(start + 179, 127)
      c.scale(1.18, 1.18)
      symbol(c, place)
      c.restore()
      c.font = '600 49px "Segoe UI",Arial,sans-serif'
      c.fillStyle = gold
      c.fillText(meters + ' m', start + 258, 152)
    }
  })
}

// The slatted reveals are wider at the central crossover.
export const suspension = (board: Board) => (board.bay === 'middle' ? 1.33 : 2.235)

export function wayfinding(b: Build, floor: number) {
  for (const board of boards(floor)) {
    b.at(board.x, board.z, board.yaw, () => {
      b.round(0, 3.51, 0, 5.45, 0.91, 0.15, '#3e3631')
      b.box(0, 3.064, 0, 5.356, 0.023, 0.141, '#bc9459', 'brass')
      b.box(0, 3.042, 0, 5.068, 0.024, 0.108, '#ffeac9', 'glow')
      for (const k of [-1, 1]) {
        const support = k * suspension(board)
        b.box(support, 3.979, 0, 0.168, 0.104, 0.133, '#bc9459', 'brass')
        b.box(support, 4.992, 0, 0.184, 0.086, 0.16, '#5a4740', 'metal')
        b.box(support, 4.48, 0, 0.041, 1.041, 0.041, '#534f47')
        b.box(2.706 * k, 3.51, 0, 0.034, 0.883, 0.156, '#c5a378', 'brass')
        b.panel(
          0,
          3.51,
          0.081 * k,
          5.37,
          0.865,
          lettering(floor, boardEntries(board, k > 0)),
          k > 0 ? 0 : Math.PI,
        )
      }
    })
  }
}
