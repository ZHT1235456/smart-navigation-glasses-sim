export type ToEngine = { key: number; pcm: Float32Array<ArrayBuffer> }
export type FromEngine =
  | { type: 'load'; percent: number }
  | { type: 'ready' }
  | { type: 'error' }
  | { type: 'result'; key: number; text: string }
export type Decode = (pcm: Float32Array<ArrayBuffer>) => Promise<string>
export type Activity = 'ready' | 'speech' | 'end' | 'failed' | { foregroundEnd: number }
