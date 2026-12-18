import { galleries } from '../core/ocean'
import { catalogue as byId, dist, heading, wrap, type Place } from '../core/mall'
import { PHOTO_LIMIT, NEARBY } from '../core/memory'
import type { Simulator } from '../core/simulator'
import { decks } from '../core/layout'
import { lightCenter } from './lightfall'

// Expected direction for the view matcher and fixture cameras. Reaching a
// landmark never causes the simulated wearer's eyes or body to turn.
export function sightline(p: Place, incoming: number) {
  if (p.id === '6-mural') return { yaw: 0.134, pitch: 0.114 }
  const exhibit = galleries.get(p.id)
  if (exhibit) return { yaw: -p.face, pitch: exhibit.pitch + (p.id === '6-tunnel' ? 0.156 : 0.112) }
  if (p.id.endsWith('-west')) {
    // A bridge is on the path, so face along it in the direction of travel.
    if (decks[p.floor].bridge)
      return { yaw: Math.sin(incoming) < 0 ? -Math.PI / 2 : Math.PI / 2, pitch: -0.35 }
    return { yaw: heading(p, lightCenter), pitch: p.floor > 1 ? -0.46 : 0.065 }
  }
  if (p.id.endsWith('-east'))
    return { yaw: heading(p, { x: 17, z: 1 }), pitch: p.floor > 1 ? -0.476 : p.floor === 1 ? 0.176 : 0.063 }
  if (p.id.endsWith('-gate')) return { yaw: -p.face, pitch: 0.138 }
  if (/-display\d+$/.test(p.id)) return { yaw: -p.face, pitch: 0.028 }
}

// An existing visit is required by the caller. A matching view can add
// context to that visit, but cannot identify a place or change positioning.
export function landmarkVisit(sim: Simulator, pitch: number) {
  if (!sim.detector.recorded || sim.moving || sim.round || sim.seat || sim.transfer) return
  const visit = sim.memory[0]
  if (
    !visit ||
    visit.photo ||
    sim.detector.id !== visit.id ||
    sim.pos.floor !== visit.floor ||
    dist(visit, sim.pos) >= NEARBY
  )
    return
  const place = byId.get(visit.id)
  const target = place && sightline(place, sim.yaw)
  if (target && Math.abs(wrap(target.yaw - sim.yaw)) < 0.3 && Math.abs(target.pitch - pitch) < 0.25)
    return visit
}

export function landmarkThumbnail(source: HTMLCanvasElement) {
  const w = 192,
    h = 112
  const scale = Math.min(source.width / w, source.height / h) * 0.85
  if (scale < 0.5) return
  const image = document.createElement('canvas')
  image.width = w
  image.height = h
  const ctx = image.getContext('2d', { alpha: false })
  if (!ctx) return
  ctx.imageSmoothingQuality = 'high'
  // Copy only the virtual camera, never the HUD, desktop or a physical camera.
  const width = w * scale,
    height = h * scale
  ctx.drawImage(source, (source.width - width) / 2, (source.height - height) / 2, width, height, 0, 0, w, h)
  for (const quality of [0.82, 0.58]) {
    const data = image.toDataURL('image/jpeg', quality)
    if (data.startsWith('data:image/jpeg;base64,') && data.length <= PHOTO_LIMIT) return data
  }
}

// Reproducible camera inputs for evaluation scripts and tests only.
export function arrivalTurn(p: Place, yaw: number, pitch: number) {
  const target = sightline(p, yaw)
  if (!target) return
  const dy = wrap(target.yaw - yaw)
  const dp = target.pitch - pitch
  // A smoothstep peaks at 1.5 / duration. Cap horizontal rotation at
  // 120 degrees/s and vertical at 60 degrees/s in real time, even at 8x.
  const duration = Math.max(0.52, (Math.abs(dy) * 2.25) / Math.PI, (Math.abs(dp) * 4.5) / Math.PI)
  let elapsed = 0
  return {
    step(dt: number) {
      elapsed = Math.min(elapsed + Math.max(0, dt), duration)
      const t = elapsed / duration
      const k = t * t * (3 - 2 * t)
      return { yaw: wrap(yaw + dy * k), pitch: pitch + dp * k, done: elapsed === duration }
    },
  }
}
