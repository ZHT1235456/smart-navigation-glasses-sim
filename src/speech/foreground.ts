// A second end-of-speech cue for a close speaker over sustained babble.
// Input is the same 512-sample, 16 kHz mono block as Silero. This estimates
// a level change only. It cannot separate or identify individual speakers.
export class ForegroundPause {
  private levels: number[] = []
  private intro: number[] = []
  private baseline?: number
  add(frame: Float32Array) {
    let mean = 0,
      power = 0
    for (const x of frame) {
      mean += x
      power += x * x
    }
    // Subtract the DC component before measuring energy (dBFS).
    const db = 10 * Math.log10(Math.max(1e-12, power / frame.length - (mean / frame.length) ** 2))
    if (this.intro.length < 10 && db > -80) {
      this.intro.push(db)
      if (this.intro.length === 10) {
        const first = this.intro.sort((a, b) => a - b)
        if (first[8] - first[1] <= 14) this.baseline = first[5]
      }
    }
    // The last 1.28 seconds should resemble the initial room sound.
    // Keep up to 3.52 seconds of preceding foreground activity for scale.
    const levels = this.levels
    levels.push(db)
    if (levels.length > 150) levels.shift()
    if (this.baseline === undefined || levels.length < 52) return false
    const tail = levels.slice(-40).sort((a, b) => a - b)
    const ambient = tail[19]
    if (ambient < -64 || Math.abs(this.baseline - ambient) > 6 || tail[35] - tail[5] >= 12) return false
    // A steady fan or an abrupt drop to digital silence is better handled
    // by the primary detector. Look for the changing level of ongoing voices
    // in the last 768 ms, away from the end of the foreground command.
    const recent = levels.slice(-24).sort((a, b) => a - b)
    if (recent[0] < -80 || recent[18] - recent[5] < 2) return false
    const earlier = levels.slice(0, -40).sort((a, b) => b - a)
    // Require several loud frames, not just one click. Leave real silence,
    // faint voices and weak changes to the standard detector or manual V.
    const voice = (earlier[2] + earlier[6]) / 2
    return (
      voice >= -48 &&
      voice - ambient <= 28 &&
      voice - ambient > 14 &&
      tail[35] < voice - 11 &&
      tail[39] < voice - 7.5
    )
  }
}

// When the foreground fades but other people keep talking, feeding the entire
// detection delay to the recognizer can append words from the background.
// Estimate that level over the final second, keeping the unmodified waveform
// between the first and last salient frames, plus generous margins for speech.
export function foregroundAudio(pcm: Float32Array) {
  const size = 320 // 20 ms at 16 kHz
  const levels: number[] = []
  for (let i = 0; i + size <= pcm.length; i += size) {
    let energy = 0
    for (let j = i; j < i + size; j++) energy += pcm[j] * pcm[j]
    levels.push(Math.sqrt(energy / size))
  }
  if (levels.length < 50) return pcm.slice()
  const background = levels.slice(-50).sort((a, b) => a - b)[39]
  if (background < 1e-5) return pcm.slice()
  const prominent = levels.flatMap((level, i) => (level >= 1.8 * background ? [i] : []))
  if (prominent.length < 6) return pcm.slice()
  // Keep 340 ms of lead-in and 420 ms after the last salient frame.
  const start = Math.max(0, prominent[0] - 17) * size
  const end = (prominent[prominent.length - 1] + 22) * size
  return pcm.slice(start, end)
}
