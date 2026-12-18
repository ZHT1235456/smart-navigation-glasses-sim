// The recognizer only sees a rectified RGB patch. It does not receive a floor,
// store ID, pose, route, or the projection matrix used by the simulated detector.
export const W = 96,
  H = 18
export const D = 32 * 6 + 8
export const threshold = 0.56
export function features(data: Uint8ClampedArray) {
  if (data.length !== W * H * 4) throw new Error('店招图像尺寸无效')
  const vector = new Float32Array(D)
  let red = 0,
    green = 0,
    blue = 0,
    samples = 0
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (x > 12 && x < W - 13) continue
      const k = (y * W + x) * 4
      red += data[k]
      green += data[k + 1]
      blue += data[k + 2]
      samples++
    }
  const r = red / samples,
    g = green / samples,
    b = blue / samples
  const base = r * 0.299 + g * 0.587 + b * 0.114
  for (let i = 0; i < W * H; i++) {
    const y = Math.floor(i / W),
      x = i % W
    const l = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2]
    const feature = Math.floor(y / 3) * 32 + Math.floor(x / 3)
    vector[feature] += Math.max(-0.16, Math.min(1.15, (l - base) / Math.max(42, 255 - base))) / 9
  }
  const mean = (r + g + b) / 3
  vector.set(
    [
      (r - mean) / 24,
      (g - mean) / 24,
      (b - mean) / 24,
      (base - 154) / 36,
      (Math.max(r, g, b) - Math.min(r, g, b)) / 74,
      1,
      Math.max(0, (base - 194) / 16),
      Math.max(0, (79 - base) / 16),
    ],
    192,
  )
  return vector
}
export type Prediction = { index: number; score: number; gap: number }
export function infer(
  features: Float32Array,
  weights: Float32Array,
  out: Float64Array = new Float64Array(weights.length / D),
): Prediction {
  let largest = -Infinity,
    index = -1,
    second = -Infinity
  for (let i = 0; i < out.length; i++) {
    let score = 0
    for (let j = 0; j < D; j++) score += weights[i * D + j] * features[j]
    out[i] = score
    if (score > largest) {
      second = largest
      largest = score
      index = i
    } else if (score > second) second = score
  }
  let sum = 0
  for (let i = 0; i < out.length; i++) {
    out[i] = Math.exp(out[i] - largest)
    sum += out[i]
  }
  for (let i = 0; i < out.length; i++) out[i] /= sum
  return { index, score: out[index], gap: (1 - Math.exp(second - largest)) / sum }
}
// Shape verification is independent of palette. A background that is the
// right colour cannot pass the gate if the glyph layout is missing.
// Same winning crop must explain both the broad layout and the fine edges.
export const referenceCrops = [
  [0, 0],
  [10, 2.5],
  [19, 5],
  [4, 5],
  [19, 1],
] as const
export const SHAPE = 192
export const minShape = 0.72
function shapeScore(v: Float32Array, templates: Float32Array, index: number) {
  const start = index * SHAPE
  let a = 0,
    b = 0,
    aa = 0,
    bb = 0,
    ab = 0
  for (let i = 0; i < SHAPE; i++) {
    const x = v[i],
      y = templates[start + i]
    a += x
    b += y
    aa += x * x
    bb += y * y
    ab += x * y
  }
  const denom = Math.sqrt(Math.max(0, aa - (a * a) / SHAPE) * Math.max(0, bb - (b * b) / SHAPE))
  return denom > 1e-5 ? (ab - (a * b) / SHAPE) / denom : 0
}
export const minGlyph = 0.53
export const GLYPH = W * H
// High-pass strokes, insensitive to tint and overall illumination. Keep raw
// luminance in the reference file so changing the verifier needs no retrain.
export function luminance(rgba: Uint8ClampedArray) {
  const out = new Uint8Array(GLYPH)
  for (let i = 0; i < out.length; i++)
    out[i] = Math.round(0.299 * rgba[4 * i] + 0.587 * rgba[4 * i + 1] + 0.114 * rgba[4 * i + 2])
  return out
}
function strokes(src: Uint8Array) {
  const dst = new Float32Array(GLYPH)
  for (let y = 1; y < H - 1; y++)
    for (let x = 11; x < W - 11; x++) {
      const i = y * W + x
      dst[i] =
        src[i] -
        (src[i - 1] +
          src[i + 1] +
          src[i - W] +
          src[i + W] +
          src[i - W - 1] +
          src[i - W + 1] +
          src[i + W - 1] +
          src[i + W + 1]) /
          8
    }
  return dst
}
function glyphScore(a: Float32Array, glyphs: Uint8Array, index: number) {
  if (index < 1) return 0
  const b = strokes(glyphs.subarray(index * GLYPH, (index + 1) * GLYPH))
  let best = 0
  for (const dy of [-1, 0, 1])
    for (const dx of [-1, 0, 1]) {
      let aa = 0,
        bb = 0,
        ab = 0
      const d = dy * W + dx
      for (let y = 1; y < 16; y++)
        for (let x = 16; x < W - 16; x++) {
          const i = y * W + x,
            u = a[i],
            v = b[i + d]
          aa += u * u
          bb += v * v
          ab += u * v
        }
      if (aa > 0 && bb > 0) best = Math.max(best, ab / Math.sqrt(aa * bb))
    }
  return best
}
export function accepted(pred: Prediction, similarity: number, glyph: number) {
  return (
    pred.index > 0 &&
    pred.score >= threshold &&
    pred.gap >= 0.23 &&
    similarity >= minShape &&
    glyph >= minGlyph
  )
}

export function compareArtwork(
  v: Float32Array,
  gray: Uint8Array,
  templates: Float32Array,
  glyphs: Uint8Array,
  label: number,
) {
  let similarity = 0,
    glyph = 0,
    best = -Infinity
  if (label <= 0) return { similarity, glyph }
  const a = strokes(gray)
  for (let i = 0; i < referenceCrops.length; i++) {
    const index = label * referenceCrops.length + i
    const layout = shapeScore(v, templates, index)
    if (layout - minShape <= best) continue
    const edges = glyphScore(a, glyphs, index)
    const score = Math.min(layout - minShape, edges - minGlyph)
    if (score > best) {
      best = score
      similarity = layout
      glyph = edges
    }
  }
  return { similarity, glyph }
}
