// A short-lived worker per explicit recording. It never opens devices.
// Terminating this worker also releases the detector's audio ring buffer.
import { ActivityTracker, createDetector, detectorName } from './detector'
import type { Activity } from './protocol'
const tell = (state: Activity) => postMessage(state)
const pending: Float32Array[] = []
let tracker: ActivityTracker | undefined
let complete = false
function feed(data: Float32Array) {
  if (complete) return
  if (!tracker) {
    pending.push(data)
    return
  }
  const before = tracker.speaking
  const endpoint = tracker.push(data)
  if (!before && tracker.speaking) tell('speech')
  if (endpoint) {
    complete = true
    tell(tracker.foregroundEnd ? { foregroundEnd: tracker.foregroundEnd } : 'end')
  }
}
self.onmessage = (e: MessageEvent<Float32Array>) => feed(e.data)
void createDetector(async () => {
  const res = await fetch('/speech/' + detectorName)
  if (!res.ok) throw Error('Missing voice detector')
  return new Uint8Array(await res.arrayBuffer())
})
  .then((d) => {
    tracker = new ActivityTracker(d)
    tell('ready')
    for (const data of pending) feed(data)
    pending.length = 0
  })
  .catch(() => tell('failed'))
