import { edits } from './speech-score'
// A reproducible, single-speaker regression suite, not a real microphone trial.
// No browser, internet access or speech service is needed.
import { createEngine, transcribe } from '../src/speech/engine'
import { startOffset } from '../src/speech/onset'
import { createDetector, detectorName, ActivityTracker } from '../src/speech/detector'
import { reviewSpeech } from '../src/speech/lexicon'
import { readFileSync as read, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'

import { fixture, refs, sea, normalize } from './speech-fixtures'
import { foregroundAudio } from '../src/speech/foreground'
const hash = (data: Uint8Array | string) => createHash('sha256').update(data).digest('hex')
const files: Record<string, string> = {}
async function load(name: string) {
  const bytes = read('public/speech/' + name)
  files[name] = hash(bytes)
  return bytes
}
const engine = await createEngine(load)
const detector = await createDetector(() => load(detectorName))
let seed = 84
const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296 - 0.5
function waveform(index: number, noisy: boolean) {
  const { samples, power } = fixture(index)
  if (noisy) {
    // Fixed-seed filtered noise, SNR 10 dB across the whole untrimmed clip.
    let state = 0
    const noise = samples.map(() => (state = state * 0.84 + rand() + rand()))
    const scale = Math.sqrt(power / noise.reduce((v, x) => v + x * x, 0) / 10)
    for (let j = 0; j < samples.length; j++) samples[j] += noise[j] * scale
  }
  return samples
}
function recognize(pcm: Float32Array) {
  const track = new ActivityTracker(detector)
  // Simulate waiting for the end-of-speech indication after playback.
  const input = new Float32Array(pcm.length + 24000)
  input.set(pcm)
  let end = input.length,
    endpoint = false
  for (let i = 0; i < input.length; i += 1024) {
    if (track.push(input.subarray(i, i + 1024))) {
      end = Math.min(input.length, i + 1024)
      endpoint = true
      break
    }
  }
  const audio = input.subarray(0, end)
  return {
    raw: transcribe(
      engine,
      track.foregroundEnd
        ? foregroundAudio(audio.subarray(0, track.foregroundEnd))
        : audio.slice(startOffset(audio)),
    ),
    speech: track.speaking,
    endpoint,
    endMs: Math.round(end / 16),
    clipMs: Math.round(pcm.length / 16),
  }
}
const sets = []
for (const noisy of [false, true]) {
  for (const [group, begin, end] of [
    ['development', 0, 42],
    ['additional', 42, 74],
  ] as const) {
    const rows: {
      index: number
      venue: string
      reference: string
      raw: string
      draft: string
      speech: boolean
      endpoint: boolean
      endMs: number
      clipMs: number
    }[] = []
    for (let i = begin; i < end; i++) {
      const audio = waveform(i, noisy)
      const reference = normalize(refs[i])
      const result = recognize(audio)
      const raw = result.raw
      const draft = reviewSpeech(raw, sea.has(i))
      rows.push({ index: i, venue: sea.has(i) ? 'aquarium' : 'mall', reference, ...result, draft })
    }
    const score = (key: 'raw' | 'draft') => {
      let exact = 0,
        changes = 0,
        characters = 0
      for (const item of rows) {
        const actual = normalize(item[key])
        if (item.reference === actual) exact++
        changes += edits(item.reference, actual)
        characters += item.reference.length
      }
      return {
        exact,
        total: rows.length,
        changes,
        characters,
        cerPercent: +((100 * changes) / characters).toFixed(2),
      }
    }
    const stats = {
      group,
      condition: noisy ? '10 dB' : 'clean',
      voiceDetected: rows.filter((x) => x.speech).length,
      endpointDetected: rows.filter((x) => x.endpoint).length,
      raw: score('raw'),
      draft: score('draft'),
    }
    console.log(JSON.stringify(stats))
    sets.push({ ...stats, rows })
  }
}
engine.free()
detector.free()
writeFileSync(
  'reports/offline-speech.json',
  JSON.stringify(
    {
      model: 'sherpa-onnx-paraformer-zh-2023-09-14 (INT8)',
      runtime: '@sherpaw/asr and @sherpaw/vad 0.3.0 (WebAssembly)',
      input:
        'Single synthetic Mandarin voice, 16 kHz mono, 64 ms packets, Silero VAD 5.1.2 plus the foreground pause rule with up to 1.5 s of zero padding for endpoint detection. No microphone or real venue recordings.',
      method:
        'Exact utterances and character error rate after removing punctuation and whitespace. The raw transcript uses unmodified Paraformer output. Drafts apply venue spelling normalization. The two groups are regression cases, not a blind accuracy benchmark.',
      noise:
        '10 dB across each entire clip, first-order filtered pseudo-random sequence (0.84), initial seed 84.',
      files,
      sets,
    },
    null,
    2,
  ) + '\n',
)
for (const s of sets) assert.equal(s.voiceDetected + s.endpointDetected, 2 * s.rows.length)
const [dev, additional, , noisy] = sets
assert.ok(
  dev.draft.exact >= 39 && additional.draft.exact >= 27 && noisy.draft.exact >= 23,
  'Unexpected speech regression',
)
for (const i of [0, 3, 11]) assert.equal(normalize(dev.rows[i].draft), dev.rows[i].reference)
