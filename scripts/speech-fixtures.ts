import assert from 'node:assert/strict'
import { readFileSync as read } from 'node:fs'
const folder = 'tests/fixtures/mandarin/'
export const refs = read(folder + 'phrases.txt', 'utf8')
  .trim()
  .split(/\r?\n/)
assert.equal(refs.length, 74)
export const sea = new Set([8, 9, 10, 11, 12, 25, 30, 41, ...Array.from({ length: 12 }, (_, i) => 62 + i)])
export const normalize = (s: string) => s.replace(/[，。？！,.?!\s]/gu, '')
export function fixture(index: number) {
  const bytes = read(folder + 'cn' + index + '.wav')
  assert.equal(bytes.readUInt16LE(20), 1)
  assert.equal(bytes.readUInt16LE(22), 1)
  assert.equal(bytes.readUInt32LE(24), 16000)
  assert.equal(bytes.readUInt16LE(34), 16)
  const start = bytes.indexOf('data') + 8
  assert.ok(start >= 44)
  const samples = new Float32Array(bytes.readUInt32LE(start - 4) / 2)
  let power = 0
  for (let j = 0; j < samples.length; j++) {
    samples[j] = bytes.readInt16LE(start + j * 2) / 32768
    power += samples[j] ** 2
  }
  assert.ok(power > 0)
  return { samples, power }
}
