import { dist } from './mall'
import { exhibits, galleries, type Gallery } from './ocean'
import type { Simulator } from './simulator'

export interface Sighting {
  id: string
  image: string
  at: number
}
export interface Viewfinder {
  place: Gallery
  zoom: number
  ready: boolean
  hint: string
  request: boolean
  retry?: number
  miss?: string
  shot?: Sighting
}

export const PICTURE_LIMIT = 50_000
// This is a game collection. It neither creates visits nor supplies a
// position, identity or observation to the localization pipeline.
export function album(value: unknown): Sighting[] {
  if (!Array.isArray(value)) return []
  const seen = new Set<string>()
  const out: Sighting[] = []
  for (const entry of value.slice(0, 40)) {
    if (
      !entry ||
      !galleries.has(entry.id) ||
      seen.has(entry.id) ||
      !Number.isFinite(entry.at) ||
      entry.at < 0 ||
      typeof entry.image !== 'string' ||
      entry.image.length > PICTURE_LIMIT ||
      !/^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/]+={0,2}$/.test(entry.image)
    )
      continue
    seen.add(entry.id)
    out.push({ id: entry.id, image: entry.image, at: entry.at })
  }
  return out
}
export function inRange(s: Simulator) {
  if (!s.sea || s.transfer || s.seat || s.moving) return
  return exhibits.find((p) => p.floor === s.truth.floor && dist(p, s.truth) < 2.32)
}
export function openLens(s: Simulator) {
  const place = inRange(s)
  if (!place) return false
  s.lens = { place, zoom: 1, hint: '寻找' + place.subject, ready: false, request: false }
  return true
}
export function collect(s: Simulator, image: string) {
  const f = s.lens
  if (!f || f.shot || !f.ready || inRange(s) !== f.place) return false
  const shot = album([{ id: f.place.id, at: Date.now(), image }])[0]
  if (!shot) return false
  f.shot = shot
  s.sightings = [shot, ...s.sightings.filter((i) => i.id !== shot.id)]
  s.onChange()
  return true
}
