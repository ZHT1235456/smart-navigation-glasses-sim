import { catalogue, dist, wrap, type Place, type Pose } from '../core/mall'
import { visible } from '../core/geometry'
import { sightline } from '../scene/arrival'
import {
  ConfirmView,
  describe,
  width,
  height,
  passes,
  rankView,
  vectorLength,
  type Reference,
} from './panorama'

// All sources are virtual camera survey frames, with no HUD or actors.
// A floor is known from the last portal crossing. Compare every surveyed
// place on that floor before applying the independent pose checks.
export const stations = [
  ...Array.from({ length: 6 }, (_, i) => [i + '-west', i + '-east', i + '-gate']).flat(),
  '6-mural',
  '6-gate',
  ...[...catalogue.values()].filter((p) => p.kind === 'exhibit').map((p) => p.id),
].map((id) => catalogue.get(id)!)
const keys = stations.flatMap((p) =>
  ((p.floor === 2 || p.floor === 4) && p.id.endsWith('-west') ? [-1, 1] : [1]).flatMap((dir) =>
    [-2, -1, 0, 1, 2].map((sample) => ({ place: p, sample, dir })),
  ),
)
export const surveys = keys.map(({ place, sample, dir }) => {
  const sight = sightline(place, dir)!
  const outside = Math.abs(sample) > 1
  const yaw = outside ? -0.058 * sample : 0.118 * sample
  const pitch = outside ? 0.017 : 0.026 * sample
  return {
    id: place.id,
    yaw: sight.yaw + yaw,
    pitch: sight.pitch + pitch,
    shift: (outside ? 0.401 : 0.38) * sample,
  }
})
export function readBank(bytes: Uint8Array) {
  if (bytes.length !== keys.length * vectorLength) throw Error('Invalid survey')
  const floors: Reference[][] = Array.from({ length: 8 }, () => [])
  keys.forEach(({ place }, i) =>
    floors[place.floor].push({
      id: place.id,
      vector: bytes.subarray(i * vectorLength, (i + 1) * vectorLength),
    }),
  )
  return floors
}
let loaded: Promise<Reference[][]> | undefined
export function viewBank() {
  if (!loaded)
    loaded = fetch('/vision/views.u8')
      .then((r) => {
        if (!r.ok) throw Error('Missing survey')
        return r.arrayBuffer()
      })
      .then((b) => readBank(new Uint8Array(b)))
      .catch((e) => {
        loaded = undefined
        throw e
      })
  return loaded
}
let context: CanvasRenderingContext2D | null = null
export function imageVector(source: HTMLCanvasElement, fov: number) {
  if (!context) {
    const c = document.createElement('canvas')
    c.width = width
    c.height = height
    context = c.getContext('2d', { willReadFrequently: true, alpha: false })
    if (!context) return
    context.imageSmoothingQuality = 'high'
  }
  // Match the vertical angular extent even for the wider FOV of a portrait window.
  const h = Math.min(
    (source.width * height) / width,
    (source.height * 0.85 * Math.tan((33 * Math.PI) / 180)) / Math.tan((fov * Math.PI) / 360),
  )
  const w = (h * width) / height
  if (w < width * 0.8) return
  context.drawImage(source, (source.width - w) / 2, (source.height - h) / 2, w, h, 0, 0, width, height)
  return describe(context.getImageData(0, 0, width, height).data)
}

export function inFrame(place: Place, pos: Pose, yaw: number, pitch: number) {
  if (place.floor !== pos.floor || dist(place, pos) >= 5.65) return false
  const angle = sightline(place, yaw)
  return (
    !!angle &&
    Math.abs(wrap(yaw - angle.yaw)) < 0.335 &&
    Math.abs(pitch - angle.pitch) < 0.245 &&
    visible(pos, place, 0.04)
  )
}

export class ViewFinder {
  private stable = new ConfirmView()
  private table?: Reference[][]
  private attempted = false
  warm() {
    if (this.attempted) return
    this.attempted = true
    void viewBank()
      .then((b) => {
        this.table = b
      })
      .catch(() => {
        this.attempted = false
      })
  }
  reset() {
    this.stable.reset()
  }
  observe(source: HTMLCanvasElement, fov: number, pos: Pose, yaw: number, pitch: number, now: number) {
    if (!stations.some((p) => inFrame(p, pos, yaw, pitch))) {
      this.reset()
      return
    }
    if (!this.table) {
      this.warm()
      return
    }
    const vector = imageVector(source, fov)
    const result = vector ? rankView(vector, this.table[pos.floor]) : undefined
    const place = result && passes(result) ? catalogue.get(result.id) : undefined
    if (
      !this.stable.accept(place && inFrame(place, pos, yaw, pitch) ? place.id : undefined, now) ||
      !place ||
      !result
    )
      return
    return { place, score: result.score }
  }
}
