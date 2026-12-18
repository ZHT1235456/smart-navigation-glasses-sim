import * as T from 'three'
import { galleries, isSea } from '../core/ocean'
import { dist, allFloors as floors, heading, wrap, type Place, type Pose } from '../core/mall'
import { visible } from '../core/geometry'
import {
  features,
  infer,
  accepted,
  compareArtwork,
  referenceCrops,
  luminance,
  GLYPH,
  SHAPE,
  W,
  H,
  D,
} from './classifier'
import type { Observation, Tracker } from '../core/localization'

interface Model {
  labels: string[]
  weights: Float32Array
  templates: Float32Array
  glyphs: Uint8Array
}
export interface Scan {
  place?: Place
  message: string
  score: number
  fix?: Observation
  image?: string
  similarity?: number
  glyph?: number
}
const models = new Map<string, Promise<Model>>()
export function loadModel(floor = 1) {
  const prefix = '/vision/' + (isSea(floor) ? 'sea-' : '')
  let loaded = models.get(prefix)
  if (!loaded) {
    loaded = Promise.all([
      fetch(prefix + 'signs.json').then((r) => r.json()),
      fetch(prefix + 'signs.f32').then((r) => r.arrayBuffer()),
      fetch(prefix + 'templates.f32').then((r) => r.arrayBuffer()),
      fetch(prefix + 'glyphs.u8').then((r) => r.arrayBuffer()),
    ])
      .then(([json, buf, shapes, chars]) => {
        const weights = new Float32Array(buf),
          templates = new Float32Array(shapes),
          glyphs = new Uint8Array(chars)
        if (
          json.labels.length * D !== weights.length ||
          json.references !== referenceCrops.length ||
          json.labels.length * referenceCrops.length * GLYPH !== glyphs.length ||
          json.dimensions !== D ||
          json.labels.length * referenceCrops.length * SHAPE !== templates.length
        )
          throw new Error('模型参数无效')
        return { labels: json.labels as string[], weights, templates, glyphs }
      })
      .catch((e) => {
        models.delete(prefix)
        throw e
      })
    models.set(prefix, loaded)
  }
  return loaded
}
export const signHeight = (p: Place) => galleries.get(p.id)?.plaque.y ?? 3.641

