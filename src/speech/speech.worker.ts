import { createEngine, transcribe, weights, type Weight } from './engine'
import type { ToEngine, FromEngine } from './protocol'

const send = (msg: FromEngine) => postMessage(msg)
const total = Object.values(weights).reduce<number>((a, b) => a + b, 0)
let received = 0,
  lastPercent = 0
async function load(name: Weight) {
  const res = await fetch('/speech/' + name)
  if (!res.ok || !res.body) throw new Error('Cannot load ' + name)
  const data = new Uint8Array(weights[name])
  const body = res.body.getReader()
  let offset = 0
  for (;;) {
    const chunk = await body.read()
    if (chunk.done) break
    data.set(chunk.value, offset)
    offset += chunk.value.length
    received += chunk.value.length
    const percent = Math.floor((received / total) * 88)
    if (percent > lastPercent + 1) send({ type: 'load', percent: (lastPercent = percent) })
  }
  if (offset !== data.length) throw new Error('Truncated ' + name)
  return data
}
async function boot() {
  const model = await createEngine(load)
  self.onmessage = (e: MessageEvent<ToEngine>) => {
    const { key, pcm } = e.data
    try {
      send({ type: 'result', key, text: transcribe(model, pcm) })
    } catch {
      send({ type: 'error' })
    }
  }
  send({ type: 'ready' })
}
void boot().catch(() => send({ type: 'error' }))
