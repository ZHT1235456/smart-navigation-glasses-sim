import { exhibits } from '../src/core/ocean'
import { exhibitSign } from '../src/scene/seaGraphics'
import { storeSign } from '../src/scene/ink'
import { places } from '../src/core/mall'
import { features, W, H, luminance, GLYPH, SHAPE, referenceCrops } from '../src/vision/classifier'
import { Random } from '../src/core/localization'

// Rasterise the exact fictional shop signs using the browser's own type renderer.
const sea = location.search.includes('aquarium')
const labels = sea
  ? ['未知', ...exhibits.map((g) => g.sign)]
  : ['未知', ...new Set(places.filter((p) => p.room).map((p) => p.name))]
const images = sea
  ? exhibits.map((p, i) => ({ canvas: exhibitSign(p).image as HTMLCanvasElement, label: i + 1 }))
  : places
      .filter((p) => p.room)
      .map((p) => ({
        canvas: storeSign(p).image as HTMLCanvasElement,
        label: labels.indexOf(p.name),
      }))
const canvas = document.createElement('canvas')
canvas.width = W
canvas.height = H
const ctx = canvas.getContext('2d', { willReadFrequently: true })!
ctx.imageSmoothingQuality = 'high'
// References are deterministic crops of the canonical artwork, not test data.
// The four margins model the optical change from outer trim to inner light box.
const glyphs = new Uint8Array(labels.length * referenceCrops.length * GLYPH)
const templates = new Float32Array(labels.length * referenceCrops.length * SHAPE)
for (const { canvas: source, label } of images) {
  for (const [k, [x, y]] of referenceCrops.entries()) {
    ctx.drawImage(source, x, y, source.width - 2 * x, source.height - 2 * y, 0, 0, W, H)
    const tile = ctx.getImageData(0, 0, W, H).data
    const i = label * referenceCrops.length + k
    glyphs.set(luminance(tile), i * GLYPH)
    templates.set(features(tile).subarray(0, SHAPE), i * SHAPE)
  }
}
function encode(bytes: Uint8Array) {
  let s = ''
  for (let i = 0; i < bytes.length; i += 16384) s += String.fromCharCode(...bytes.subarray(i, i + 16384))
  return btoa(s)
}
function examples(seed: number, count: number, evaluate = false) {
  const rng = new Random(seed),
    rand = () => rng.next()
  const rows: number[] = []
  const inputs = evaluate ? new Uint8Array((images.length + 9) * count * GLYPH) : new Uint8Array()
  let index = 0
  const add = (label: number, data: Uint8ClampedArray) => {
    rows.push(label, ...features(data))
    if (evaluate) inputs.set(luminance(data), index++ * GLYPH)
  }
  for (const { canvas: source, label } of images) {
    for (let n = 0; n < count; n++) {
      ctx.fillStyle = '#777'
      ctx.fillRect(0, 0, W, H)
      const sx = rand() * 22,
        sy = rand() * 6
      ctx.drawImage(source, sx, sy, 1024 - sx - rand() * 21, 192 - sy - rand() * 6, 0, 0, W, H)
      const data = ctx.getImageData(0, 0, W, H).data
      const brightness = 0.878 + rand() * 0.18,
        shift = rand() * 12
      const tint = [rand() * 7, rand() * 7, rand() * 7]
      for (let i = 0; i < data.length; i += 4)
        for (let c = 0; c < 3; c++)
          data[i + c] = data[i + c] * brightness + shift + tint[c] + 3.2 * rng.normal()
      add(label, data)
    }
  }
  for (let i = 0; i < count * 9; i++) {
    const c0 = rand() * 248,
      c1 = rand() * 248,
      c2 = rand() * 248
    ctx.fillStyle = 'rgb(' + c0 + ',' + c1 + ',' + c2 + ')'
    ctx.fillRect(0, 0, W, H)
    if (i % 3) {
      ctx.fillStyle = '#dedbd2'
      for (let j = 0; j < 7; j++) ctx.fillRect(rand() * W, rand() * H, rand() * 48, rand() * 11)
    }
    add(0, ctx.getImageData(0, 0, W, H).data)
  }
  return { rows: encode(new Uint8Array(new Float32Array(rows).buffer)), inputs: encode(inputs) }
}
Object.assign(window, {
  dataset: () => ({
    labels,
    glyphs: encode(glyphs),
    templates: encode(new Uint8Array(templates.buffer)),
    train: examples(104729, 48),
    test: examples(524287, 12, true),
  }),
})