export function signLocation(p: Place): Pose {
  const spot = galleries.get(p.id)
  if (spot) return { floor: p.floor, x: spot.plaque.x, z: spot.plaque.z }
  const room = p.room!
  const offset = room.d / 2 - 0.044
  return { floor: p.floor, x: room.x + offset * Math.sin(p.face), z: room.z + offset * Math.cos(p.face) }
}
export function centered(p: Place, pos: Pose, yaw: number) {
  return (
    (!!p.room || p.kind === 'exhibit') &&
    p.floor === pos.floor &&
    dist(pos, p) < 10.8 &&
    Math.abs(wrap(heading(pos, signLocation(p)) - yaw)) < 0.81
  )
}
export function consistent(t: Tracker, yaw: number, p: Place, fix: Observation) {
  const pos = t.estimate
  const dx = p.x - fix.offset.x - pos.x,
    dz = p.z - fix.offset.z - pos.z
  return (
    fix.id === p.id &&
    centered(p, pos, yaw) &&
    Math.hypot(dx, dz) <= Math.max(1.9, 3 * Math.sqrt(t.variance)) &&
    visible(pos, p, 0.02)
  )
}
// Simulation-only detector. Visible storefront meshes supply UNLABELLED proposed
// regions. Only bilinearly resampled colour pixels go to the trained classifier.
function proposals(root: T.Object3D, cam: T.PerspectiveCamera, canvas: HTMLCanvasElement) {
  const candidates: { x: number; y: number; rank: number; m: T.Matrix4; corners: T.Vector3[] }[] = []
  const vp = cam.projectionMatrix.clone().multiply(cam.matrixWorldInverse)
  for (const sign of root.children) {
    if (!(sign instanceof T.Mesh) || !sign.userData.signRegion) continue
    const size = sign.geometry.parameters
    const m = vp
      .clone()
      .multiply(sign.matrixWorld)
      .scale(new T.Vector3(size.width, size.height, 1))
    const p = (x: number, y: number) => new T.Vector3(x, y, 0).applyMatrix4(m)
    const c = p(0, 0)
    if (c.z < 0 || c.z > 1 || Math.abs(c.x) > 0.92 || Math.abs(c.y) > 0.96) continue
    const a = p(-0.5, 0.5),
      b = p(0.5, 0.5),
      d = p(-0.5, -0.5),
      e = p(0.5, -0.5)
    if ([a, b, d, e].some((q) => Math.abs(q.x) > 1 || Math.abs(q.y) > 1 || q.z < 0 || q.z > 1)) continue
    const w = ((b.x - a.x) * canvas.width) / 2,
      h = (Math.min(a.y - d.y, b.y - e.y) * canvas.height) / 2
    if (w < 64 || h < 13 || w / h < 1.85) continue
    const rank = c.x ** 2 + 0.36 * c.y ** 2 - 0.0008 * Math.min(360, w)
    candidates.push({ x: c.x, y: c.y, rank, m, corners: [a, b, d, e] })
  }
  return candidates.sort((a, b) => a.rank - b.rank)
}
function crop(screen: HTMLCanvasElement, { m, corners }: ReturnType<typeof proposals>[number]) {
  // Limit the CPU readback to the projected sign plus one bilinear gutter.
  const u = corners.map((v) => (v.x + 1) * screen.width * 0.5)
  const w = corners.map((v) => (1 - v.y) * screen.height * 0.5)
  const left = Math.max(0, Math.floor(Math.min(...u)) - 1)
  const top = Math.max(0, Math.floor(Math.min(...w)) - 1)
  const img = document.createElement('canvas')
  img.width = Math.min(screen.width, Math.ceil(Math.max(...u)) + 1) - left
  img.height = Math.min(screen.height, Math.ceil(Math.max(...w)) + 1) - top
  const ctx = img.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(screen, left, top, img.width, img.height, 0, 0, img.width, img.height)
  const frame = ctx.getImageData(0, 0, img.width, img.height)
  const small = document.createElement('canvas')
  small.width = W
  small.height = H
  const out = small.getContext('2d')!,
    patch = out.createImageData(W, H)
  const v = new T.Vector3()
  // An illuminated border or brush stroke can be narrower than one output
  // pixel. Integrate over its projected area before reducing to 96 × 18.
  const taps = img.width > W * 3 ? 3 : img.width > W * 1.5 ? 2 : 1
  const rgb = new Float32Array(3)
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      rgb.fill(0)
      for (let j = 0; j < taps; j++)
        for (let i = 0; i < taps; i++) {
          v.set((x + (i + 0.5) / taps) / W - 0.5, 0.5 - (y + (j + 0.5) / taps) / H, 0).applyMatrix4(m)
          const px = Math.max(0, Math.min(img.width - 1.001, (v.x + 1) * 0.5 * screen.width - 0.5 - left))
          const py = Math.max(0, Math.min(img.height - 1.001, (1 - v.y) * 0.5 * screen.height - 0.5 - top))
          const ix = Math.floor(px),
            iy = Math.floor(py),
            fx = px - ix,
            fy = py - iy
          for (let k = 0; k < 3; k++) {
            const i = (iy * img.width + ix) * 4 + k,
              j = i + 4 * img.width
            rgb[k] +=
              (1 - fy) * ((1 - fx) * frame.data[i] + fx * frame.data[i + 4]) +
              fy * ((1 - fx) * frame.data[j] + fx * frame.data[j + 4])
          }
        }
      for (let k = 0; k < 3; k++) patch.data[(y * W + x) * 4 + k] = rgb[k] / (taps * taps)
      patch.data[(y * W + x) * 4 + 3] = 255
    }
  out.putImageData(patch, 0, 0)
  return { pixels: patch.data, image: small.toDataURL() }
}
export function observe(
  model: Model,
  floor: number,
  root: T.Object3D,
  cam: T.PerspectiveCamera,
  screen: HTMLCanvasElement,
): Scan {
  const region = proposals(root, cam, screen)[0]
  if (!region)
    return { message: isSea(floor) ? '请将展牌放入视野' : '未找到完整店招，请调整距离或视角', score: 0 }
  const { pixels, image } = crop(screen, region)
  const vector = features(pixels),
    pred = infer(vector, model.weights)
  const { similarity, glyph } = compareArtwork(
    vector,
    luminance(pixels),
    model.templates,
    model.glyphs,
    pred.index,
  )
  const place = floors[floor].find((p) =>
    p.kind === 'exhibit'
      ? p.sign === model.labels[pred.index]
      : p.name === model.labels[pred.index] && p.room,
  )
  const uncertain = { message: '图像不够清晰，暂不校正', score: pred.score, similarity, glyph, image }
  if (!accepted(pred, similarity, glyph) || !place) return uncertain
  // Pixel ray intersected with the known store-sign height. No camera translation
  // or ground-truth position is passed to the localisation update.
  const sign = signLocation(place)
  const pixelX = (Math.round((region.x * screen.width) / 2) * 2) / screen.width
  const pixelY = (Math.round((region.y * screen.height) / 2) * 2) / screen.height
  const ray = new T.Vector3(pixelX, pixelY, 0.5)
    .applyMatrix4(cam.projectionMatrixInverse)
    .normalize()
    .applyQuaternion(cam.quaternion)
  if (ray.y < 0.045) return uncertain
  const scale = (signHeight(place) - 1.61) / ray.y
  const fix = {
    id: place.id,
    offset: { x: place.x - sign.x + ray.x * scale, z: place.z - sign.z + ray.z * scale },
    sigma: 0.12 + scale * 0.015,
  }
  return { place, score: pred.score, similarity, glyph, fix, message: '识别到 ' + place.name, image }
}
