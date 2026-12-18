import { publicAreas, decks, transform, type Block } from './layout'
import type { Pose } from './mall'

export interface RestStop {
  id: string
  name: string
  floor: number
  block: Block
  count: number
  spacing: number
  offset: number
  visitor: number
  anchor: Pose
  seats: Pose[]
  angles: number[]
}

function describe(r: Block, floor: number) {
  if (r.label) return ['seat' + publicAreas[floor].blocks.indexOf(r), r.label]
  if (r.x === -16) return ['bench', '南廊长椅']
  if (r.x === -35) return ['benchWest', '西翼林荫长椅']
  if (r.x === 21) return ['benchNorth', '北廊长椅']
  if (r.x === 37) return ['benchEast', '东庭长椅']
  if (r.type === 'lounge')
    return r.x > 0
      ? ['sofaEast', '东翼沙发区']
      : r.z > 0
        ? ['sofaGate', floor === 1 ? '南门沙发区' : floor === 0 ? '地铁口沙发区' : '南廊沙发区']
        : ['sofaWest', '西庭沙发区']
  return ['benchGarden', r.x < 0 ? '花园长椅' : r.z > 0 ? '南庭花园长椅' : '东翼花园长椅']
}

// A rest stop has a walkable approach in the aisle and a separate seat pose.
// The central seat is always available for the wearer. NPCs use other slots.
export const seatsByFloor: RestStop[][] = publicAreas.map((deck, floor) =>
  deck.blocks
    .filter((r) => r.type === 'seating' || r.type === 'planter' || r.type === 'lounge')
    .map((block) => {
      const [key, name] = describe(block, floor)
      const sofa = block.type === 'lounge',
        rounded = block.type === 'planter'
      const count = sofa ? 4 : rounded ? (block.w >= 5 ? 5 : 4) : 3
      const spacing = Math.min(0.801, (block.w - (rounded ? 0.86 : 0.47)) / count)
      const offset = block.d / 2 - (rounded ? 0.721 : 0.689)
      const visitor = Math.floor(count / 2)
      const angles = Array.from({ length: count }, (_, i) =>
        rounded ? (i - (count - 1) / 2) * spacing * 0.214 : 0,
      )
      const seats = angles.map((angle, i) => {
        const x = (i - (count - 1) / 2) * spacing
        return { floor, ...transform(block, block.face, x, offset - angle * x * 0.5) }
      })
      const anchor = { floor, ...transform(seats[visitor], block.face + angles[visitor], 0, 1.66) }
      return {
        floor,
        block,
        id: floor + '-' + key,
        name,
        count,
        spacing,
        offset,
        visitor,
        anchor,
        seats,
        angles,
      }
    }),
)
export const restStops = seatsByFloor.slice(0, decks.length)
export const restById = new Map(seatsByFloor.flat().map((stop) => [stop.id, stop]))
export function restNear(p: Pose) {
  for (const stop of seatsByFloor[p.floor]) {
    const seat = stop.seats[stop.visitor]
    const offset = transform(
      { x: 0, z: 0 },
      -stop.block.face - stop.angles[stop.visitor],
      p.x - seat.x,
      p.z - seat.z,
    )
    if (offset.z > 0.73 && offset.z < 2.29 && Math.abs(offset.x) < 1.04) return stop
  }
}
