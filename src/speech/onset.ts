import { foregroundAudio } from './foreground'
import type { Decode } from './protocol'

export const sampleRate = 16000
// The AudioContext normally supplies 16 kHz. Other devices can negotiate
// a higher rate. Average each output interval to avoid decimating one
// channel at an arbitrary phase, and preserve amplitude for the meter.
export function mono16k(block: Float32Array, rate: number): Float32Array {
  if (rate === sampleRate) return block
  if (!block.length) return block
  const frames = Math.max(1, Math.round((block.length * sampleRate) / rate))
  const result = new Float32Array(frames)
  const span = block.length / frames
  for (let i = 0; i < frames; i++) {
    const a = i * span,
      b = (i + 1) * span
    let sum = 0
    for (let j = Math.floor(a); j < Math.min(b, block.length); j++)
      sum += block[j] * (Math.min(j + 1, b) - Math.max(j, a))
    result[i] = sum / span
  }
  return result
}
// Only remove a long, quiet lead-in. Keep at least 550 ms before the first
// audible frame. Never delete pauses or trailing qualifiers within the phrase.
export function startOffset(audio: Float32Array) {
  if (audio.length <= sampleRate) return 0
  for (let i = 0; i + 160 <= audio.length; i += 160) {
    let power = 0
    for (let j = i; j < i + 160; j++) power += audio[j] * audio[j]
    if (power > 160 * 0.0015 ** 2) return i > sampleRate ? i - 8800 : 0
  }
  return 0
}

// Prefixes are provisional and optional. Only one pass can be in flight.
// A complete utterance always takes priority over another prefix.
export class Utterance {
  private audio = new Float32Array(16 * sampleRate)
  private decoder?: Decode
  private pending = false
  private ended = false
  private foregroundEnd = 0
  private closed = false
  private previous = ''
  private speechAt = -1
  private next = Math.round(0.9 * sampleRate)
  length = 0
  constructor(
    private readonly partial: (text: string) => void,
    private readonly commit: (text: string) => void,
    private readonly error: () => void,
  ) {}
  connect(decode: Decode) {
    if (this.closed) return
    this.decoder = decode
    this.schedule()
  }
  detected() {
    if (this.speechAt < 0) {
      this.speechAt = this.length
      this.next = Math.max(this.next, this.length + Math.round(0.22 * sampleRate))
    }
  }
  feed(pcm: Float32Array) {
    if (this.closed || this.ended) return
    const count = Math.min(pcm.length, this.audio.length - this.length)
    this.audio.set(pcm.subarray(0, count), this.length)
    this.length += count
    this.schedule()
  }
  finish(foregroundEnd = 0) {
    if (this.ended || this.closed) return
    this.foregroundEnd = foregroundEnd
    this.ended = true
    this.schedule()
  }
  cancel() {
    this.closed = true
    this.previous = ''
    this.audio.fill(0)
    this.audio = new Float32Array(0)
    this.decoder = undefined
  }
  private schedule() {
    if (!this.decoder || this.pending || this.closed) return
    const final = this.ended
    if (!final && (this.speechAt < 0 || this.length < this.next || this.length > 8 * sampleRate)) return
    const all = this.audio.subarray(0, this.length)
    const pcm =
      final && this.foregroundEnd
        ? foregroundAudio(all.subarray(0, this.foregroundEnd))
        : all.slice(startOffset(all))
    const decode = this.decoder
    if (pcm.length < 1600) {
      if (final) this.commit('')
      return
    }
    this.pending = true
    this.next = this.length + Math.round((this.length > 3 * sampleRate ? 1.15 : 0.58) * sampleRate)
    void decode(pcm)
      .then((text) => {
        if (this.closed) return
        if (final) this.commit(text)
        else if (!this.ended) {
          // Prefix recognition can invent an ending at a cut syllable. Only
          // caption characters shared by two successive partial hypotheses.
          // Never use this provisional text in the route planner.
          const current = Array.from(text.trim())
          const prior = Array.from(this.previous)
          let n = 0
          while (n < current.length && current[n] === prior[n] && current[n] !== '�') n++
          this.previous = text.trim()
          if (n >= 2) this.partial(current.slice(0, n).join('').trimEnd())
        }
      })
      .catch(() => {
        if (!this.closed && final) this.error()
      })
      .finally(() => {
        this.pending = false
        if (!final && this.ended && !this.closed) this.schedule()
      })
  }
}
