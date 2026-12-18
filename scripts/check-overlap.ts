// A diagnostic for the case where another conversation never goes quiet.
// No background speech or decoded transcript is stored. An automatic result
// counts only if it arrives within the recording plus two seconds of babble.
import { readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { fixture, refs, normalize, sea } from './speech-fixtures'
import { openMandarinTest } from './fleurs-test'
import { sampleRate, startOffset } from '../src/speech/onset'
import { createEngine, transcribe } from '../src/speech/engine'
import { ActivityTracker, createDetector, detectorName } from '../src/speech/detector'
import { foregroundAudio } from '../src/speech/foreground'
import { reviewSpeech } from '../src/speech/lexicon'

const { manifest, clips } = await openMandarinTest()
const read = async (name: string) => readFileSync('public/speech/' + name)
const vad = await createDetector(() => read(detectorName))
const backgrounds: Float32Array[] = []
const energy = (x: Float32Array) => x.reduce((s, a) => s + a * a, 0) / x.length
let eligible = 0,
  additionalEndpoints = 0
for await (const { samples } of clips) {
  if (samples.length >= 18 * sampleRate && backgrounds.length < 12) {
    const scale = 1 / Math.sqrt(energy(samples))
    backgrounds.push(samples.map((a) => a * scale))
  }
  if (samples.length > 15 * sampleRate) continue
  const guard = new ActivityTracker(vad)
  const padded = new Float32Array(samples.length + 1.5 * sampleRate)
  padded.set(samples)
  for (let i = 0; i < padded.length; i += 1024) {
    if (guard.push(padded.subarray(i, i + 1024))) {
      if (guard.foregroundEnd) additionalEndpoints++
      break
    }
  }
  eligible++
  if (eligible % 150 === 0) console.log('Read speech', eligible, additionalEndpoints)
}
assert.equal(eligible, 749)
assert.equal(backgrounds.length, 12)
const model = await createEngine(read)
function endpoint(input: Float32Array, mode: 'command' | 'vad') {
  const tracking = new ActivityTracker(vad, mode)
  for (let i = 0; i < input.length; i += 1024) {
    if (tracking.push(input.subarray(i, i + 1024)))
      return {
        end: tracking.foregroundEnd || Math.min(input.length, i + 1024),
        assisted: !!tracking.foregroundEnd,
      }
  }
  return { end: 0, assisted: false }
}
const rounds = []
for (const set of [0, 1]) {
  const back = backgrounds.slice(6 * set, 6 * (set + 1))
  let normal = 0,
    ended = 0,
    assisted = 0,
    raw = 0,
    draft = 0,
    tooEarly = 0,
    alone = 0,
    scaled = 0
  for (let i = 0; i < refs.length; i++) {
    const { samples } = fixture(i)
    const total = samples.length + sampleRate * 2
    const crowd = new Float32Array(total)
    for (const [j, clip] of back.entries()) {
      const start = sampleRate + ((i * 29473 + j * 8191) % (clip.length - total - 2 * sampleRate))
      for (let k = 0; k < total; k++) crowd[k] += clip[k + start]
    }
    const ratio = Math.sqrt(energy(samples) / (energy(crowd.subarray(0, samples.length)) * 10))
    const speech = crowd.map((x, k) => x * ratio + (samples[k] ?? 0))
    const peak = speech.reduce((v, x) => Math.max(v, Math.abs(x)), 0)
    if (peak > 1) {
      scaled++
      for (let k = 0; k < speech.length; k++) speech[k] /= peak
    }
    if (
      endpoint(
        crowd.map((x) => (x * ratio) / Math.max(1, peak)),
        'command',
      ).assisted
    )
      alone++
    if (endpoint(speech, 'vad').end) normal++
    const stop = endpoint(speech, 'command')
    if (stop.end) {
      ended++
      if (stop.assisted) assisted++
      // Each fixture has 920 ms of appended silence.
      if (stop.end < samples.length - 0.92 * sampleRate) tooEarly++
      const pcm = speech.subarray(0, stop.end)
      const text = transcribe(model, stop.assisted ? foregroundAudio(pcm) : pcm.slice(startOffset(pcm)))
      const expected = normalize(refs[i])
      raw += +(normalize(text) === expected)
      draft += +(normalize(reviewSpeech(text, sea.has(i))) === expected)
    }
    if ((i + 1) % 15 === 0) console.log('Mixture', set + 1, i + 1, ended, raw, draft)
  }
  const row = {
    set: set + 1,
    total: refs.length,
    vadOnly: normal,
    ended,
    assisted,
    raw,
    draft,
    tooEarly,
    assistedOnBackgroundAlone: alone,
    scaled,
  }
  console.log(JSON.stringify(row))
  rounds.push(row)
}
model.free()
vad.free()
const result = {
  source:
    'FLEURS cmn_hans_cn test (CC BY 4.0, https://huggingface.co/datasets/google/fleurs) as background. Same 74 synthetic Mandarin commands per group.',
  manifest,
  model: 'sherpa-onnx-paraformer-zh-2023-09-14 INT8 + Silero VAD 5.1.2, WebAssembly',
  method:
    'The first 12 test clips of at least 18 s in archive order form two sets of six simultaneous recordings. Normalize their RMS separately, mix deterministic offsets at 10 dB over the original command, and continue them for two seconds after the file ends. No zero padding. Count results before window end only. All exact scores include non-endpoints as misses. No microphone, acoustic echo cancellation, room impulse response or real venue noise.',
  measures:
    'vadOnly and ended count automatic endpoints without and with the extra level rule. assisted counts triggers by that rule. tooEarly checks the known trailing break only. assistedOnBackgroundAlone checks the added rule only. scaled counts mixtures reduced to avoid clipping. The last two measures do not test speaker identification.',
  limitations:
    'Group one and the read speech guard were used in development. The second group reuses the commands with different background clips. These are synthetic stress tests.',
  readSpeechGuard: {
    eligible,
    additionalEndpoints,
    method:
      'FLEURS test clips up to 15 seconds, followed by 1.5 seconds of silence. Count new-rule endpoints that occur before the original VAD would have stopped.',
  },
  rounds,
}
writeFileSync('reports/speech-overlap.json', JSON.stringify(result, null, 2) + '\n')
assert.equal(additionalEndpoints, 0)
for (const row of rounds) {
  assert.equal(row.tooEarly, 0)
  assert.equal(row.assistedOnBackgroundAlone, 0)
  assert.ok(row.ended > row.vadOnly && row.ended >= 50 && row.draft >= 40)
}
