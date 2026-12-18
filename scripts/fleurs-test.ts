// Only the verified Mandarin test split. Stream uncompressed samples in
// memory. Do not extract files or copy sentences into evaluation reports.
import assert from 'node:assert/strict'
import { createReadStream, readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { createGunzip } from 'node:zlib'
import { sampleRate } from '../src/speech/onset'
export const compact = (s: string) =>
  s
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '')

export async function openMandarinTest(
  tsv = process.argv[2] ?? '.tmp/fleurs-test.tsv',
  tar = process.argv[3] ?? '.tmp/fleurs-zh.tar.gz',
) {
  async function checksum(file: string) {
    const hash = createHash('sha256')
    for await (const data of createReadStream(file)) hash.update(data)
    return hash.digest('hex')
  }
  const manifest = { audio: await checksum(tar), text: await checksum(tsv) }
  assert.equal(manifest.audio, '09d19ad18f5d7e91076880807e866cd16abd924c7052b55f71cdae91714fc166')
  assert.equal(manifest.text, '5734461648f816181d7dab5fc79204b18c4b9bc2cd5138225b25c72d18385d21')
  const refs = new Map<string, { text: string; length: number }>()
  for (const line of readFileSync(tsv, 'utf8').trim().split(/\r?\n/)) {
    const [, name, , reference, , count] = line.split('\t')
    assert.match(name, /^\d+\.wav$/)
    refs.set(name, { text: compact(reference), length: Number(count) })
  }
  assert.equal(refs.size, 945)
  // Only accept the verified release's uncompressed, mono f32 WAV entries.
  async function* clips() {
    const input = createReadStream(tar)
    const gzip = createGunzip()
    input.on('error', (e) => gzip.destroy(e))
    const stream = input.pipe(gzip)[Symbol.asyncIterator]()
    let tail: Uint8Array = new Uint8Array()
    async function read(length: number) {
      const data = Buffer.alloc(length)
      let pos = 0
      while (pos < length) {
        if (!tail.length) {
          const block = await stream.next()
          if (block.done) throw Error('Unexpected end of dataset')
          tail = block.value
        }
        const n = Math.min(tail.length, length - pos)
        data.set(tail.subarray(0, n), pos)
        pos += n
        tail = tail.subarray(n)
      }
      return data
    }
    try {
      for (;;) {
        const header = await read(512)
        if (header.every((b) => !b)) break
        const size = parseInt(header.toString('ascii', 124, 136).split('\0')[0], 8)
        assert.ok(size >= 0 && size < 4 * 1024 * 1024)
        const name = header.toString('ascii', 0, 100).split('\0')[0].split('/').at(-1) ?? ''
        const wav = (await read(Math.ceil(size / 512) * 512)).subarray(0, size)
        if (!name.endsWith('.wav')) continue
        const row = refs.get(name)
        if (!row) throw Error('Unknown or duplicate test clip')
        refs.delete(name)
        assert.equal(wav.readUInt16LE(20), 3)
        assert.equal(wav.readUInt16LE(22), 1)
        assert.equal(wav.readUInt32LE(24), sampleRate)
        assert.equal(wav.readUInt16LE(34), 32)
        const start = wav.indexOf('data') + 8
        assert.ok(start >= 44)
        assert.equal(wav.readUInt32LE(start - 4), row.length * 4)
        const samples = Float32Array.from({ length: row.length }, (_, i) => wav.readFloatLE(start + 4 * i))
        yield { ref: row.text, samples }
      }
      assert.equal(refs.size, 0)
    } finally {
      input.destroy()
      gzip.destroy()
    }
  }
  return { manifest, clips: clips() }
}
