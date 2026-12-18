// Optional independent test of the shipped ASR weights. No transcript,
// recording or participant identifier is copied to the result. Archive files
// are streamed and never unpacked to the file system.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { compact, openMandarinTest } from './fleurs-test'
import { edits } from './speech-score'
import { createEngine, transcribe } from '../src/speech/engine'
import { ActivityTracker, createDetector, detectorName } from '../src/speech/detector'
import { sampleRate } from '../src/speech/onset'

const { manifest, clips } = await openMandarinTest()
const files: Record<string, string> = {}
const load = async (name: string) => {
  const bytes = readFileSync('public/speech/' + name)
  files[name] = createHash('sha256').update(bytes).digest('hex')
  return bytes
}
const recognizer = await createEngine(load)
const vad = await createDetector(() => load(detectorName))

const series = () => ({ clips: 0, exact: 0, changes: 0, characters: 0, seconds: 0, cerPercent: 0 })
const all = series(),
  han = series(),
  short = series()
let detected = 0,
  ended = 0
for await (const { ref, samples } of clips) {
  const pred = compact(transcribe(recognizer, samples))
  const mistakes = edits(ref, pred)
  const count = Array.from(ref).length
  const tally = (s: ReturnType<typeof series>) => {
    s.clips++
    s.seconds += samples.length / sampleRate
    s.changes += mistakes
    s.characters += count
    if (!mistakes) s.exact++
    s.cerPercent = +((100 * s.changes) / s.characters).toFixed(2)
  }
  tally(all)
  if (/^\p{Script=Han}+$/u.test(ref)) tally(han)
  if (samples.length <= sampleRate * 15) {
    tally(short)
    const activity = new ActivityTracker(vad, 'vad')
    const padded = new Float32Array(samples.length + sampleRate * 1.5)
    padded.set(samples)
    for (let i = 0; i < padded.length; i += 1024) {
      if (activity.push(padded.subarray(i, i + 1024))) {
        ended++
        break
      }
    }
    if (activity.speaking) detected++
  }
  if (all.clips % 40 === 0)
    console.log(all.clips, '/ 945 CER', all.cerPercent, '%, VAD', detected, ended, short.clips)
}
recognizer.free()
vad.free()
assert.equal(all.clips, 945)
assert.equal(short.clips, 749)
for (const group of [all, han, short]) group.seconds = +group.seconds.toFixed(2)
const report = {
  dataset: 'FLEURS, cmn_hans_cn, test, CC BY 4.0',
  source: 'https://huggingface.co/datasets/google/fleurs/tree/main/data/cmn_hans_cn',
  paper: 'https://arxiv.org/abs/2205.12446',
  license: 'https://creativecommons.org/licenses/by/4.0/',
  model: 'sherpa-onnx-paraformer-zh-2023-09-14 (INT8)',
  runtime: '@sherpaw/asr and @sherpaw/vad 0.3.0 (WebAssembly)',
  method:
    'Full reference-bounded clips, unmodified ASR output. NFKC, lowercase, keep letters and numbers. No numeric conversion, spelling correction or text rewriting. CER uses total character edits divided by total reference code points.',
  limitations:
    'Read speech. No device, venue, conversational noise, route parsing or user confirmation. Cannot establish whether upstream pretraining contained overlapping material.',
  all,
  hanOnlyReference: han,
  atMost15Seconds: short,
  vad: {
    eligible: short.clips,
    detected,
    ended,
    method:
      'Separate endpoint check. Clips up to 15 seconds plus 1.5 s of zero padding. Detecting an endpoint does not verify its boundary or the transcription.',
  },
  manifest,
  files,
}
console.log(JSON.stringify({ all, han, short, detected, ended }))
writeFileSync('reports/mandarin-fleurs.json', JSON.stringify(report, null, 2) + '\n')
