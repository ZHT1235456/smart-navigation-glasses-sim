// PCM is passed to the local recognizer. Never connect the microphone to speakers.
class MicFrames extends AudioWorkletProcessor {
  constructor() {
    super()
    this.frame = new Float32Array(Math.round(sampleRate * 0.064))
    this.cursor = 0
    this.port.onmessage = () => {
      if (this.cursor) this.port.postMessage(this.frame.slice(0, this.cursor))
      this.cursor = 0
      this.port.postMessage(null)
    }
  }
  process(inputs) {
    const channels = inputs[0]
    if (!channels.length) return true
    for (let i = 0; i < channels[0].length; i++) {
      let sample = 0
      for (let c = 0; c < channels.length; c++) sample += channels[c][i]
      this.frame[this.cursor++] = sample / channels.length
      if (this.cursor === this.frame.length) {
        this.port.postMessage(this.frame, [this.frame.buffer])
        this.frame = new Float32Array(Math.round(sampleRate * 0.064))
        this.cursor = 0
      }
    }
    return true
  }
}
registerProcessor('mic-frames', MicFrames)
