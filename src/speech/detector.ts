import { ForegroundPause } from './foreground'
import { createVad, initVADModule } from '@sherpaw/vad'

export const detectorName = 'silero_v5.onnx'
export async function createDetector(read: () => Promise<Uint8Array>) {
  const [wasm, model] = await Promise.all([initVADModule(), read()])
  if (model.byteLength !== 2327524) throw Error('Incomplete voice detector')
  wasm.FS_createDataFile('/', detectorName, model, true, false, false)
  const detector = createVad(wasm, {
    sileroVad: {
      model: '/' + detectorName,
      windowSize: 512,
      minSpeechDuration: 0.14,
      minSilenceDuration: 1,
      maxSpeechDuration: 15,
      threshold: 0.4,
    },
    sampleRate: 16000,
    numThreads: 1,
    provider: 'cpu',
    debug: 0,
    bufferSizeInSeconds: 18,
  })
  if (!detector.handle) throw Error('Voice detector unavailable')
  return detector
}
type Detector = Awaited<ReturnType<typeof createDetector>>
export class ActivityTracker {
  private tail = new Float32Array(0)
  private pause?: ForegroundPause
  private accepted = 0
  foregroundEnd = 0
  speaking = false
  constructor(
    private detector: Detector,
    mode: 'command' | 'vad' = 'command',
  ) {
    if (mode === 'command') this.pause = new ForegroundPause()
    detector.reset()
  }
  push(data: Float32Array) {
    const all = new Float32Array(this.tail.length + data.length)
    all.set(this.tail)
    all.set(data, this.tail.length)
    let i = 0
    for (; i + 512 <= all.length; i += 512) {
      const frame = all.subarray(i, i + 512)
      this.accepted += frame.length
      this.detector.acceptWaveform(frame)
      this.speaking ||= this.detector.isDetected()
      if (!this.detector.isEmpty()) return true
      if (this.pause?.add(frame) && this.speaking) {
        this.foregroundEnd = this.accepted
        return true
      }
    }
    this.tail = all.slice(i)
    return false
  }
}
