import { initASRModule, OfflineRecognizer } from '@sherpaw/asr'

// The browser and the desktop use byte-identical recognition weights.
// The separate voice detector never performs transcription.
export const weights = { 'tokens.txt': 75756, 'model.int8.onnx': 243371218 } as const
export type Weight = keyof typeof weights
export async function createEngine(loader: (name: Weight) => Promise<Uint8Array>) {
  const wasm = await initASRModule()
  const names = Object.keys(weights) as Weight[]
  for (const name of names) {
    const bytes = await loader(name)
    if (bytes.byteLength !== weights[name]) throw Error('Incomplete speech model: ' + name)
    wasm.FS_createDataFile('/', name, bytes, true, false, false)
  }
  const engine = new OfflineRecognizer(
    {
      featConfig: { sampleRate: 16000, featureDim: 80 },
      modelConfig: {
        debug: 0,
        numThreads: 1,
        provider: 'cpu',
        modelType: 'paraformer',
        tokens: '/tokens.txt',
        paraformer: { model: '/model.int8.onnx' },
      },
    },
    wasm,
  )
  if (!engine.handle) throw Error('Speech model unavailable')
  for (const name of names) wasm.FS_unlink?.('/' + name)
  return engine
}
export function transcribe(engine: OfflineRecognizer, pcm: Float32Array) {
  const stream = engine.createStream()
  if (!stream.handle) throw Error('Audio stream unavailable')
  try {
    stream.acceptWaveform(16000, pcm)
    engine.decode(stream)
    return String(engine.getResult(stream).text ?? '').trim()
  } finally {
    stream.free()
  }
}
