// Indoor view recognition. A coarse, contrast-normalised grid compares
// a live frame with surveyed views of non-text landmarks. The descriptor
// sees only image pixels. It does not consult the route or the scene graph.
const cols = 12,
  rows = 10,
  cell = 8,
  stride = 12
export const width = cols * cell,
  height = rows * cell
export const vectorLength = cols * rows * stride
export interface Reference {
  id: string
  vector: Uint8Array
}
export interface ViewResult {
  id: string
  score: number
  margin: number
}
export function describe(pixels: Uint8ClampedArray) {
  if (pixels.length !== width * height * 4) throw Error('Unexpected view dimensions')
  const grey = new Uint8Array(width * height)
  let sum = 0,
    square = 0
  for (let i = 0; i < grey.length; i++) {
    const t = i * 4
    const value = (pixels[t] * 77 + pixels[t + 1] * 150 + pixels[t + 2] * 29) >> 8
    grey[i] = value
    sum += value
    square += value * value
  }
  if (square / grey.length - (sum / grey.length) ** 2 < 80) return
  const bins = new Float32Array(vectorLength)
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const j = (Math.floor(y / cell) * cols + Math.floor(x / cell)) * stride
      const i = y * width + x
      for (let c = 0; c < 3; c++) bins[j + 9 + c] += pixels[4 * i + c]
      if (!x || !y || x === width - 1 || y === height - 1) continue
      const dx = grey[i + 1] - grey[i - 1],
        dy = grey[i + width] - grey[i - width]
      const weight = Math.min(85, Math.sqrt(dx * dx + dy * dy)) - 3
      if (weight <= 0) continue
      let angle = Math.atan2(dy, dx) * (8 / Math.PI)
      if (angle < 0) angle += 8
      const lo = Math.floor(angle)
      const frac = angle - lo
      bins[j + (lo & 7)] += weight * (1 - frac)
      bins[j + ((lo + 1) & 7)] += weight * frac
    }
  // A ninth orientation bin encodes low contrast instead of amplifying
  // compression noise on flat walls. Square roots bound dominant edges.
  const out = new Uint8Array(vectorLength)
  for (let j = 0; j < vectorLength; j += stride) {
    let mass = (bins[j + 8] = 158)
    for (let k = 0; k < 8; k++) mass += bins[j + k]
    for (let k = 0; k < 9; k++) out[j + k] = Math.round(255 * Math.sqrt(bins[j + k] / mass))
    for (let k = 9; k < 12; k++) out[j + k] = Math.round(bins[j + k] / (cell * cell))
  }
  return out
}
function mismatch(a: Uint8Array, b: Uint8Array, sx: number, sy: number) {
  let loss = 0,
    total = 0
  const y1 = Math.max(-sy, 0),
    y2 = Math.min(rows - sy, rows)
  const x1 = Math.max(-sx, 0),
    x2 = Math.min(cols - sx, cols)
  for (let y = y1; y < y2; y++) {
    let i = (y * cols + x1) * stride,
      j = i + (sy * cols + sx) * stride
    for (let x = x1; x < x2; x++, i += stride, j += stride) {
      let diff = 0
      for (let c = 0; c < 9; c++) {
        const t = a[i + c] - b[j + c]
        diff += t * t
      }
      const edge = Math.sqrt(diff / (2 * 255 * 255))
      let colour = 0
      for (let c = 9; c < 12; c++) colour += Math.abs(a[i + c] - b[j + c])
      // Limit the cost of an occluded cell. A moving visitor should not
      // overwhelm the rest of a landmark. Retain colour for same-name tanks.
      const d = Math.min(0.62, edge * 0.58 + Math.min(1, colour / 258) * 0.42)
      const w = x > 1 && x < cols - 2 && y > 0 && y < rows - 1 ? 1 : 0.72
      total += w
      loss += d * w
    }
  }
  return loss / total + 0.009 * (Math.abs(sx) + Math.abs(sy))
}
export function rankView(sample: Uint8Array, bank: Reference[]): ViewResult | undefined {
  if (!bank.length || sample.length !== vectorLength) return
  const byId = new Map<string, number>()
  for (const ref of bank) {
    let dist = 1
    for (let y = -1; y <= 1; y++)
      for (let x = -1; x <= 1; x++) dist = Math.min(dist, mismatch(sample, ref.vector, x, y))
    if (dist < (byId.get(ref.id) ?? 1)) byId.set(ref.id, dist)
  }
  const [best, second] = Array.from(byId.entries()).sort((a, b) => a[1] - b[1])
  if (!best || !second) return
  return { id: best[0], score: 1 - best[1], margin: second[1] - best[1] }
}
export const passes = (result?: ViewResult) => !!result && result.score >= 0.73 && result.margin >= 0.043

export class ConfirmView {
  private id = ''
  private at = -Infinity
  reset() {
    this.id = ''
    this.at = -Infinity
  }
  accept(id: string | undefined, now: number) {
    if (!id) {
      this.reset()
      return false
    }
    const dt = now - this.at
    if (this.id === id && dt >= 0 && dt < 0.27) return false
    const stable = this.id === id && dt >= 0.27 && dt <= 1.4
    this.id = id
    this.at = now
    return stable
  }
}
